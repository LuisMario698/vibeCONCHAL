/** Dibujos de línea para la ficha de cada platillo (viewBox 0 0 120 90). */
export const DIBUJOS = {
  taco: '<path d="M14 66 A46 46 0 0 1 106 66 Z"/><path d="M24 52 q8 -9 16 0 t16 0 t16 0 t16 0 t10 -2"/><path d="M40 42 q4 -6 9 -2 M62 38 q5 -5 9 0"/>',
  tostada: '<ellipse cx="60" cy="60" rx="46" ry="14"/><path d="M26 54 q14 -14 30 -5 q16 -12 36 3"/><path d="M40 47 l6 -3 l4 5 l-6 3 z M64 43 l6 -2 l3 5 l-6 2 z"/>',
  bowl: '<path d="M14 44 h92 a46 32 0 0 1 -92 0 z"/><path d="M38 40 c-8 -12 8 -20 14 -8 M64 40 c-6 -12 10 -18 14 -6"/><circle cx="90" cy="30" r="9"/><path d="M90 21 v18 M81 30 h18"/>',
  burrito: '<rect x="16" y="32" width="88" height="32" rx="16"/><path d="M40 33 l-8 30 M62 33 l-8 30 M84 33 l-8 30"/>',
  roll: '<circle cx="32" cy="52" r="16"/><circle cx="32" cy="52" r="7"/><circle cx="62" cy="52" r="16"/><circle cx="62" cy="52" r="7"/><circle cx="92" cy="52" r="16"/><circle cx="92" cy="52" r="7"/>',
  tray: '<rect x="8" y="38" width="104" height="34" rx="6"/><circle cx="28" cy="55" r="8"/><circle cx="48" cy="55" r="8"/><circle cx="68" cy="55" r="8"/><circle cx="90" cy="55" r="8"/>',
  burger: '<path d="M24 44 a36 22 0 0 1 72 0 z"/><rect x="20" y="49" width="80" height="10" rx="5"/><path d="M22 64 q8 6 16 0 t16 0 t16 0 t16 0 t12 0"/><rect x="24" y="68" width="72" height="10" rx="5"/>',
  wings: '<path d="M26 66 c-10 -20 8 -40 28 -30 c10 6 8 20 -2 26 l-8 12 c-4 6 -14 2 -18 -8 z"/><path d="M68 62 c-6 -22 16 -36 32 -24 c8 8 4 20 -6 24 l-10 10 c-6 4 -14 0 -16 -10 z"/>',
  margarita: '<path d="M28 24 H92 L66 50 H54 Z"/><path d="M60 50 V76 M46 78 H74"/><circle cx="92" cy="24" r="10"/><path d="M92 14 v20"/>',
  beer: '<rect x="36" y="30" width="38" height="48" rx="4"/><path d="M74 40 h8 a8 8 0 0 1 8 8 v12 a8 8 0 0 1 -8 8 h-8"/><path d="M36 32 q6 -10 13 0 q6 -10 12 0 q7 -10 13 0"/><path d="M46 44 v24 M56 44 v24 M66 44 v24"/>',
} as const;

export type Dibujo = keyof typeof DIBUJOS;

export function dibujoSvg(d: Dibujo): string {
  return `<svg viewBox="0 0 120 90" aria-hidden="true">${DIBUJOS[d]}</svg>`;
}
