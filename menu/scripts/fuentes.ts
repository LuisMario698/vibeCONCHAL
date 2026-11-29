/**
 * Recorta las fuentes de @fontsource a lo que usa la carta y las deja en src/fuentes/.
 *
 *   npm run fuentes
 *
 * Por qué: el internet en la playa es lento y el presupuesto de fuentes de la primera carga es de 60 KB.
 * - Solo los caracteres de src/fuentes/conjunto.ts (español, inglés y la puntuación de la carta).
 * - Sin instrucciones de hinting (los teléfonos no las usan).
 * - Fraunces (nombres de platillos y títulos): una sola fuente variable con el peso fijo en 600, el eje «SOFT» en
 *   100 (la versión redonda) y «WONK» en 0. Solo conserva el tamaño óptico (opsz) de 18 a 40, que son los tamaños
 *   en que se usa: así los nombres chicos se ven firmes y los títulos grandes, finos.
 * - DM Sans (interfaz, descripciones, precios): una fuente variable con los pesos 400 a 800 y el tamaño óptico
 *   fijo en 14, el del texto de la carta.
 *
 * El resultado es el mismo cada vez que se corre con las mismas versiones de @fontsource.
 * Base.astro importa los archivos de aquí; Vite les pone hash en el build.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { CARACTERES } from '../src/fuentes/conjunto.ts';

const require = createRequire(import.meta.url);
const raiz = new URL('../', import.meta.url);
const destino = new URL('src/fuentes/', raiz);

interface Cara {
  salida: string;
  origen: string;
  opciones: Parameters<typeof subsetFont>[2];
}

const caras: Cara[] = [
  {
    salida: 'fraunces-600.woff2',
    origen: '@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2',
    opciones: { variationAxes: { wght: 600, SOFT: 100, WONK: 0, opsz: { min: 18, max: 40, default: 18 } } },
  },
  {
    salida: 'dm-sans-400-800.woff2',
    origen: '@fontsource-variable/dm-sans/files/dm-sans-latin-opsz-normal.woff2',
    opciones: { variationAxes: { opsz: 14, wght: { min: 400, max: 800, default: 400 } } },
  },
];

await mkdir(destino, { recursive: true });
let total = 0;
for (const cara of caras) {
  const original = await readFile(require.resolve(cara.origen));
  const recortada = await subsetFont(original, CARACTERES, { targetFormat: 'woff2', noHinting: true, ...cara.opciones });
  await writeFile(new URL(cara.salida, destino), recortada);
  total += recortada.length;
  console.log(`${cara.salida.padEnd(24)} ${(original.length / 1024).toFixed(1).padStart(6)} KB → ${(recortada.length / 1024).toFixed(1).padStart(5)} KB`);
}
console.log(`${'total'.padEnd(24)} ${(total / 1024).toFixed(1).padStart(17)} KB`);
