/**
 * Revisa el presupuesto de peso de la carta ya generada (dist/), medido como viaja por la red (brotli).
 *
 *   npm run build && npm run size
 *
 * Por qué: en la playa la señal es lenta y al turista se le acaban los datos rápidos. Con 128 kbps,
 * cada 16 KB es un segundo de espera.
 * - Primera carga (HTML + JavaScript + fuentes que se precargan): ≤ 150 KB.
 * - Fuentes de la primera carga: ≤ 45 KB.  JavaScript: ≤ 15 KB.
 * También dice cuánto guarda el teléfono para abrir sin señal (lista de dist/sw.js); eso baja después de pintar.
 * Si algo se pasa, termina con error.
 */
import { readFile, stat } from 'node:fs/promises';
import { brotliCompressSync, constants } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url);
const KB = 1024;
const br = (b: Buffer) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
/** Lo que ya viene comprimido (woff2, png) viaja tal cual. */
const enRed = (ruta: string, b: Buffer) => (/\.(woff2|png|webp|avif|jpe?g)$/.test(ruta) ? b.length : br(b));
const leer = (ruta: string) => readFile(new URL(ruta.replace(/^\//, ''), dist));

const html = await leer('index.html');
const texto = html.toString('utf8');
const fuentes = [...texto.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => m[1] ?? '');
const scripts = [...texto.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1] ?? '');

const filas: [string, number][] = [['HTML', br(html)]];
let pesoJs = 0;
for (const s of scripts) { const n = br(await leer(s)); pesoJs += n; filas.push([`JS ${s}`, n]); }
let pesoFuentes = 0;
for (const f of fuentes) { const n = (await leer(f)).length; pesoFuentes += n; filas.push([`fuente ${f}`, n]); }
const primera = filas.reduce((a, [, n]) => a + n, 0);

const sw = (await leer('sw.js')).toString('utf8');
const lista = JSON.parse(/const ARCHIVOS = (\[.*?\]);/s.exec(sw)?.[1] ?? '[]') as string[];
let guardado = br(Buffer.from(sw));
for (const u of lista) {
  const ruta = u === '/' ? 'index.html' : u;
  if (!(await stat(new URL(ruta.replace(/^\//, ''), dist)).catch(() => null))) continue;
  guardado += enRed(ruta, await leer(ruta));
}

const kb = (n: number) => `${(n / KB).toFixed(1)} KB`.padStart(9);
for (const [nombre, n] of filas) console.log(`${kb(n)}  ${nombre}`);
const topes: [string, number, number][] = [
  ['Primera carga', primera, 150 * KB],
  ['Fuentes de la primera carga', pesoFuentes, 45 * KB],
  ['JavaScript', pesoJs, 15 * KB],
];
console.log('');
let mal = false;
for (const [nombre, n, tope] of topes) {
  const ok = n <= tope;
  mal ||= !ok;
  console.log(`${ok ? 'ok ' : 'MAL'} ${nombre.padEnd(30)} ${kb(n)} de ${kb(tope).trim()}`);
}
console.log(`    ${'Guardado para abrir sin señal'.padEnd(30)} ${kb(guardado)} (${lista.length} archivos, después de pintar)`);
if (mal) process.exit(1);
