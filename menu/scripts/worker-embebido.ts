/**
 * Arma un Worker de Cloudflare que lleva todo dist/ adentro (.worker/index.js), para publicar sin la subida de
 * archivos estáticos de Cloudflare.
 *
 *   npm run build && npm run worker && npx wrangler deploy -c wrangler.embebido.jsonc
 *
 * Cuándo usarlo: la forma normal de publicar es `npx wrangler deploy` con wrangler.jsonc (archivos estáticos).
 * Esa subida usa un permiso temporal propio de Cloudflare; desde un entorno cuyo proxy pone su propio token en
 * cada pedido a api.cloudflare.com (como las sesiones de Claude Code en la nube) falla con 401. Este Worker
 * sirve lo mismo y solo necesita el token normal para subirse.
 *
 * Sirve dist/ igual que Cloudflare con archivos estáticos: "/" → index.html, /index.html → "/", los encabezados
 * de public/_headers, 304 con ETag y la página 404.html para lo que no existe. dist/ pesa unos 1.7 MB con todas las
 * variantes de las fotos; el Worker comprimido queda por debajo del límite de 3 MB del plan gratis (el script lo
 * revisa y avisa si se pasa: entonces hay que publicar con archivos estáticos o bajar los anchos de las fotos en
 * src/data/fotos.ts).
 */
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(raiz, 'dist');
const salida = path.join(raiz, '.worker');

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

/** Reglas de public/_headers: una ruta (con * al final para "lo que empiece así") y sus encabezados. */
function leerHeaders(texto: string): { patron: string; headers: Record<string, string> }[] {
  const reglas: { patron: string; headers: Record<string, string> }[] = [];
  for (const linea of texto.split('\n')) {
    if (!linea.trim() || linea.trim().startsWith('#')) continue;
    if (!/^\s/.test(linea)) reglas.push({ patron: linea.trim(), headers: {} });
    else {
      const i = linea.indexOf(':');
      const regla = reglas.at(-1);
      if (regla && i > 0) regla.headers[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
    }
  }
  return reglas;
}
function aplica(patron: string, ruta: string): boolean {
  return patron.endsWith('*') ? ruta.startsWith(patron.slice(0, -1)) : patron === ruta;
}

async function listar(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listar(dir, r)));
    else out.push(r);
  }
  return out;
}

const reglas = leerHeaders(await readFile(path.join(dist, '_headers'), 'utf8').catch(() => ''));
const archivos: Record<string, { tipo: string; etag: string; headers: Record<string, string>; b64: string }> = {};
for (const a of (await listar(dist)).sort()) {
  if (a === '_headers' || a === '_redirects') continue;
  const ruta = a === 'index.html' ? '/' : `/${a}`;
  const cuerpo = await readFile(path.join(dist, a));
  const headers: Record<string, string> = {};
  for (const r of reglas) if (aplica(r.patron, ruta)) Object.assign(headers, r.headers);
  archivos[ruta] = {
    tipo: TIPOS[path.extname(a)] ?? 'application/octet-stream',
    etag: `"${createHash('sha256').update(cuerpo).digest('hex').slice(0, 16)}"`,
    headers,
    b64: cuerpo.toString('base64'),
  };
}
if (!archivos['/'] || !archivos['/sw.js']) throw new Error('dist/ no tiene index.html o sw.js: corre primero npm run build');

const codigo = `// Generado por scripts/worker-embebido.ts a partir de dist/. No se edita a mano.
const ARCHIVOS = ${JSON.stringify(archivos)};
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const CUERPOS = new Map();

function responder(req, a, estado = 200) {
  const h = new Headers({ 'Content-Type': a.tipo, ETag: a.etag, 'X-Content-Type-Options': 'nosniff', ...a.headers });
  if (!h.has('Cache-Control')) h.set('Cache-Control', 'public, max-age=0, must-revalidate');
  if (estado === 200 && req.headers.get('If-None-Match') === a.etag) return new Response(null, { status: 304, headers: h });
  if (!CUERPOS.has(a.etag)) CUERPOS.set(a.etag, bytes(a.b64));
  return new Response(req.method === 'HEAD' ? null : CUERPOS.get(a.etag), { status: estado, headers: h });
}

export default {
  async fetch(req) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return new Response('Método no permitido', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const url = new URL(req.url);
    let ruta = decodeURIComponent(url.pathname);
    if (ruta === '/index.html') return Response.redirect(new URL('/' + url.search, url).href, 307);
    if (ruta.endsWith('/index.html')) return Response.redirect(new URL(ruta.slice(0, -10) + url.search, url).href, 307);
    const a = ARCHIVOS[ruta] ?? ARCHIVOS[ruta.endsWith('/') ? ruta + 'index.html' : ruta + '.html'];
    if (a) return responder(req, a);
    const noExiste = ARCHIVOS['/404.html'];
    return noExiste ? responder(req, noExiste, 404) : new Response('No existe', { status: 404 });
  },
};
`;
await mkdir(salida, { recursive: true });
await writeFile(path.join(salida, 'index.js'), codigo);
const kb = (Buffer.byteLength(codigo) / 1024).toFixed(0);
const comprimido = gzipSync(codigo).length;
console.log(`.worker/index.js: ${Object.keys(archivos).length} archivos, ${kb} KB (${(comprimido / 1024).toFixed(0)} KB comprimido)`);
if (comprimido > 3 * 1024 * 1024) {
  console.error('Se pasa del límite de 3 MB (comprimido) de un Worker del plan gratis.');
  process.exit(1);
}
