/**
 * Fotos de la carta (src/fotos/). Solo corre en el build.
 *
 * De cada foto, astro:assets (con sharp) saca versiones AVIF y WebP en varios anchos; el navegador escoge la que
 * le toca según el tamaño en pantalla (`sizes`) y la densidad del teléfono. Así un botón de categoría baja una
 * foto de 160 px y la ficha del platillo, una de 720, 960 o 1080. Cuando la foto se recorta en su recuadro
 * (object-fit: cover), `sizes` se agranda con sizesCubrir (src/scripts/logica/cubrir.ts) para no estirarla.
 * Además, cada foto lleva un LQIP: una versión de 16 px, borrosa, en línea dentro del HTML (unos 200 bytes), que
 * se ve mientras llega la de verdad. Ninguna foto mueve el diseño al cargar: los recuadros tienen su medida en CSS.
 *
 * El service worker no guarda estas fotos de antemano (serían demasiadas variantes): las guarda conforme se ven.
 */
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import sharp from 'sharp';
import path from 'node:path';
import { menu } from './index.ts';

const archivos = import.meta.glob<{ default: ImageMetadata }>('../fotos/*.{jpg,jpeg,png,webp}', { eager: true });

/** Fotos disponibles, por nombre de archivo ("taco-camaron.jpg"). */
export const ARCHIVOS_FOTO = new Map(Object.entries(archivos).map(([ruta, m]) => [path.basename(ruta), m.default]));

/**
 * Anchos que se generan (sin pasar del ancho original). AVIF, el formato que usan casi todos los teléfonos (Safari
 * desde iOS 16, Chrome, Firefox), va del botón de categoría (36 px a 3×: 160) a la fila (132 px a 3×: 480), la
 * tarjeta de bebida (hasta 193 px a 3×: 720) y 1080 para lo que va de orilla a orilla (portada, destacados, ficha)
 * en teléfonos a 2× y 3× y para las fotos que se recortan por el alto (object-fit: cover). Sin 960: un teléfono a 2×
 * baja la de 1080 para la foto grande (unos KB más) y así cada foto ocupa menos en el Worker.
 * WebP es solo el respaldo de los navegadores viejos sin AVIF: dos anchos bastan (480 para la lista y 720 para la
 * ficha y las fotos grandes). Con todo esto el Worker que sirve la carta (npm run worker) cabe holgado en los 3 MB
 * del plan gratis aunque todos los platillos tengan foto.
 */
const ANCHOS = { avif: [160, 320, 480, 720, 1080], webp: [480, 720] } as const;
const CALIDAD = { avif: 50, webp: 70 } as const;

export interface FotoLista {
  archivo: string;
  avif: string;
  webp: string;
  /** respaldo para navegadores sin srcset */
  src: string;
  w: number;
  h: number;
  /** clase CSS con el LQIP de esta foto */
  lq: string;
  enfoque: string | null;
  alt: { es: string; en: string };
  /** foto de ejemplo (no es del restaurante): la ficha lo dice */
  ejemplo: boolean;
}

const listas = new Map<string, Promise<FotoLista>>();
const lqips = new Map<string, Promise<string>>();

export function claseLqip(archivo: string): string {
  return `lq-${archivo.replace(/\.[a-z]+$/, '')}`;
}

/** Versión diminuta y borrosa, en base64, para el fondo mientras carga la foto. */
function lqip(archivo: string): Promise<string> {
  let p = lqips.get(archivo);
  if (!p) {
    p = sharp(path.join(process.cwd(), 'src/fotos', archivo))
      .resize({ width: 16 })
      .webp({ quality: 40 })
      .toBuffer()
      .then((b) => `data:image/webp;base64,${b.toString('base64')}`);
    lqips.set(archivo, p);
  }
  return p;
}

export function foto(archivo: string): Promise<FotoLista> {
  let p = listas.get(archivo);
  if (!p) {
    p = (async () => {
      const img = ARCHIVOS_FOTO.get(archivo);
      if (!img) throw new Error(`\n\nNo encontré la foto src/fotos/${archivo} (la pide src/data/menu.json).\n`);
      const anchos = (lista: readonly number[]) => [...new Set(lista.map((a) => Math.min(a, img.width)))];
      const [avif, webp, src] = await Promise.all([
        getImage({ src: img, format: 'avif', widths: anchos(ANCHOS.avif), quality: CALIDAD.avif }),
        getImage({ src: img, format: 'webp', widths: anchos(ANCHOS.webp), quality: CALIDAD.webp }),
        getImage({ src: img, format: 'webp', width: Math.min(480, img.width), quality: CALIDAD.webp }),
      ]);
      const datos = menu.fotos[archivo];
      return {
        archivo,
        avif: avif.srcSet.attribute,
        webp: webp.srcSet.attribute,
        src: src.src,
        w: img.width,
        h: img.height,
        lq: claseLqip(archivo),
        enfoque: datos?.enfoque ?? null,
        alt: datos?.alt ?? { es: '', en: '' },
        ejemplo: datos?.ejemplo === true,
      };
    })();
    listas.set(archivo, p);
  }
  return p;
}

/** Las fotos que usa la carta: platillos, categorías y el bloque de la visita. */
export function fotosUsadas(): string[] {
  const usadas = [
    ...menu.platillos.map((p) => p.foto),
    ...menu.secciones.map((s) => s.foto),
    menu.fotoVisita,
  ].filter((f): f is string => Boolean(f));
  return [...new Set(usadas)];
}

/** Las fotos de ejemplo que se ven en la carta, con su crédito (para «Créditos de fotos» en el pie). */
export function creditosFotos() {
  return fotosUsadas().flatMap((archivo) => {
    const d = menu.fotos[archivo];
    if (!d?.ejemplo || !d.autor || !d.licencia || !d.fuente) return [];
    const platillos = menu.platillos.filter((p) => p.foto === archivo).map((p) => p.nombre);
    return [{
      archivo, autor: d.autor, licencia: d.licencia, licenciaUrl: d.licenciaUrl ?? null, fuente: d.fuente, platillos,
      titulo: d.titulo ?? null, tituloUrl: d.tituloUrl ?? d.fuente,
    }];
  });
}

/** Las reglas CSS con el LQIP de cada foto, para un solo <style> en el <head>. */
export async function cssLqip(): Promise<string> {
  const reglas = await Promise.all(fotosUsadas().map(async (f) => `.${claseLqip(f)}{--lq:url(${await lqip(f)})}`));
  return reglas.join('');
}
