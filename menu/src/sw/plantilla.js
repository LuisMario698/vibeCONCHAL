/*
 * Service worker de la carta de Conchal: hace que la carta abra sin señal después de la primera visita.
 *
 * NO SE EDITA dist/sw.js: lo escribe el build a partir de este archivo (src/sw/integracion.ts), con la lista de
 * archivos del sitio y una versión que cambia cuando cambia cualquiera de ellos.
 *
 * Reglas:
 * - La página (HTML): primero la red, para que un precio cambiado se vea a la primera. Si la red no contesta en
 *   3 segundos, no hay señal o el servidor falla (5xx), se usa la copia guardada y se marca con data-copia en
 *   <html>; la página avisa "carta guardada en tu teléfono". Con ?fresca (botón "Cargar la más reciente") se
 *   espera a la red hasta 20 segundos.
 * - La copia de la página solo la escribe la instalación de cada versión, junto con el JS y las fuentes que esa
 *   página pide: así la copia nunca queda con un HTML nuevo y un JS viejo (la comanda no funcionaría sin señal).
 *   Cada cambio en la carta produce una versión nueva, que se instala sola la siguiente vez que hay señal.
 * - /_astro/* (JS y fuentes, con huella en el nombre): primero la copia; nunca cambian. Al instalar una versión
 *   nueva, los que ya están en el teléfono no se vuelven a bajar.
 * - Lo demás del sitio (íconos, manifiesto): la copia al instante y se actualiza por detrás.
 * - Otros dominios (Instagram, Facebook): no se tocan.
 * - Ninguna respuesta espera a que se escriba la copia, y si el teléfono no tiene espacio, la carta sigue
 *   llegando de la red.
 * Una versión nueva se instala sola (skipWaiting) y borra las copias de versiones anteriores.
 */
const VERSION = '__VERSION__';
const ARCHIVOS = [] /* __PRECACHE__ */;
const PREFIJO = 'conchal-carta-';
const CACHE = PREFIJO + VERSION;
const PAGINA = '/';
const ESPERA_RED = 3000;
const ESPERA_FRESCA = 20000;
// Algunos servidores responden con "Vary: Origin". Las fuentes y el JS se piden con Origin y la copia se guardó
// sin él: sin ignoreVary la copia no se encontraría sin señal. El contenido no cambia según quién lo pida.
const BUSCAR = { ignoreVary: true };

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      await Promise.all(
        ARCHIVOS.map(async (u) => {
          if (u.startsWith('/_astro/')) {
            // con huella en el nombre: si ya está en el teléfono (versión anterior) no se baja otra vez, y si no,
            // puede salir de la caché del navegador, que la página acaba de llenar
            const vieja = await caches.match(u, BUSCAR);
            return vieja ? c.put(u, vieja) : c.add(new Request(u, { cache: 'default' }));
          }
          // la página, el manifiesto y los íconos se revisan contra el servidor: se guarda lo publicado ahora
          return c.add(new Request(u, { cache: 'no-cache' }));
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const claves = await caches.keys();
      await Promise.all(claves.filter((k) => k.startsWith(PREFIJO) && k !== CACHE).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') e.respondWith(pagina(e));
  else if (url.pathname.startsWith('/_astro/')) e.respondWith(primeroCopia(e, req));
  else if (ARCHIVOS.includes(url.pathname)) e.respondWith(copiaYActualiza(e, req));
});

/** La carta es una sola página: todas las direcciones (?mesa=12, ?dia=jueves) comparten la misma copia. */
async function pagina(e) {
  const fresca = new URL(e.request.url).searchParams.has('fresca');
  const red = (async () => (await e.preloadResponse) || fetch(e.request))();
  e.waitUntil(red.then(() => undefined, () => undefined));
  try {
    const res = await Promise.race([red, espera(fresca ? ESPERA_FRESCA : ESPERA_RED)]);
    if (res.status < 500) return res;
    return (await copia()) ?? res;
  } catch {
    const c = await copia();
    if (c) return c;
    try {
      return await red;
    } catch {
      return sinConexion();
    }
  }
}

async function copia() {
  const res = await caches.match(PAGINA, { ...BUSCAR, cacheName: CACHE });
  return res ? marcarCopia(res) : undefined;
}

function espera(ms) {
  return new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('tiempo')), ms));
}

/** Pone data-copia en <html> para que la página avise que no es la versión recién bajada. */
async function marcarCopia(res) {
  const html = await res.text();
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(html.replace(/<html\b/i, '<html data-copia'), { status: 200, headers });
}

/** Guarda sin hacer esperar la respuesta; si no hay espacio, no pasa nada. */
function guardar(e, req, res) {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.put(req, res))
      .catch(() => undefined),
  );
}

async function primeroCopia(e, req) {
  const guardada = await caches.match(req, BUSCAR);
  if (guardada) return guardada;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') guardar(e, req, res.clone());
  return res;
}

async function copiaYActualiza(e, req) {
  const guardada = await caches.match(req, { ...BUSCAR, ignoreSearch: true });
  const red = fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') guardar(e, req, res.clone());
    return res;
  });
  if (guardada) {
    e.waitUntil(red.then(() => undefined, () => undefined));
    return guardada;
  }
  return red;
}

function sinConexion() {
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Conchal · Sin conexión</title>
<body style="font:18px/1.5 system-ui,sans-serif;margin:0;padding:2rem 1.25rem;background:#FFF7F2;color:#1B2538">
<h1 style="font-size:1.5rem">Sin conexión</h1><p>La carta todavía no está guardada en este teléfono. Conéctate y vuelve a abrirla.</p>
<p lang="en"><b>You’re offline.</b> The menu isn’t saved on this phone yet. Connect and open it again.</p>
<p><button onclick="location.reload()" style="font:inherit;padding:.6rem 1.2rem;border-radius:12px;border:2px solid #1B2538;background:#fff">Reintentar · Try again</button></p>
</body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
