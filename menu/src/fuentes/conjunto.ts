/**
 * Caracteres que llevan las fuentes autoalojadas.
 *
 * Es el español y el inglés de la carta, más la puntuación que usa: con eso cabe todo lo que se imprime y lo que
 * un cliente escribe en una nota. Si algún día aparece un carácter que no está aquí (por ejemplo una «ç» en un
 * nombre), el navegador lo dibuja con la fuente de respaldo y lo demás sigue igual.
 *
 * Lo usan scripts/fuentes.ts (para recortar los archivos woff2) y src/layouts/Base.astro (para el unicode-range
 * de cada @font-face), así los dos dicen siempre lo mismo.
 */

const rango = (desde: number, hasta: number): string =>
  String.fromCodePoint(...Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i));

export const CARACTERES =
  rango(0x20, 0x7e) + // ASCII imprimible: letras, números, $, signos
  '\u00a0\u2009\u202f' + // espacios que no se cortan (los usa el formato de horas y números)
  '¡¿«»°ªº·×' +
  'áéíóúüñÁÉÍÓÚÜÑ' +
  '–—‘’“”…•−→';

/**
 * Caveat (letra de mano) solo escribe palitos, números, notas y avisos cortos: lleva letras, números y la
 * puntuación de una nota, sin símbolos técnicos. Es la fuente que más pesa por letra.
 */
export const CARACTERES_MANO = [...CARACTERES].filter((c) => !'#$%&*+<=>@[\\]^_`{|}~•°ªº→'.includes(c)).join('');

/** Convierte los caracteres en el valor de `unicode-range` (U+20-7E,U+A0,…), con rangos contiguos juntos. */
export function unicodeRange(caracteres: string = CARACTERES): string {
  const puntos = [...new Set([...caracteres].map((c) => c.codePointAt(0) ?? 0))].sort((a, b) => a - b);
  const tramos: [number, number][] = [];
  for (const p of puntos) {
    const ultimo = tramos.at(-1);
    if (ultimo && p === ultimo[1] + 1) ultimo[1] = p;
    else tramos.push([p, p]);
  }
  const hex = (n: number) => n.toString(16).toUpperCase();
  return tramos.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(',');
}
