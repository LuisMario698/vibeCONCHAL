/**
 * Recorta las fuentes de @fontsource a lo que usa la carta y las deja en src/fuentes/.
 *
 *   npm run fuentes
 *
 * Por qué: el internet en la playa es lento y el presupuesto de la primera carga es de 45 KB de fuentes.
 * - Solo los caracteres de src/fuentes/conjunto.ts (español, inglés y la puntuación de la carta; Caveat, menos).
 * - Sin instrucciones de hinting (los teléfonos no las usan).
 * - Jost va como una sola fuente variable recortada al rango 600–700, que son los dos pesos de los títulos.
 * - Caveat (palitos y notas) va sin sus letras alternas ("calt"): cada letra tiene una sola forma.
 *   Es lo que más pesa y no cambia cómo se lee.
 *
 * El resultado es el mismo cada vez que se corre con las mismas versiones de @fontsource.
 * Base.astro importa los archivos de aquí; Vite les pone hash en el build.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { CARACTERES, CARACTERES_MANO } from '../src/fuentes/conjunto.ts';

const require = createRequire(import.meta.url);
const raiz = new URL('../', import.meta.url);
const destino = new URL('src/fuentes/', raiz);

/** Lo que el navegador aplica por omisión, menos las alternas contextuales. */
const RASGOS_SIN_ALTERNAS = ['kern', 'liga', 'clig', 'rlig', 'ccmp', 'locl', 'mark', 'mkmk'];

interface Cara {
  salida: string;
  origen: string;
  caracteres?: string;
  opciones?: Parameters<typeof subsetFont>[2];
}

const caras: Cara[] = [
  { salida: 'atkinson-400.woff2', origen: '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2' },
  { salida: 'atkinson-400-italic.woff2', origen: '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2' },
  { salida: 'atkinson-700.woff2', origen: '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2' },
  {
    salida: 'jost-600-700.woff2',
    origen: '@fontsource-variable/jost/files/jost-latin-wght-normal.woff2',
    opciones: { variationAxes: { wght: { min: 600, max: 700 } } },
  },
  { salida: 'caveat-600.woff2', origen: '@fontsource/caveat/files/caveat-latin-600-normal.woff2', caracteres: CARACTERES_MANO, opciones: { keepFeatures: RASGOS_SIN_ALTERNAS } },
  { salida: 'caveat-700.woff2', origen: '@fontsource/caveat/files/caveat-latin-700-normal.woff2', caracteres: CARACTERES_MANO, opciones: { keepFeatures: RASGOS_SIN_ALTERNAS } },
];

await mkdir(destino, { recursive: true });
let total = 0;
for (const cara of caras) {
  const original = await readFile(require.resolve(cara.origen));
  const recortada = await subsetFont(original, cara.caracteres ?? CARACTERES, { targetFormat: 'woff2', noHinting: true, ...cara.opciones });
  await writeFile(new URL(cara.salida, destino), recortada);
  total += recortada.length;
  console.log(`${cara.salida.padEnd(26)} ${(original.length / 1024).toFixed(1).padStart(5)} KB → ${(recortada.length / 1024).toFixed(1).padStart(5)} KB`);
}
console.log(`${'total'.padEnd(26)} ${(total / 1024).toFixed(1).padStart(16)} KB`);
