import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuadrosGiro, escalaGiro } from '../src/scripts/logica/giro.ts';

/** La caja (ancho, alto) de un rectángulo w × h girado `g` grados y escalado `k`. */
function caja(w: number, h: number, g: number, k: number): [number, number] {
  const th = (g * Math.PI) / 180;
  const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
  return [k * (w * c + h * s), k * (w * s + h * c)];
}
/** Escala interpolada linealmente entre los cuadros (como el navegador entre dos `rotate() scale()`). */
function escalaEn(cuadros: { transform: string; offset: number }[], p: number): number {
  const ks = cuadros.map((c) => Number(/scale\(([\d.]+)\)/.exec(c.transform)?.[1]));
  let i = 0;
  while (i < cuadros.length - 2 && cuadros[i + 1]!.offset <= p) i++;
  const a = cuadros[i]!.offset, b = cuadros[i + 1]!.offset;
  return ks[i]! + ((ks[i + 1]! - ks[i]!) * (p - a)) / (b - a);
}

// iPhone vertical, iPhone horizontal (diálogo de 430 × 342), iPad y escritorio (430 de ancho), 320
const TAMANOS: [number, number][] = [[390, 664], [430, 342], [430, 1024], [430, 800], [320, 568], [430, 300]];

test('el giro nunca se sale de su caja, en ningún ángulo (también entre cuadros)', () => {
  for (const [w, h] of TAMANOS) {
    const cuadros = cuadrosGiro(w, h, 0);
    for (let p = 0; p <= 1.0001; p += 0.0005) {
      const g = p * 180;
      const [bw, bh] = caja(w, h, g, escalaEn(cuadros, Math.min(p, 1)));
      assert.ok(bw <= w + 0.5 && bh <= h + 0.5, `${w}×${h} a ${g.toFixed(1)}°: ${bw.toFixed(1)}×${bh.toFixed(1)}`);
    }
  }
});

test('el giro empieza y acaba a escala 1, derecho y de cabeza', () => {
  const c = cuadrosGiro(390, 664, 180);
  assert.equal(c[0]!.transform, 'rotate(180deg) scale(1)');
  assert.equal(c.at(-1)!.transform, 'rotate(360deg) scale(1)');
  assert.equal(c[0]!.offset, 0);
  assert.equal(c.at(-1)!.offset, 1);
  assert.equal(escalaGiro(390, 664, 0), 1);
  assert.equal(escalaGiro(390, 664, 180), 1);
  assert.equal(escalaGiro(0, 0, 90), 1);
});

test('a medio giro se encoge lo justo: el lado largo acostado cabe en el corto', () => {
  const k = escalaGiro(390, 664, 90);
  assert.ok(Math.abs(k - 0.96 * (390 / 664)) < 1e-9);
});
