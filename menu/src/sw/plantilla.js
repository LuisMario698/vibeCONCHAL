/*
 * Service worker de la carta de Conchal: hace que la carta abra sin señal después de la primera visita.
 *
 * NO SE EDITA dist/sw.js: lo escribe el build a partir de este archivo (src/sw/integracion.ts), con la lista de
 * archivos del sitio y una versión que cambia cuando cambia cualquiera de ellos.
 *
 * Reglas:
 * - La página (HTML): primero la red, para que un precio cambiado se vea a la primera. Si la red no contesta en
 *   3 segundos o no hay señal, se usa la copia guardada y se marca con data-copia en <html>; la página avisa
 *   "carta guardada en tu teléfono". La respuesta de la red, aunque llegue tarde, actualiza la copia.
 * - /_astro/* (JS y fuentes, con huella en el nombre): primero la copia; nunca cambian.
 * - Lo demás del sitio (íconos, manifiesto): la copia al instante y se actualiza por detrás.
 * - Otros dominios (Instagram, Facebook): no se tocan.
 * Una versión nueva se instala sola (skipWaiting) y borra las copias de versiones anteriores.
 */
const VERSION = '__VERSION__';
const ARCHIVOS = [] /* __PRECACHE__ */;
const PREFIJO = 'conchal-carta-';
const CACHE = PREFIJO + VERSION;
const PAGINA = '/';
const ESPERA_RED = 3000;
// Algunos servidores responden con "Vary: Origin". Las fuentes y el JS se piden con Origin y la copia se guardó
// sin él: sin ignoreVary la copia no se encontraría sin señal. El contenido no cambia según quién lo pida.
const BUSCAR = { ignoreVary: true };

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      // cache: 'reload' salta la caché HTTP: guarda exactamente lo que está publicado ahora
      await c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })));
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
  else if (url.pathname.startsWith('/_astro/')) e.respondWith(primeroCopia(req));
  else if (ARCHIVOS.includes(url.pathname)) e.respondWith(copiaYActualiza(e, req));
});

/** La carta es una sola página: todas las direcciones (?mesa=12, ?dia=jueves) comparten la misma copia. */
async function pagina(e) {
  const url = new URL(e.request.url);
  const esCarta = url.pathname === '/' || url.pathname === '/index.html';
  const red = (async () => {
    const pre = await e.preloadResponse;
    const res = pre || (await fetch(e.request));
    if (esCarta && res.ok && !res.redirected) {
      const c = await caches.open(CACHE);
      await c.put(PAGINA, res.clone());
    }
    return res;
  })();
  e.waitUntil(red.catch(() => undefined));
  try {
    return await Promise.race([red, espera(ESPERA_RED)]);
  } catch {
    const copia = await caches.match(PAGINA, { ...BUSCAR, cacheName: CACHE });
    if (copia) return marcarCopia(copia);
    try {
      return await red;
    } catch {
      return sinConexion();
    }
  }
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

async function primeroCopia(req) {
  const copia = await caches.match(req, BUSCAR);
  if (copia) return copia;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    const c = await caches.open(CACHE);
    await c.put(req, res.clone());
  }
  return res;
}

async function copiaYActualiza(e, req) {
  const copia = await caches.match(req, { ...BUSCAR, ignoreSearch: true });
  const red = fetch(req).then(async (res) => {
    if (res.ok && res.type === 'basic') {
      const c = await caches.open(CACHE);
      await c.put(req, res.clone());
    }
    return res;
  });
  if (copia) {
    e.waitUntil(red.catch(() => undefined));
    return copia;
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
