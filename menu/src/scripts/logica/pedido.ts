/**
 * Lo que decide el paso 2 de «Mi pedido» («¿Cómo lo quieres?»), sin DOM para poder probarlo (tests/pedido.test.ts):
 * los tipos de pedido y formas de pago, la validación de los datos, las horas para recoger, el folio y la firma.
 */
import { aMinutos, horasDe, cruzaMedianoche, type Horario, type Momento, type Estado } from './tiempo.ts';
import { limpiarCampo } from './texto.ts';

export const TIPOS = ['aqui', 'llevar', 'domicilio'] as const;
export type Tipo = (typeof TIPOS)[number];
export const PAGOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type Pago = (typeof PAGOS)[number];

/** Lo que el cliente escribe o elige en el paso 2 (todo texto: así viene de los campos). */
export interface DatosPedido {
  nombre: string;
  mesa: string;
  calle: string;
  colonia: string;
  refs: string;
  pago: Pago | '';
  cambio: string;
  cuando: 'pronto' | 'hora';
  hora: string;
}
export const datosVacios = (): DatosPedido => ({ nombre: '', mesa: '', calle: '', colonia: '', refs: '', pago: '', cambio: '', cuando: 'pronto', hora: '' });

/** El campo con el error (el id del campo en pantalla es `pd-{campo}`) y la clave del texto del error. */
export type Campo = 'tipo' | 'nombre' | 'mesa' | 'calle' | 'colonia' | 'hora' | 'pago' | 'cambio';
export type ClaveError = 'errTipo' | 'errNombre' | 'errMesa' | 'errCalle' | 'errColonia' | 'errHora' | 'errPago' | 'errCambio' | 'errCambioPoco';
export interface Falta { campo: Campo; clave: ClaveError }
/** Errores de un dato que sí se escribió pero está mal («7a» en la mesa): el pie dice «Revisa…» y no «Falta…». */
export const DE_FORMATO: ReadonlySet<ClaveError> = new Set<ClaveError>(['errMesa', 'errCambio', 'errCambioPoco']);

export interface Validacion {
  tipo: Tipo | null;
  datos: DatosPedido;
  /** total del pedido en pesos, o null si falta algún precio */
  total: number | null;
  tipos: readonly Tipo[];
  pagos: readonly Pago[];
  /** las horas para recoger que se ofrecen hoy («14:30») */
  horas: readonly string[];
}

/** Lo que mide el dato como saldrá en el mensaje (sin los signos de formato de WhatsApp: «**» no es un nombre). */
const largo = (s: string) => [...limpiarCampo(s, 200)].length;

/** Los errores, en el orden en que se ven en la pantalla (el primero recibe el foco). */
export function validar({ tipo, datos: d, total, tipos, pagos, horas }: Validacion): Falta[] {
  const f: Falta[] = [];
  if (!tipo || !tipos.includes(tipo)) return [{ campo: 'tipo', clave: 'errTipo' }];
  if (tipo === 'aqui') {
    if (d.mesa.trim() && !/^\d{1,3}$/.test(d.mesa.trim())) f.push({ campo: 'mesa', clave: 'errMesa' });
  } else if (tipo === 'llevar') {
    if (largo(d.nombre) < 2) f.push({ campo: 'nombre', clave: 'errNombre' });
    if (d.cuando === 'hora' && !horas.includes(d.hora)) f.push({ campo: 'hora', clave: 'errHora' });
  } else {
    if (largo(d.nombre) < 2) f.push({ campo: 'nombre', clave: 'errNombre' });
    if (largo(d.calle) < 3) f.push({ campo: 'calle', clave: 'errCalle' });
    if (largo(d.colonia) < 2) f.push({ campo: 'colonia', clave: 'errColonia' });
    const pago = pagos.length === 1 ? pagos[0] : d.pago;
    if (!pago || !pagos.includes(pago)) f.push({ campo: 'pago', clave: 'errPago' });
    else if (pago === 'efectivo' && d.cambio.trim() && !/^0+$/.test(d.cambio.trim())) {
      // («0» es como no decir con cuánto: no es un error ni sale en el mensaje)
      const n = d.cambio.trim();
      if (!/^\d+$/.test(n)) f.push({ campo: 'cambio', clave: 'errCambio' });
      else if (total !== null && Number(n) < total) f.push({ campo: 'cambio', clave: 'errCambioPoco' });
    }
  }
  return f;
}

/** «a», «a y b», «a, b y c». */
export function listaFaltantes(cosas: readonly string[], y: string): string {
  if (cosas.length <= 1) return cosas[0] ?? '';
  return `${cosas.slice(0, -1).join(', ')} ${y} ${cosas[cosas.length - 1]}`;
}

/** «14:30» a partir de minutos desde la medianoche (los de después de medianoche dan la vuelta). */
export function hhmm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Las horas para recoger que se ofrecen, cada 15 minutos, del turno que sigue hoy (en la hora de Hermosillo): desde
 * lo que tarda la cocina (`tiempo[0]` minutos desde ahora, redondeado al cuarto de hora siguiente) o media hora
 * después de abrir, lo que sea más tarde, hasta media hora antes de cerrar. Si el turno cruza la medianoche y ya
 * pasó la medianoche, cuenta el turno de ayer. Si ya no queda ninguna, la lista va vacía.
 */
export function horasDisponibles(horario: Horario, ahora: Momento, tiempo: readonly [number, number]): string[] {
  let abre: number, cierra: number;
  const ayer = horasDe(horario, ahora.dia - 1);
  if (ayer && cruzaMedianoche(ayer) && ahora.minutos < aMinutos(ayer.cierra)) {
    abre = aMinutos(ayer.abre) - 1440;
    cierra = aMinutos(ayer.cierra);
  } else {
    const hoy = horasDe(horario, ahora.dia);
    if (!hoy) return [];
    abre = aMinutos(hoy.abre);
    cierra = aMinutos(hoy.cierra) + (cruzaMedianoche(hoy) ? 1440 : 0);
  }
  const cuarto = (m: number) => Math.ceil(m / 15) * 15;
  const desde = cuarto(Math.max(ahora.minutos + tiempo[0], abre + 30));
  const hasta = cierra - 30;
  const out: string[] = [];
  for (let m = desde; m <= hasta; m += 15) out.push(hhmm(m));
  return out;
}

/**
 * La hora de cierre («22:00») si un pedido hecho ahora quedaría listo justo al cierre o después (ahora + lo que
 * tarda la cocina, `tiempo[0]`); si no, o si está cerrado, null.
 */
export function cercaDelCierre(estado: Estado, ahora: Momento, tiempo: readonly [number, number]): string | null {
  if (!estado.abierto) return null;
  let cierra = aMinutos(estado.cierra);
  if (cierra <= ahora.minutos) cierra += 1440;
  return ahora.minutos + tiempo[0] >= cierra ? estado.cierra : null;
}

/** Letras del folio: sin 0/O, 1/I/L, 2/Z, 5/S, 6/G, 8/B (se confunden al dictarlo o leerlo en la cocina). */
export const ALFABETO_FOLIO = 'ACDEFHJKMNPRTUVWXY3479';
const FOLIO = /^[ACDEFHJKMNPRTUVWXY3479]{4}$/;

/** Folio corto de 4 caracteres para que la cocina y el cliente hablen del mismo pedido. */
export function folioNuevo(azar: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let s = '';
  // (sin sesgo: se descartan los bytes que no caben en un múltiplo exacto del alfabeto)
  const tope = 256 - (256 % ALFABETO_FOLIO.length);
  while (s.length < 4) {
    for (const b of azar(8)) {
      if (b < tope && s.length < 4) s += ALFABETO_FOLIO[b % ALFABETO_FOLIO.length];
    }
  }
  return s;
}
export function sanearFolio(v: unknown): string | null {
  return typeof v === 'string' && FOLIO.test(v) ? v : null;
}

/** Huella corta del pedido (platillos, notas, tipo y datos): si cambia después de enviarlo, va «actualizado». */
export function firma(partes: unknown): string {
  const s = JSON.stringify(partes);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
