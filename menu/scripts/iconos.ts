/**
 * Prepara las imágenes de la marca a partir del logo original (marca/logo-blanco.png, 450 px, blanco sobre
 * transparente; no hay versión vectorial):
 *
 *   npm run iconos
 *
 * - src/marca/logo.png: el logo recortado a su caja (sin el aire de sobra) y en PNG de 16 tonos de transparencia
 *   (~17 KB). Es el que va en la banda café de la carta y en la vista del mesero; la ostra se pinta de azul en CSS
 *   con este mismo archivo como máscara (src/components/Logo.astro).
 * - public/iconos/: los íconos de la app (pantalla de inicio del teléfono). Es la ostra del logo, en Azul Ostra,
 *   sobre el disco blanco, como el letrero de la fachada. Sin «CONCHAL» en arco: a 48 px no se lee y el nombre ya
 *   aparece debajo del ícono.
 *   - icono-192.png e icono-512.png: el disco con fondo transparente (escritorio y Android sin ícono adaptable).
 *   - icono-maskable-512.png: fondo Café Madera a sangre; el disco cabe en el círculo seguro del 80 %, así Android
 *     puede recortarlo en círculo, gota o cuadrado sin comerse la ostra.
 *   - apple-touch-icon.png (180 px): iPhone no admite transparencia; mismo fondo café, iOS redondea las esquinas.
 * - public/favicon.png (64 px): la pestaña del navegador.
 *
 * El resultado es el mismo cada vez; los PNG se guardan en el repositorio.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = new URL('../', import.meta.url);
const ORIGINAL = fileURLToPath(new URL('marca/logo-blanco.png', raiz));
const LADO = 450;

const MADERA = '#5A3325';
const OSTRA: [number, number, number] = [0x2c, 0x4a, 0x6e];

/** Caja del logo dentro del PNG original (lo que queda al recortar el aire). */
export const CAJA_LOGO = { left: 46, top: 70, width: 364, height: 270 };

/** La ostra dentro del logo original, en % del PNG de 450 px (el mismo polígono que usa Logo.astro). */
const OSTRA_POLIGONO: [number, number][] = [
  [34.24, 56.82], [34.45, 52.41], [34.69, 49.17], [35.37, 47.77], [35.6, 47.54], [44.38, 40.73], [58.07, 37.18],
  [59.22, 37.2], [59.91, 37.43], [60.6, 37.89], [65.55, 55.43], [65.54, 56.82], [65.31, 57.29], [65.08, 57.52],
  [62.14, 59.88], [56.62, 61.87], [54.03, 62.62], [49.27, 62.89], [49.03, 62.88], [45.7, 62.15], [44.99, 61.91],
  [41.03, 60.41], [34.25, 57.74],
];

/** La ostra sola, en azul, recortada a su caja (PNG con transparencia). */
async function ostraAzul(): Promise<Buffer> {
  const puntos = OSTRA_POLIGONO.map(([x, y]) => `${(x * LADO) / 100},${(y * LADO) / 100}`).join(' ');
  const poligono = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}"><polygon points="${puntos}" fill="#fff"/></svg>`))
    .extractChannel(3)
    .raw()
    .toBuffer();
  const { data } = await sharp(ORIGINAL).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(LADO * LADO * 4);
  let x0 = LADO, y0 = LADO, x1 = 0, y1 = 0;
  for (let i = 0; i < LADO * LADO; i++) {
    const a = Math.round(((data[i * 4 + 3] ?? 0) * (poligono[i] ?? 0)) / 255);
    out.set([...OSTRA, a], i * 4);
    if (a > 10) {
      const x = i % LADO, y = Math.floor(i / LADO);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return sharp(out, { raw: { width: LADO, height: LADO, channels: 4 } })
    .extract({ left: x0 - 2, top: y0 - 2, width: x1 - x0 + 5, height: y1 - y0 + 5 })
    .png()
    .toBuffer();
}

/** `radio`: radio del disco blanco en una caja de 512; la ostra mide el 75 % del diámetro. */
async function icono(ostra: Buffer, conFondo: boolean, radio: number, lado: number): Promise<Buffer> {
  const ancho = Math.round(radio * 2 * 0.75);
  const dibujo = await sharp(ostra).resize({ width: ancho, kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).toBuffer();
  const alto = (await sharp(dibujo).metadata()).height ?? ancho;
  const fondo = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    ${conFondo ? `<rect width="512" height="512" fill="${MADERA}"/>` : ''}
    <circle cx="256" cy="256" r="${radio}" fill="#fff"/></svg>`;
  const lleno = await sharp(Buffer.from(fondo))
    .composite([{ input: dibujo, left: Math.round(256 - ancho / 2), top: Math.round(256 - alto / 2 + radio * 0.02) }])
    .png()
    .toBuffer();
  return sharp(lleno).resize(lado, lado).png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 }).toBuffer();
}

const iconos = new URL('public/iconos/', raiz);
const marca = new URL('src/marca/', raiz);
await mkdir(iconos, { recursive: true });
await mkdir(marca, { recursive: true });

const logo = await sharp(ORIGINAL).extract(CAJA_LOGO).png({ palette: true, colors: 16, compressionLevel: 9, effort: 10 }).toBuffer();
await writeFile(new URL('logo.png', marca), logo);
console.log(`${'src/marca/logo.png'.padEnd(34)} ${CAJA_LOGO.width}×${CAJA_LOGO.height}  ${(logo.length / 1024).toFixed(1)} KB`);

const ostra = await ostraAzul();
const salidas = [
  { archivo: new URL('icono-192.png', iconos), nombre: 'public/iconos/icono-192.png', lado: 192, fondo: false, radio: 250 },
  { archivo: new URL('icono-512.png', iconos), nombre: 'public/iconos/icono-512.png', lado: 512, fondo: false, radio: 250 },
  // círculo seguro de un ícono adaptable: radio 0.4 × 512 = 205 px
  { archivo: new URL('icono-maskable-512.png', iconos), nombre: 'public/iconos/icono-maskable-512.png', lado: 512, fondo: true, radio: 196 },
  { archivo: new URL('apple-touch-icon.png', iconos), nombre: 'public/iconos/apple-touch-icon.png', lado: 180, fondo: true, radio: 214 },
  { archivo: new URL('public/favicon.png', raiz), nombre: 'public/favicon.png', lado: 64, fondo: false, radio: 252 },
];
for (const s of salidas) {
  const png = await icono(ostra, s.fondo, s.radio, s.lado);
  await writeFile(s.archivo, png);
  console.log(`${s.nombre.padEnd(34)} ${s.lado} px  ${(png.length / 1024).toFixed(1)} KB`);
}
