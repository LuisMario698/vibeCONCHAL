import { horaEnZona, parsearDia, CLAVES_DIA, type ClaveDia } from './tiempo.ts';

/** Día que cuenta para la promo: el de Hermosillo, o el forzado con ?dia= (solo para pruebas). */
export function diaDePromo(fecha: Date, zona: string, forzado: string | null): number {
  return parsearDia(forzado) ?? horaEnZona(fecha, zona).dia;
}

/** La promo que aplica ese día (0 = domingo), o null. */
export function promoDelDia<P extends { dia: ClaveDia }>(promos: readonly P[], dia: number): P | null {
  const clave = CLAVES_DIA[dia];
  return promos.find((p) => p.dia === clave) ?? null;
}
