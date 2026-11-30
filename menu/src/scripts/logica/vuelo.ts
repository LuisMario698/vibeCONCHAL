/**
 * Las cuentas del movimiento de las capas (movimiento.ts), sin DOM, para poder probarlas (tests/vuelo.test.ts).
 *
 * - Una sola curva para todo: un resorte críticamente amortiguado (ζ = 1), x(t) = 1 − (1 + ωt)·e^(−ωt), con ω tal
 *   que llega al 99.5 % al final de la duración y normalizado para terminar exacto en 1. Acepta una velocidad
 *   inicial `u` (en «recorridos por duración»): así una animación que se interrumpe sigue con la velocidad que
 *   llevaba (o con la del dedo al soltar) y siempre termina frenando, nunca de golpe.
 * - La foto que vuela entre la lista y la ficha es un marco (overflow: hidden, del tamaño FINAL) que se escala con
 *   transform; adentro, la imagen lleva la escala contraria para que nunca se deforme: lo que el marco estira, la
 *   imagen lo compensa, y en cada paso se ve como object-fit: cover en la caja intermedia. Solo transform: todo
 *   corre en el compositor también en Safari.
 */

export interface Caja { x: number; y: number; w: number; h: number }

/** ω del resorte: (1 + ω)·e^(−ω) = 0.005 → llega al 99.5 % en la duración. */
export const OMEGA = 7.43;
/** Pasos de las keyframes precalculadas (easing 'linear' entre ellos). */
export const PASOS = 20;

const limitarU = (u: number) => Math.max(-3, Math.min(OMEGA - 1, u));

/** Avance 0 → 1 del resorte en t ∈ [0, 1] (t normalizado a la duración), con velocidad inicial `u`. */
export function resorte(t: number, u = 0): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const v = limitarU(u);
  const fin = (1 + OMEGA - v) * Math.exp(-OMEGA);
  const d = (1 + (OMEGA - v) * t) * Math.exp(-OMEGA * t);
  return (1 - d) / (1 - fin);
}

/** Derivada del avance respecto a t normalizado (para seguir con la misma velocidad al interrumpir). */
export function velocidadResorte(t: number, u = 0): number {
  if (t >= 1) return 0;
  const v = limitarU(u);
  const tt = Math.max(0, t);
  const fin = (1 + OMEGA - v) * Math.exp(-OMEGA);
  return ((v + OMEGA * (OMEGA - v) * tt) * Math.exp(-OMEGA * tt)) / (1 - fin);
}

/** Los avances de cada paso de las keyframes: e(i / PASOS), i = 0…PASOS. */
export function pasos(u = 0, n = PASOS): number[] {
  return Array.from({ length: n + 1 }, (_, i) => resorte(i / n, u));
}

/**
 * Dónde va un tramo que ya corrió `transcurrido` ms de `dur`, de `s0` a `s1`: el valor y su velocidad por ms.
 * Sirve para interrumpir desde donde va.
 */
export function enTramo(s0: number, s1: number, dur: number, u: number, transcurrido: number): { s: number; v: number } {
  const t = dur > 0 ? Math.max(0, Math.min(1, transcurrido / dur)) : 1;
  return { s: s0 + (s1 - s0) * resorte(t, u), v: dur > 0 ? ((s1 - s0) * velocidadResorte(t, u)) / dur : 0 };
}

/**
 * Duración y velocidad inicial normalizada de un tramo nuevo de `s` a `s1`, que empieza con velocidad `v`
 * (unidades de s por ms). La duración es proporcional a lo que falta (mínimo `minimo` ms).
 */
export function planear(s: number, s1: number, v: number, base: number, minimo = 180): { dur: number; u: number } {
  const falta = Math.abs(s1 - s);
  if (falta < 1e-3) return { dur: 0, u: 0 };
  const dur = Math.round(Math.max(minimo, base * falta));
  return { dur, u: limitarU((v * dur) / (s1 - s)) };
}

export const entre = (a: number, b: number, e: number): number => a + (b - a) * e;
export const cajaEntre = (a: Caja, b: Caja, e: number): Caja => ({ x: entre(a.x, b.x, e), y: entre(a.y, b.y, e), w: entre(a.w, b.w, e), h: entre(a.h, b.h, e) });

/** Cómo dibuja object-fit: cover una imagen de proporción `ar` (ancho / alto) en `c`, con object-position `foco`. */
export function cubrir(c: Caja, ar: number, foco: readonly [number, number] = [0.5, 0.5]): Caja {
  const w = c.w / c.h > ar ? c.w : c.h * ar;
  const h = w / ar;
  return { x: c.x + (c.w - w) * foco[0], y: c.y + (c.h - h) * foco[1], w, h };
}

const n2 = (v: number) => Math.round(v * 100) / 100;
const n5 = (v: number) => Math.round(v * 1e5) / 1e5;

/**
 * El marco que vuela vive en la caja final `D`; la imagen de adentro, en el rectángulo que cubre `D`
 * (`adentroBase`, relativo al marco). Para que se vea en la caja `R`: el marco se mueve y escala a `R` y la imagen
 * lleva la escala contraria, de modo que en la pantalla queda exactamente como object-fit: cover en `R`.
 */
export function adentroBase(D: Caja, ar: number, foco: readonly [number, number]): Caja {
  return cubrir({ x: 0, y: 0, w: D.w, h: D.h }, ar, foco);
}
export function transformMarco(D: Caja, R: Caja): string {
  return `translate(${n2(R.x - D.x)}px, ${n2(R.y - D.y)}px) scale(${n5(R.w / D.w)}, ${n5(R.h / D.h)})`;
}
export function transformAdentro(D: Caja, R: Caja, ar: number, foco: readonly [number, number]): string {
  const base = adentroBase(D, ar, foco);
  const C = cubrir(R, ar, foco);
  // el rectángulo de la imagen en coordenadas del marco (antes de su escala)
  const kx = D.w / R.w, ky = D.h / R.h;
  const lx = (C.x - R.x) * kx, ly = (C.y - R.y) * ky, lw = C.w * kx, lh = C.h * ky;
  return `translate(${n2(lx - base.x)}px, ${n2(ly - base.y)}px) scale(${n5(lw / base.w)}, ${n5(lh / base.h)})`;
}
