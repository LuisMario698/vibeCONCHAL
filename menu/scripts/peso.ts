/**
 * Revisa el presupuesto de peso de la carta ya generada (dist/), medido como viaja por la red (brotli).
 *
 *   npm run build && npm run size
 *
 * Por qué: en la playa la señal es lenta y al turista se le acaban los datos rápidos. Con 128 kbps,
 * cada 16 KB es un segundo de espera.
 * - Primera carga sin fotos (HTML con su CSS, JavaScript, fuentes que se precargan y el logo): ≤ 150 KB.
 * - Fuentes de la primera carga: ≤ 60 KB.  JavaScript: ≤ 25 KB.
 * - JavaScript bajo demanda (el paso 2 de «Mi pedido», pedido-ui.ts, que se baja con import() al usarse o en un
 *   momento libre después del primer «Agregar»; no cuenta en la primera carga): ≤ 12 KB.
 * Las fotos no cuentan en la primera carga: el texto, los precios y los botones ya se pueden usar antes de que
 * lleguen (mientras, se ve su LQIP). Aquí se informa cuánto pesa la foto de la portada y todas las variantes.
 * También dice cuánto guarda el teléfono para abrir sin señal (lista de dist/sw.js); eso baja después de pintar.
 * Si algo se pasa, termina con error.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { brotliCompressSync, constants } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url);
const KB = 1024;
const br = (b: Buffer) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
/** Lo que ya viene comprimido (woff2, png, fotos) viaja tal cual. */
const enRed = (ruta: string, b: Buffer) => (/\.(woff2|png|webp|avif|jpe?g)$/.test(ruta) ? b.length : br(b));
const leer = (ruta: string) => readFile(new URL(ruta.replace(/^\//, ''), dist));

const html = await leer('index.html');
const texto = html.toString('utf8');
const fuentes = [...texto.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => m[1] ?? '');
const scripts = [...texto.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1] ?? '');
// imágenes de la interfaz que no son fotos (el logo de la banda)
const graficos = [...new Set([...texto.matchAll(/<img src="(\/_astro\/[^"]+\.png)"/g)].map((m) => m[1] ?? ''))];

const filas: [string, number][] = [['HTML (con CSS)', br(html)]];
let pesoJs = 0;
for (const s of scripts) { const n = br(await leer(s)); pesoJs += n; filas.push([`JS ${s}`, n]); }
let pesoFuentes = 0;
for (const f of fuentes) { const n = (await leer(f)).length; pesoFuentes += n; filas.push([`fuente ${f}`, n]); }
for (const g of graficos) filas.push([`logo ${g}`, (await leer(g)).length]);
const primera = filas.reduce((a, [, n]) => a + n, 0);

// los .js que no pide la página al abrir: se bajan con import() cuando hacen falta
let pesoDemanda = 0;
const demanda: [string, number][] = [];
for (const f of await readdir(new URL('_astro/', dist))) {
  const ruta = `/_astro/${f}`;
  if (!f.endsWith('.js') || scripts.includes(ruta)) continue;
  const n = br(await leer(ruta));
  pesoDemanda += n;
  demanda.push([`JS bajo demanda ${ruta}`, n]);
}

// la foto de la portada (la única con fetchpriority="high"): la versión que baja un teléfono de 390 px a 2× (358 px
// de ancho, por lo que se agranda al recortarse por el alto: el factor de su `sizes`, src/scripts/logica/cubrir.ts)
const fuentePortada = /<source type="image\/avif" srcset="([^"]+)"([^>]*)>\s*<source[^>]*>\s*<img[^>]*fetchpriority="high"/.exec(texto);
const portada = fuentePortada?.[1] ?? '';
const factor = Number(/\*\s*([\d.]+)\)/.exec(fuentePortada?.[2] ?? '')?.[1] ?? 1);
const candidatas = portada.split(',').map((c) => c.trim().split(/\s+/)).filter(([, w]) => w);
const candidata = (candidatas.find(([, w]) => Number.parseInt(w ?? '', 10) >= 358 * 2 * factor) ?? candidatas.at(-1))?.[0];
const pesoPortada = candidata ? (await leer(candidata)).length : 0;

let pesoFotos = 0;
let nFotos = 0;
for (const f of await readdir(new URL('_astro/', dist))) {
  if (!/\.(avif|webp|jpe?g)$/.test(f)) continue;
  pesoFotos += (await stat(new URL(`_astro/${f}`, dist))).size;
  nFotos++;
}

const sw = (await leer('sw.js')).toString('utf8');
const lista = JSON.parse(/const ARCHIVOS = (\[.*?\]);/s.exec(sw)?.[1] ?? '[]') as string[];
let guardado = br(Buffer.from(sw));
for (const u of lista) {
  const ruta = u === '/' ? 'index.html' : u;
  if (!(await stat(new URL(ruta.replace(/^\//, ''), dist)).catch(() => null))) continue;
  guardado += enRed(ruta, await leer(ruta));
}

const kb = (n: number) => `${(n / KB).toFixed(1)} KB`.padStart(9);
for (const [nombre, n] of [...filas, ...demanda]) console.log(`${kb(n)}  ${nombre}`);
const topes: [string, number, number][] = [
  ['Primera carga (sin fotos)', primera, 150 * KB],
  ['Fuentes de la primera carga', pesoFuentes, 60 * KB],
  ['JavaScript', pesoJs, 25 * KB],
  ['JS bajo demanda', pesoDemanda, 12 * KB],
];
console.log('');
let mal = false;
for (const [nombre, n, tope] of topes) {
  const ok = n <= tope;
  mal ||= !ok;
  console.log(`${ok ? 'ok ' : 'MAL'} ${nombre.padEnd(30)} ${kb(n)} de ${kb(tope).trim()}`);
}
console.log(`    ${'Foto de la portada (AVIF, 2×)'.padEnd(30)} ${kb(pesoPortada)}`);
console.log(`    ${'Guardado para abrir sin señal'.padEnd(30)} ${kb(guardado)} (${lista.length} archivos, después de pintar)`);
console.log(`    ${'Fotos (todas las variantes)'.padEnd(30)} ${kb(pesoFotos)} (${nFotos} archivos; se guardan conforme se ven)`);
if (mal) process.exit(1);
