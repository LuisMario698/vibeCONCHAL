/**
 * Los modificadores de un platillo (menu.json → "modificadores"), sin DOM para poder probarlos (tests/opciones.test.ts).
 *
 * - Un grupo es «uno» (se elige una sola opción: tamaño, tortilla, salsa; con `def`, la que va si no se cambia; sin
 *   `def`, el cliente tiene que elegir), «varios» (extras opcionales, hasta `max`) o «quitar» (sin cebolla…, gratis).
 * - Lo elegido es una lista de «grupo:opcion» en el orden de la carta (el de los grupos del platillo y el de las
 *   opciones de cada grupo): así dos pedidos iguales dan la misma lista y la misma clave de renglón.
 * - La clave de un renglón del pedido es el id del platillo y lo elegido: «coctel~coctel-tamano:grande». El mismo
 *   platillo con otras opciones es otro renglón.
 */
import type { Idioma } from './tiempo.ts';

export interface Opcion { id: string; nombre: { es: string; en: string }; precio?: number | undefined }
export interface Grupo {
  tipo: 'uno' | 'varios' | 'quitar';
  nombre: { es: string; en: string };
  def?: string | undefined;
  max?: number | undefined;
  opciones: readonly Opcion[];
}
export type Grupos = Readonly<Record<string, Grupo>>;

/** Lo elegido, limpio y en el orden de la carta. `rellenar`: los «uno» sin elegir llevan su opción por defecto. */
export function normalizar(sel: readonly unknown[], ids: readonly string[], G: Grupos, rellenar = true): string[] {
  const pedidas = new Set(sel.filter((s): s is string => typeof s === 'string'));
  const out: string[] = [];
  for (const g of ids) {
    const grupo = G[g];
    if (!grupo) continue;
    let n = 0;
    const tope = grupo.tipo === 'uno' ? 1 : grupo.max ?? grupo.opciones.length;
    for (const o of grupo.opciones) {
      if (n < tope && pedidas.has(`${g}:${o.id}`)) { out.push(`${g}:${o.id}`); n++; }
    }
    if (!n && rellenar && grupo.tipo === 'uno' && grupo.def) out.push(`${g}:${grupo.def}`);
  }
  return out;
}

/** Los grupos «uno» que aún no tienen opción (los obligatorios sin elegir), en orden. */
export function faltan(sel: readonly string[], ids: readonly string[], G: Grupos): string[] {
  return ids.filter((g) => G[g]?.tipo === 'uno' && !sel.some((s) => s.startsWith(`${g}:`)));
}

/** ¿Hay que elegir algo antes de poder agregarlo (un «uno» sin opción por defecto)? */
export function hayQueElegir(ids: readonly string[], G: Grupos): boolean {
  return ids.some((g) => G[g]?.tipo === 'uno' && !G[g]?.def);
}

function opcion(s: string, G: Grupos): Opcion | undefined {
  const i = s.indexOf(':');
  return G[s.slice(0, i)]?.opciones.find((o) => o.id === s.slice(i + 1));
}

/** Lo que suman (o restan: «media orden») las opciones elegidas al precio del platillo, en pesos. */
export function extra(sel: readonly string[], G: Grupos): number {
  let centavos = 0;
  for (const s of sel) centavos += Math.round((opcion(s, G)?.precio ?? 0) * 100);
  return centavos / 100;
}

/** Los nombres de lo elegido, en orden: «Harina», «Queso extra», «Sin cebolla». */
export function nombres(sel: readonly string[], G: Grupos, L: Idioma): string[] {
  const out: string[] = [];
  for (const s of sel) { const o = opcion(s, G); if (o) out.push(o.nombre[L]); }
  return out;
}

/** La clave del renglón del pedido. */
export function clave(id: string, sel: readonly string[]): string {
  return sel.length ? `${id}~${sel.join(',')}` : id;
}

/** «+$20», «−$110» (con el signo menos de verdad), o '' si no cambia el precio. */
export function deltaTexto(precio: number | undefined, formato: (pesos: number) => string): string {
  if (!precio) return '';
  return `${precio > 0 ? '+' : '−'}${formato(Math.abs(precio))}`;
}
