/**
 * Dibuja los íconos de la app (los que se ven en la pantalla de inicio del teléfono) y los deja en public/iconos/.
 *
 *   npm run iconos
 *
 * Es la concha del logo sobre un disco crema, centrada y sin el texto en arco: a 48 px el texto no se lee y el
 * nombre "Conchal" ya aparece debajo del ícono. Mismo trazo que src/components/Encabezado.astro.
 * - icono-192.png e icono-512.png: el disco con fondo transparente (escritorio y Android sin ícono adaptable).
 * - icono-maskable-512.png: fondo rosa a sangre; el disco cabe en el círculo seguro del 80 %, así Android
 *   puede recortarlo en círculo, gota o cuadrado sin comerse la concha.
 * - apple-touch-icon.png (180 px): iPhone no admite transparencia; mismo fondo rosa, iOS redondea las esquinas.
 *
 * El resultado es el mismo cada vez; los PNG se guardan en el repositorio.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const destino = new URL('../public/iconos/', import.meta.url);

const MARINO = '#1B2538';
const CREMA = '#FFF7F2';
const ROSA = '#E8B3A8';

/** La concha del logo, en la caja de 80 × 80 del encabezado; su centro visual está en (40, 51). */
const CONCHA = `
  <path d="M40 64 C28 62 22 54 24 46 C27 40 34 38 40 38 C46 38 53 40 56 46 C58 54 52 62 40 64 Z"/>
  <path d="M40 64 L33 41 M40 64 L40 38.5 M40 64 L47 41 M40 64 L27 45 M40 64 L53 45"/>
  <path d="M36 64 h8"/>`;

/** `radio`: radio del disco en una caja de 512; la concha escala con él. */
function svg(conFondo: boolean, radio: number): string {
  const escala = radio / 25;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${conFondo ? `<rect width="512" height="512" fill="${ROSA}"/>` : ''}
  <circle cx="256" cy="256" r="${radio}" fill="${CREMA}" stroke="${MARINO}" stroke-width="${radio * 0.045}"/>
  <g transform="translate(256 256) scale(${escala}) translate(-40 -50)" fill="none" stroke="${MARINO}"
     stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${CONCHA}
  </g>
</svg>`;
}

const iconos = [
  { archivo: 'icono-192.png', lado: 192, fondo: false, radio: 246 },
  { archivo: 'icono-512.png', lado: 512, fondo: false, radio: 246 },
  // círculo seguro de un ícono adaptable: radio 0.4 × 512 = 205 px
  { archivo: 'icono-maskable-512.png', lado: 512, fondo: true, radio: 190 },
  { archivo: 'apple-touch-icon.png', lado: 180, fondo: true, radio: 212 },
];

await mkdir(destino, { recursive: true });
for (const i of iconos) {
  const png = await sharp(Buffer.from(svg(i.fondo, i.radio)), { density: 144 })
    .resize(i.lado, i.lado)
    .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
    .toBuffer();
  await writeFile(new URL(i.archivo, destino), png);
  console.log(`${i.archivo.padEnd(26)} ${i.lado} px  ${(png.length / 1024).toFixed(1)} KB`);
}
