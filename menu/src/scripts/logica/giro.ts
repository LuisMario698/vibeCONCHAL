/**
 * El giro de la vista del mesero (180°, para enseñarle la pantalla a quien está enfrente). Lo que gira es la tarjeta
 * entera (#meseroIn) dentro de su <dialog>, que recorta: a cada ángulo la tarjeta se encoge lo justo para caber
 * entera en su propia caja, con un poco de aire. Solo transform (rotate + scale), así que Safari lo compone.
 */

/**
 * Los ángulos con cuadro. Junto a 0° y 180° la escala necesaria cae en picada (cualquier giro a escala 1 ya se sale),
 * así que ahí van más juntos; en medio basta cada 15°. Con estos, la interpolación lineal entre cuadros no rebasa.
 */
const ANGULOS = [0, 0.5, 1, 2, 4, 7, 11, 15, 30, 45, 60, 75, 90];
/** El aire que queda alrededor de la tarjeta a medio giro. */
const AIRE = 0.96;

/** La escala con la que un rectángulo w × h, girado `grados`, cabe en una caja w × h (1 derecho o de cabeza). */
export function escalaGiro(w: number, h: number, grados: number): number {
  if (!(w > 0) || !(h > 0)) return 1;
  const th = (grados * Math.PI) / 180;
  const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
  if (s < 1e-9) return 1;
  return AIRE * Math.min(1, w / (w * c + h * s), h / (w * s + h * c));
}

/**
 * Los cuadros del giro desde `r0` (0 o 180) hasta `r0 + 180`. Offsets lineales: el easing va en las
 * opciones de la animación, así que la escala de cada cuadro siempre corresponde a su ángulo.
 */
export function cuadrosGiro(w: number, h: number, r0: number): { transform: string; offset: number }[] {
  const cuadros: { transform: string; offset: number }[] = [];
  const angulos = [...ANGULOS, ...ANGULOS.slice(0, -1).reverse().map((g) => 180 - g)];
  for (const g of angulos) {
    const k = escalaGiro(w, h, g);
    cuadros.push({ transform: `rotate(${r0 + g}deg) scale(${+k.toFixed(4)})`, offset: g / 180 });
  }
  return cuadros;
}
