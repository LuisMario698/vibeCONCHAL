/**
 * Lo que comparten las pruebas en navegador (tests/e2e/*.e2e.ts): un servidor mínimo de dist/ y un
 * contador de pruebas. No usa `astro preview`, que solo deja correr uno por proyecto.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as dormir } from 'node:timers/promises';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json',
};

export interface Servidor {
  base: string;
  /** Carpeta que se sirve; se puede cambiar a una copia modificada para simular que se publicó otra versión. */
  dist: string;
  /** Milisegundos que tarda en contestar la carta ("/"), para simular señal muy lenta. */
  demoraCarta: number;
  /** Rutas que contestan con este estado de error (por ejemplo { '/sw.js': 503 }). */
  errores: Record<string, number>;
  cerrar(): Promise<void>;
}

/** Sirve dist/ como el hosting ("/" → index.html), con "Vary: Origin" como `astro preview` y otros hostings. */
export async function servirDist(puerto: number): Promise<Servidor> {
  const base = `http://127.0.0.1:${puerto}`;
  const s: Servidor = { base, dist: DIST, demoraCarta: 0, errores: {}, cerrar: async () => {} };
  const http = createServer(async (req, res) => {
    const ruta = decodeURIComponent(new URL(req.url ?? '/', base).pathname);
    if (ruta === '/' && s.demoraCarta) await dormir(s.demoraCarta);
    const error = s.errores[ruta];
    if (error) { res.writeHead(error, { 'Content-Type': 'text/plain' }).end('Error de prueba'); return; }
    const raiz = s.dist.endsWith(path.sep) ? s.dist : s.dist + path.sep;
    const archivo = path.join(raiz, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
    try {
      const cuerpo = await readFile(archivo);
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', Vary: 'Origin' });
      res.end(cuerpo);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('No existe');
    }
  });
  await new Promise<void>((listo, mal) => { http.once('error', mal); http.listen(puerto, '127.0.0.1', () => listo()); });
  s.cerrar = () => new Promise<void>((listo) => http.close(() => listo()));
  return s;
}

let fallas = 0;
/** SOLO=«texto» corre solo las pruebas cuyo nombre lo contiene (para trabajar en una; varias con «|»). */
export async function prueba(nombre: string, fn: () => Promise<void>): Promise<void> {
  const solo = process.env['SOLO'];
  if (solo && !solo.split('|').some((x) => nombre.includes(x))) return;
  try {
    await fn();
    console.log(`ok   ${nombre}`);
  } catch (e) {
    fallas++;
    console.log(`MAL  ${nombre}\n     ${e instanceof Error ? e.message.split('\n').join('\n     ') : String(e)}`);
  }
}
export function terminar(): void {
  if (fallas) {
    console.log(`\n${fallas} prueba(s) fallaron`);
    process.exit(1);
  }
  console.log('\nTodo bien.');
}

/**
 * Copia de dist/ como si se hubiera publicado otra versión de la carta: cambia un texto visible, la versión del
 * service worker y, si se pide, el nombre del JS (como cuando cambia el código). `renombrarPedido`: también el del
 * paso 2 del pedido (el .js que se baja con import()); el de la vieja deja de existir en el servidor.
 */
export async function otraVersion(nombre: string, opciones: { marca: string; renombrarJs?: boolean; renombrarPedido?: boolean }): Promise<string> {
  const { cp, mkdtemp, readdir, writeFile, copyFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const destino = path.join(await mkdtemp(path.join(tmpdir(), `conchal-${nombre}-`)), 'dist');
  await cp(DIST, destino, { recursive: true });
  let html = await readFile(path.join(destino, 'index.html'), 'utf8');
  let sw = await readFile(path.join(destino, 'sw.js'), 'utf8');
  const original = 'Camarón con queso, la receta de la casa desde la palapa.';
  if (!html.includes(original)) throw new Error('No encontré el texto que se cambia en index.html');
  html = html.split(original).join(`${original} ${opciones.marca}`);
  if (opciones.renombrarPedido) {
    const { rename } = await import('node:fs/promises');
    const astro = path.join(destino, '_astro');
    const chunk = (await readdir(astro)).find((f) => /^pedido-ui\..+\.js$/.test(f));
    if (!chunk) throw new Error('No hay pedido-ui.*.js en dist/_astro');
    const nuevo = chunk.replace(/\.js$/, `-${nombre}.js`);
    await rename(path.join(astro, chunk), path.join(astro, nuevo));
    for (const f of (await readdir(astro)).filter((x) => x.endsWith('.js'))) {
      const p = path.join(astro, f);
      await writeFile(p, (await readFile(p, 'utf8')).split(chunk).join(nuevo));
    }
    html = html.split(chunk).join(nuevo);
    sw = sw.split(chunk).join(nuevo);
  }
  if (opciones.renombrarJs || opciones.renombrarPedido) {
    // (el JS que pide la página; el del paso 2 del pedido se baja aparte)
    const js = (await readdir(path.join(destino, '_astro'))).find((f) => f.endsWith('.js') && html.includes(`/_astro/${f}`));
    if (!js) throw new Error('No hay JS en dist/_astro');
    const nuevo = js.replace(/\.js$/, `-${nombre}.js`);
    await copyFile(path.join(destino, '_astro', js), path.join(destino, '_astro', nuevo));
    html = html.split(js).join(nuevo);
    sw = sw.split(js).join(nuevo);
  }
  sw = sw.replace(/const VERSION = "[^"]+"/, `const VERSION = "${nombre}"`);
  await writeFile(path.join(destino, 'index.html'), html);
  await writeFile(path.join(destino, 'sw.js'), sw);
  return destino;
}
