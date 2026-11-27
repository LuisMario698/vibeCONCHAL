/**
 * Búsqueda en la carta: sin acentos, sin mayúsculas, todas las palabras deben aparecer.
 * Los plurales encuentran el singular ("tacos" → taco, "camarones" → camarón, "margaritas" → margarita):
 * es como la gente busca en una carta mexicana.
 */

export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** La palabra tal cual y, si parece plural, sin la "s" o la "es" final. Palabras cortas ("res", "mas") se quedan. */
export function formas(w: string): string[] {
  if (w.length > 4 && w.endsWith('es')) return [w, w.slice(0, -2), w.slice(0, -1)];
  if (w.length > 3 && w.endsWith('s')) return [w, w.slice(0, -1)];
  return [w];
}

export function coincide(pajar: string, consulta: string): boolean {
  const palabras = normalizar(consulta).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const p = normalizar(pajar);
  return palabras.every((w) => formas(w).some((f) => p.includes(f)));
}
