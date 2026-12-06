/** Cuentas de la comanda. Los precios pueden ser null mientras el negocio no los confirme. */
import { cortar } from './texto.ts';
import { normalizar, clave, type Grupos } from './opciones.ts';

/** Un renglón: el platillo, lo elegido (logica/opciones.ts: «grupo:opcion» en orden), la cantidad y la nota. */
export interface Renglon { id: string; sel: string[]; q: number; note: string }
/**
 * `folio`: el del pedido que se manda por WhatsApp (logica/pedido.ts); se crea en el paso 2 y cambia al vaciar.
 * `enviado`: la firma de lo que se mandó con ese folio (así, aunque el teléfono recargue la página al volver de
 * WhatsApp, un cambio después sale «actualizado» y la burbuja sabe si ya se mandó tal cual).
 */
export interface Comanda { items: Record<string, Renglon>; order: string[]; folio?: string; enviado?: string }
// (items y order van por la clave del renglón, opciones.ts → clave: «coctel~coctel-tamano:grande»)

export const MAX_CANTIDAD = 99;
export const MAX_NOTA = 80;

/** Suma de cantidades. */
export function contarPlatillos(lineas: readonly { cantidad: number }[]): number {
  return lineas.reduce((a, l) => a + l.cantidad, 0);
}

/** Total en pesos, o null si la comanda está vacía o algún platillo no tiene precio. */
export function totalComanda(lineas: readonly { cantidad: number; precio: number | null }[]): number | null {
  if (!lineas.length) return null;
  let centavos = 0;
  for (const l of lineas) {
    if (l.precio === null) return null;
    centavos += Math.round(l.precio * 100) * l.cantidad;
  }
  return centavos / 100;
}

/** $95, $1,250, $89.50 */
// (los formateadores se crean una vez: toLocaleString arma uno nuevo en cada llamada y en un teléfono lento eso se
// nota al tocar, que es cuando se pintan los precios)
let enteros: Intl.NumberFormat | null = null;
let conDecimales: Intl.NumberFormat | null = null;
export function formatoPrecio(pesos: number): string {
  const conCentavos = Math.round(pesos * 100) % 100 !== 0;
  const f = conCentavos
    ? (conDecimales ??= new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
    : (enteros ??= new Intl.NumberFormat('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
  return '$' + f.format(pesos);
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Limpia lo que venga de localStorage: solo platillos que existen, cantidades válidas y opciones que existen (los
 * «uno» sin elegir llevan su opción por defecto). `mods`: los grupos de cada platillo (id → ids de grupos).
 * El formato de antes (sin opciones: items[id] = {q, note}) se lee igual. Si dos renglones quedan con lo mismo
 * (por ejemplo, el dueño quitó una opción), se juntan: se suman las cantidades y queda la primera nota.
 */
export function sanearComanda(raw: unknown, mods: ReadonlyMap<string, readonly string[]>, G: Grupos): Comanda {
  const limpia: Comanda = { items: {}, order: [] };
  if (!esObjeto(raw) || !esObjeto(raw['items']) || !Array.isArray(raw['order'])) return limpia;
  const items = raw['items'];
  const vistas = new Set<string>();
  for (const k of raw['order']) {
    if (typeof k !== 'string' || vistas.has(k) || !Object.hasOwn(items, k)) continue;
    vistas.add(k);
    const it = items[k];
    if (!esObjeto(it)) continue;
    const id = typeof it['id'] === 'string' ? it['id'] : k;
    const grupos = mods.get(id);
    if (!grupos) continue;
    const q = Math.min(MAX_CANTIDAD, Math.floor(Number(it['q'])));
    if (!Number.isFinite(q) || q < 1) continue;
    const sel = normalizar(Array.isArray(it['sel']) ? it['sel'] : [], grupos, G);
    const nueva = clave(id, sel);
    const ya = limpia.items[nueva];
    if (ya) { ya.q = Math.min(MAX_CANTIDAD, ya.q + q); continue; }
    limpia.items[nueva] = { id, sel, q, note: cortar(String(it['note'] ?? ''), MAX_NOTA) };
    limpia.order.push(nueva);
  }
  const folio = raw['folio'];
  if (limpia.order.length && typeof folio === 'string' && /^[ACDEFHJKMNPRTUVWXY3479]{4}$/.test(folio)) {
    limpia.folio = folio;
    const enviado = raw['enviado'];
    if (typeof enviado === 'string' && /^[0-9a-z]{1,8}$/.test(enviado)) limpia.enviado = enviado;
  }
  return limpia;
}
