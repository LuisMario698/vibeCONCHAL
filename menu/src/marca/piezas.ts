/**
 * Lee las piezas del logo vectorial (marca/logo.svg): cada letra de CONCHAL, la ostra y cada letra de
 * «SEA FOOD & DRINKS» son una ruta con su caja (data-caja = x y ancho alto, en el viewBox de 364 × 270).
 * Lo usan el logo de la banda y la intro (src/marca/logo.ts, en el build) y los íconos (scripts/iconos.ts).
 * Si el SVG cambia de forma, falla aquí y no en el navegador.
 */
export type Caja = readonly [x: number, y: number, ancho: number, alto: number];
export interface Pieza { id: string; caja: Caja; d: string }
export interface Logo { letras: Pieza[]; ostra: Pieza; frase: Pieza[] }

/** Tamaño del logo (viewBox): las cajas y las rutas están en estas unidades. */
export const ANCHO = 364;
export const ALTO = 270;
/** Grosor del trazo que lleva «SEA FOOD & DRINKS» (Jost 400 un poco más gruesa, como en el original). */
export const TRAZO_FRASE = 0.5;

function grupo(svg: string, id: string): Pieza[] {
  const g = new RegExp(`<g id="${id}"[^>]*>([\\s\\S]*?)</g>`).exec(svg)?.[1];
  if (!g) throw new Error(`marca/logo.svg: falta el grupo «${id}»`);
  return [...g.matchAll(/<path id="([^"]+)" data-caja="([^"]+)"(?: fill-rule="evenodd")? d="([^"]+)"\/>/g)].map(([, pid = '', caja = '', d = '']) => {
    const n = caja.split(' ').map(Number);
    if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw new Error(`marca/logo.svg: caja inválida en «${pid}»`);
    return { id: pid, caja: [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 0], d };
  });
}

export function leerLogo(svg: string): Logo {
  const letras = grupo(svg, 'conchal');
  const [ostra] = grupo(svg, 'ostra-capa');
  const frase = grupo(svg, 'frase');
  if (letras.length !== 7) throw new Error(`marca/logo.svg: CONCHAL tiene ${letras.length} letras (deben ser 7)`);
  if (!ostra) throw new Error('marca/logo.svg: falta la ostra');
  if (frase.length !== 14) throw new Error(`marca/logo.svg: SEA FOOD & DRINKS tiene ${frase.length} letras (deben ser 14)`);
  return { letras, ostra, frase };
}

/** Une varias rutas en una (cada una empieza con «M» absoluto, así que no se mueven). */
export const unir = (ps: readonly Pieza[]): string => ps.map((p) => p.d).join('');

/** viewBox de una caja, para dibujar una pieza sola. */
export const vista = ([x, y, w, h]: Caja): string => `${x} ${y} ${w} ${h}`;
