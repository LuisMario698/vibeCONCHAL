import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resorte, velocidadResorte, pasos, enTramo, planear, cubrir, adentroBase, transformMarco, transformAdentro, cajaEntre, PASOS,
  type Caja,
} from '../src/scripts/logica/vuelo.ts';

const cerca = (a: number, b: number, tol = 0.02) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test('el resorte va de 0 a 1, sin pasarse y siempre hacia adelante', () => {
  assert.equal(resorte(0), 0);
  assert.equal(resorte(1), 1);
  let antes = 0;
  for (let i = 1; i <= 100; i++) {
    const x = resorte(i / 100);
    assert.ok(x >= antes && x <= 1, `paso ${i}: ${x}`);
    antes = x;
  }
  // arranca desde el reposo y a la mitad ya lleva casi todo (sale rápido y frena largo)
  assert.equal(velocidadResorte(0), 0);
  assert.ok(resorte(0.5) > 0.85);
});

test('la velocidad inicial se respeta y la derivada coincide con la curva', () => {
  cerca(velocidadResorte(0, 3), 3, 0.05);
  for (const u of [-2, 0, 2.5]) {
    for (const t of [0.1, 0.3, 0.6]) {
      const h = 1e-5;
      cerca((resorte(t + h, u) - resorte(t - h, u)) / (2 * h), velocidadResorte(t, u), 1e-3);
    }
  }
});

test('las keyframes tienen PASOS + 1 avances y terminan exacto', () => {
  const e = pasos();
  assert.equal(e.length, PASOS + 1);
  assert.equal(e[0], 0);
  assert.equal(e[PASOS], 1);
});

test('interrumpir: sigue desde donde va y con su velocidad, la duración es proporcional a lo que falta', () => {
  const a = enTramo(0, 1, 420, 0, 100);
  assert.ok(a.s > 0.4 && a.s < 1);
  assert.ok(a.v > 0);
  // de regreso a 0: la velocidad que llevaba va en contra (u negativo) y dura menos que el tramo completo
  const p = planear(a.s, 0, a.v, 320);
  assert.ok(p.u < 0);
  assert.ok(p.dur >= 180 && p.dur < 320);
  assert.deepEqual(planear(1, 1, 0, 320), { dur: 0, u: 0 });
});

test('cubrir: igual que object-fit: cover con object-position', () => {
  assert.deepEqual(cubrir({ x: 0, y: 0, w: 100, h: 100 }, 2), { x: -50, y: 0, w: 200, h: 100 });
  assert.deepEqual(cubrir({ x: 10, y: 0, w: 100, h: 100 }, 2, [0, 0.5]), { x: 10, y: 0, w: 200, h: 100 });
  assert.deepEqual(cubrir({ x: 0, y: 0, w: 200, h: 100 }, 1), { x: 0, y: -50, w: 200, h: 200 });
});

/** Lee «translate(x, y) scale(a, b)». */
function leer(t: string): [number, number, number, number] {
  const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\((-?[\d.]+), (-?[\d.]+)\)/.exec(t);
  assert.ok(m, t);
  return m.slice(1).map(Number) as [number, number, number, number];
}
/** Un elemento en `caja` con ese transform y transform-origin 0 0 (su propia esquina): dónde queda. */
function enSuCaja(t: string, c: Caja): Caja {
  const [tx, ty, a, b] = leer(t);
  return { x: c.x + tx, y: c.y + ty, w: c.w * a, h: c.h * b };
}
/** Un punto/caja dentro de un elemento con ese transform (origen 0 0): dónde queda. */
function aplicar(t: string, c: Caja): Caja {
  const [tx, ty, a, b] = leer(t);
  return { x: c.x * a + tx, y: c.y * b + ty, w: c.w * a, h: c.h * b };
}

test('el marco con contraescala: la foto se ve como cover en cada caja intermedia y nunca se deforma', () => {
  const O: Caja = { x: 245, y: 300, w: 129, h: 129 }; // la foto cuadrada de la fila
  const D: Caja = { x: 0, y: 60, w: 390, h: 292.5 };  // la foto 4:3 de la ficha
  const ar = 1600 / 1067, foco: [number, number] = [0.62, 0.5];
  const base = adentroBase(D, ar, foco);
  for (const e of [0, 0.25, 0.5, 0.8, 1]) {
    const R = cajaEntre(O, D, e);
    // la imagen: primero su transform (en coordenadas del marco, desde su caja base), luego el del marco (desde D)
    const local = enSuCaja(transformAdentro(D, R, ar, foco), base);
    const enMarco = aplicar(transformMarco(D, R), local);
    const pantalla = { x: enMarco.x + D.x, y: enMarco.y + D.y, w: enMarco.w, h: enMarco.h };
    const esperado = cubrir(R, ar, foco);
    cerca(pantalla.x, esperado.x, 0.05);
    cerca(pantalla.y, esperado.y, 0.05);
    cerca(pantalla.w, esperado.w, 0.05);
    cerca(pantalla.h, esperado.h, 0.05);
    cerca(pantalla.w / pantalla.h, ar, 1e-3);
    // y el marco ocupa exactamente R
    const marco = aplicar(transformMarco(D, R), { x: 0, y: 0, w: D.w, h: D.h });
    cerca(marco.x + D.x, R.x, 0.01);
    cerca(marco.w, R.w, 0.01);
  }
});
