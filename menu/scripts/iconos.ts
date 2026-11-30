/**
 * Prepara los íconos de la app a partir del logo vectorial (marca/logo.svg):
 *
 *   npm run iconos
 *
 * marca/logo.svg es el logo en vectores, rehecho sobre el original (marca/logo-blanco.png, 450 px): cada letra de
 * CONCHAL, la ostra con su grabado y cada letra de «SEA FOOD & DRINKS» son una ruta con su caja. La carta lo usa en
 * línea (src/marca/logo.ts → la banda y la intro), así que aquí solo salen los íconos:
 *
 * - public/iconos/: los íconos de la app (pantalla de inicio del teléfono). Es la ostra del logo, en Azul Ostra,
 *   sobre el disco blanco, como el letrero de la fachada. Sin «CONCHAL» en arco: a 48 px no se lee y el nombre ya
 *   aparece debajo del ícono.
 *   - icono-192.png e icono-512.png: el disco con fondo transparente (escritorio y Android sin ícono adaptable).
 *   - icono-maskable-512.png: fondo Café Madera a sangre; el disco cabe en el círculo seguro del 80 %, así Android
 *     puede recortarlo en círculo, gota o cuadrado sin comerse la ostra.
 *   - apple-touch-icon.png (180 px): iPhone no admite transparencia; mismo fondo café, iOS redondea las esquinas.
 * - public/favicon.png (64 px): la pestaña del navegador.
 *
 * Cada ícono se dibuja directo del vector a su tamaño exacto (sin achicar un PNG): nítido de 64 a 512 px.
 * El resultado es el mismo cada vez; los PNG se guardan en el repositorio.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { leerLogo } from '../src/marca/piezas.ts';

const raiz = new URL('../', import.meta.url);
const logo = leerLogo(await readFile(new URL('marca/logo.svg', raiz), 'utf8'));

const MADERA = '#5A3325';
const OSTRA = '#2C4A6E';

/** `radio`: radio del disco blanco en una caja de 512; la ostra mide el 75 % del diámetro y va centrada. */
function svgIcono(conFondo: boolean, radio: number, lado: number): string {
  const [x, y, w, h] = logo.ostra.caja;
  const ancho = radio * 2 * 0.75;
  const k = ancho / w;
  const tx = 256 - (x + w / 2) * k;
  const ty = 256 - (y + h / 2) * k + radio * 0.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 512 512">
    ${conFondo ? `<rect width="512" height="512" fill="${MADERA}"/>` : ''}
    <circle cx="256" cy="256" r="${radio}" fill="#fff"/>
    <path transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${k.toFixed(5)})" fill="${OSTRA}" fill-rule="evenodd" d="${logo.ostra.d}"/>
  </svg>`;
}

const iconos = new URL('public/iconos/', raiz);
await mkdir(iconos, { recursive: true });

const salidas = [
  { archivo: new URL('icono-192.png', iconos), nombre: 'public/iconos/icono-192.png', lado: 192, fondo: false, radio: 250 },
  { archivo: new URL('icono-512.png', iconos), nombre: 'public/iconos/icono-512.png', lado: 512, fondo: false, radio: 250 },
  // círculo seguro de un ícono adaptable: radio 0.4 × 512 = 205 px
  { archivo: new URL('icono-maskable-512.png', iconos), nombre: 'public/iconos/icono-maskable-512.png', lado: 512, fondo: true, radio: 196 },
  { archivo: new URL('apple-touch-icon.png', iconos), nombre: 'public/iconos/apple-touch-icon.png', lado: 180, fondo: true, radio: 214 },
  { archivo: new URL('public/favicon.png', raiz), nombre: 'public/favicon.png', lado: 64, fondo: false, radio: 252 },
];
for (const s of salidas) {
  const png = await sharp(Buffer.from(svgIcono(s.fondo, s.radio, s.lado)))
    .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10 })
    .toBuffer();
  await writeFile(s.archivo, png);
  console.log(`${s.nombre.padEnd(34)} ${s.lado} px  ${(png.length / 1024).toFixed(1)} KB`);
}
