/**
 * Los datos del cliente que se recuerdan para su próximo pedido (localStorage «conchal-cliente-v1»): tipo de pedido,
 * nombre, dirección y forma de pago. Se quedan en su teléfono: solo salen dentro del mensaje cuando él toca «Enviar
 * pedido por WhatsApp». Nunca se guardan la ubicación, «con cuánto pagas», la hora ni la mesa (la mesa ya tiene su
 * propia clave con vencimiento, logica/mesa.ts).
 *
 * Lo que se lee se limpia con las mismas reglas que lo que se escribe (sin caracteres de control, espacios juntos,
 * largo máximo, tipo y pago de la lista): un valor roto o de otra versión se descarta completo. (Va escrito a mano y
 * no con zod: zod en el navegador pesaría más que todo el paso 2.)
 */
import { TIPOS, PAGOS, type Tipo, type Pago } from './pedido.ts';
import { cortar } from './texto.ts';

export const CLAVE_CLIENTE = 'conchal-cliente-v1';
export const MAX_CLIENTE = { nombre: 40, calle: 80, colonia: 60, refs: 140 } as const;

export interface Cliente {
  tipo: Tipo | null;
  nombre: string;
  calle: string;
  colonia: string;
  refs: string;
  pago: Pago | null;
}
export const clienteVacio = (): Cliente => ({ tipo: null, nombre: '', calle: '', colonia: '', refs: '', pago: null });

/** Sin caracteres de control ni separadores de línea, con los espacios juntos y recortado a `max` caracteres completos. */
export function limpiarTexto(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return cortar(v.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim(), max).trim();
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lo guardado ya limpio, o null si no sirve (otra versión, tipo o pago que no existen, no es un objeto). */
export function sanearCliente(raw: unknown): Cliente | null {
  if (!esObjeto(raw) || raw['v'] !== 1) return null;
  const tipo = raw['tipo'] ?? null;
  const pago = raw['pago'] ?? null;
  if (tipo !== null && !(TIPOS as readonly unknown[]).includes(tipo)) return null;
  if (pago !== null && !(PAGOS as readonly unknown[]).includes(pago)) return null;
  return {
    tipo: tipo as Tipo | null,
    nombre: limpiarTexto(raw['nombre'], MAX_CLIENTE.nombre),
    calle: limpiarTexto(raw['calle'], MAX_CLIENTE.calle),
    colonia: limpiarTexto(raw['colonia'], MAX_CLIENTE.colonia),
    refs: limpiarTexto(raw['refs'], MAX_CLIENTE.refs),
    pago: pago as Pago | null,
  };
}

/** Lee el texto guardado. `borrar`: estaba roto y hay que quitarlo. */
export function leerCliente(guardado: string | null): { cliente: Cliente | null; borrar: boolean } {
  if (guardado === null) return { cliente: null, borrar: false };
  try {
    const c = sanearCliente(JSON.parse(guardado));
    return c ? { cliente: c, borrar: false } : { cliente: null, borrar: true };
  } catch {
    return { cliente: null, borrar: true };
  }
}

/** El texto que se guarda: solo los campos permitidos, ya limpios (nada más, aunque `datos` traiga más). */
export function escribirCliente(datos: Partial<Cliente> & Record<string, unknown>): string {
  const limpio = sanearCliente({ ...datos, v: 1, tipo: datos.tipo ?? null, pago: datos.pago || null }) ?? clienteVacio();
  return JSON.stringify({ v: 1, ...limpio });
}
