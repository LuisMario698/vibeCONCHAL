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
 * - /_astro/* (JS, fuentes y logo, con huella en el nombre): primero la copia; nunca cambian. Al instalar una
 *   versión nueva, los que ya están en el teléfono no se vuelven a bajar.
 * - Las fotos (/_astro/*.avif, .webp, .jpg) no se guardan al instalar: son decenas de variantes y cada teléfono
 *   usa unas pocas. Se guardan conforme se ven, en una copia aparte (conchal-fotos) que pasa de una versión a la
 *   siguiente y guarda las últimas 80; sin señal, una foto que nunca se vio se queda en su recuadro borroso.
 *   Las que la página bajó antes de que este service worker la controlara (la primera visita), la página se las
 *   pasa en un mensaje y se guardan desde la caché del navegador, sin bajarlas otra vez.
 * - Lo demás del sitio (íconos, manifiesto): la copia al instante y se actualiza por detrás.
 * - Otros dominios (Instagram, Facebook): no se tocan.
 * - Ninguna respuesta espera a que se escriba la copia, y si el teléfono no tiene espacio, la carta sigue
 *   llegando de la red.
 * Una versión nueva se instala sola (skipWaiting) y borra las copias de versiones anteriores. Antes, se queda con el
 * JS de la versión anterior (heredado): una página vieja que sigue abierta (o que abrió desde la copia con señal
 * lenta mientras se instalaba la nueva) todavía pide sus archivos con import(), como el paso 2 del pedido, y ya no
 * están en el servidor. Solo una versión hacia atrás: lo heredado no se vuelve a heredar.
 */
const VERSION = '__VERSION__';
const ARCHIVOS = [] /* __PRECACHE__ */;
const PREFIJO = 'conchal-carta-';
const CACHE = PREFIJO + VERSION;
const FOTOS = 'conchal-fotos';
const MAX_FOTOS = 80;
const FOTO = /^\/_astro\/.+\.(avif|webp|jpe?g)$/;
const PAGINA = '/';
const ESPERA_RED = 3000;
const ESPERA_FRESCA = 20000;
// Algunos servidores responden con "Vary: Origin". Las fuentes y el JS se piden con Origin y la copia se guardó
// sin él: sin ignoreVary la copia no se encontraría sin señal. El contenido no cambia según quién lo pida.
const BUSCAR = { ignoreVary: true };
const JS = /^\/_astro\/.+\.js$/;
const HEREDADO = 'x-conchal-heredado';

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
      await heredarJs(c).catch(() => undefined);
      await self.skipWaiting();
    })(),
  );
});

/** El JS propio de las versiones anteriores (no el que ellas heredaron) pasa a la copia nueva, marcado como heredado. */
async function heredarJs(c) {
  for (const k of await caches.keys()) {
    if (!k.startsWith(PREFIJO) || k === CACHE) continue;
    const vieja = await caches.open(k);
    for (const req of await vieja.keys()) {
      if (!JS.test(new URL(req.url).pathname) || (await c.match(req, BUSCAR))) continue;
      const res = await vieja.match(req, BUSCAR);
      if (!res || res.headers.has(HEREDADO)) continue;
      const headers = new Headers(res.headers);
      headers.set(HEREDADO, '1');
      await c.put(req, new Response(await res.blob(), { status: res.status, headers }));
    }
  }
}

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
  else if (FOTO.test(url.pathname)) e.respondWith(foto(e, req));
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

/** Fotos: primero la copia; si no está, de la red, y se guarda para la próxima (sin pasar de MAX_FOTOS). */
async function foto(e, req) {
  const guardada = await caches.match(req, { ...BUSCAR, cacheName: FOTOS });
  if (guardada) return guardada;
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') e.waitUntil(guardarFoto(req, res.clone()).catch(() => undefined));
    return res;
  } catch {
    // sin señal: otra variante guardada de la misma foto (otro ancho o formato; por ejemplo la de la lista para la
    // ficha, que pide una más grande) en vez de dejar el recuadro borroso
    return (await otraVariante(req.url)) ?? Response.error();
  }
}

/** /_astro/burger.DP3qkPJa_Zq6pKE.avif → la variante guardada más grande de /_astro/burger.DP3qkPJa_*. */
async function otraVariante(u) {
  const base = /^(\/_astro\/.+_)[^_/]+\.(avif|webp|jpe?g)$/.exec(new URL(u).pathname)?.[1];
  if (!base) return undefined;
  const c = await caches.open(FOTOS);
  let mejor;
  let peso = -1;
  for (const k of await c.keys()) {
    if (!new URL(k.url).pathname.startsWith(base)) continue;
    const res = await c.match(k, BUSCAR);
    const n = Number(res?.headers.get('content-length')) || (await res?.clone().blob())?.size || 0;
    if (res && n > peso) { mejor = res; peso = n; }
  }
  return mejor;
}

async function guardarFoto(req, res) {
  const c = await caches.open(FOTOS);
  await c.put(req, res);
  const claves = await c.keys();
  // las más viejas primero (la caché guarda en el orden en que se agregaron)
  await Promise.all(claves.slice(0, Math.max(0, claves.length - MAX_FOTOS)).map((k) => c.delete(k)));
}

/** La página avisa qué fotos ya bajó antes de que este service worker la controlara: se guardan sin volver a bajarlas. */
self.addEventListener('message', (e) => {
  const datos = e.data;
  if (!datos || datos.tipo !== 'fotos' || !Array.isArray(datos.urls)) return;
  e.waitUntil(
    (async () => {
      for (const u of datos.urls.slice(0, MAX_FOTOS)) {
        if (typeof u !== 'string') continue;
        const url = new URL(u, self.location.href);
        if (url.origin !== self.location.origin || !FOTO.test(url.pathname)) continue;
        if (await caches.match(url.pathname, { ...BUSCAR, cacheName: FOTOS })) continue;
        try {
          const res = await fetch(url.pathname, { cache: 'force-cache' });
          if (res.ok && res.type === 'basic') await guardarFoto(url.pathname, res);
        } catch {
          /* sin señal: se guardará la próxima vez que se vea */
        }
      }
    })(),
  );
});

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
<body style="font:18px/1.5 system-ui,sans-serif;margin:0;padding:2rem 1.25rem;background:#fff;color:#2B1B14">
<h1 style="font-size:1.5rem">Sin conexión</h1><p>La carta todavía no está guardada en este teléfono. Conéctate y vuelve a abrirla.</p>
<p lang="en"><b>You’re offline.</b> The menu isn’t saved on this phone yet. Connect and open it again.</p>
<p><button onclick="location.reload()" style="font:inherit;padding:.6rem 1.2rem;border-radius:12px;border:2px solid #2C4A6E;color:#2C4A6E;background:#fff">Reintentar · Try again</button></p>
</body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
