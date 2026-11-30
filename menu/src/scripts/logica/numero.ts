/**
 * El número de WhatsApp al que va el pedido: el de negocio.json ("whatsapp"; null = el cliente elige el chat).
 * Solo en la demo (precios de ejemplo), ?wa=<10 dígitos> en la dirección fija un número de prueba para esa pestaña
 * (sessionStorage), para que el dueño se mande pedidos a su propio teléfono. Fuera de la demo se ignora.
 */

export const CLAVE_WA_PRUEBA = 'conchal-wa-prueba-v1';
const DIEZ = /^\d{10}$/;

export interface ResultadoWa {
  /** el número de prueba que vale para esta pestaña, o null */
  prueba: string | null;
  /** lo que hay que guardar en sessionStorage, si hay que guardarlo */
  guardar: string | null;
}

/** `param`: el ?wa= de la dirección; `guardado`: lo que ya había en sessionStorage. */
export function resolverNumeroPrueba(param: string | null, demo: boolean, guardado: string | null): ResultadoWa {
  if (!demo) return { prueba: null, guardar: null };
  if (param !== null && DIEZ.test(param)) return { prueba: param, guardar: param };
  return { prueba: guardado !== null && DIEZ.test(guardado) ? guardado : null, guardar: null };
}

/** El número al que va el pedido: en la demo, el de prueba si lo hay; si no, el del negocio (o null). */
export function numeroWa(demo: boolean, prueba: string | null, negocio: string | null): string | null {
  return demo && prueba && DIEZ.test(prueba) ? prueba : negocio;
}

/** «638 123 4567» */
export function numeroLegible(n: string): string {
  const d = n.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : n;
}
