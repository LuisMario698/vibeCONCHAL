/** Búsqueda en la carta: sin acentos, sin mayúsculas, todas las palabras deben aparecer. */

export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function coincide(pajar: string, consulta: string): boolean {
  const palabras = normalizar(consulta).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const p = normalizar(pajar);
  return palabras.every((w) => p.includes(w));
}
