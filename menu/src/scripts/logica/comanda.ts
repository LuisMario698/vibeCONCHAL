/** Cuentas de la comanda. Los precios pueden ser null mientras el negocio no los confirme. */

export interface Renglon { q: number; note: string }
export interface Comanda { items: Record<string, Renglon>; order: string[] }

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

/** Limpia lo que venga de localStorage: solo platillos que existen, cantidades válidas, sin repetidos. */
export function sanearComanda(raw: unknown, idsValidos: ReadonlySet<string>): Comanda {
  const limpia: Comanda = { items: {}, order: [] };
  if (!esObjeto(raw) || !esObjeto(raw['items']) || !Array.isArray(raw['order'])) return limpia;
  const items = raw['items'];
  for (const id of raw['order']) {
    if (typeof id !== 'string' || !idsValidos.has(id) || limpia.items[id]) continue;
    const it = items[id];
    if (!esObjeto(it)) continue;
    const q = Math.min(MAX_CANTIDAD, Math.floor(Number(it['q'])));
    if (!Number.isFinite(q) || q < 1) continue;
    limpia.items[id] = { q, note: String(it['note'] ?? '').slice(0, MAX_NOTA) };
    limpia.order.push(id);
  }
  return limpia;
}
