import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promoDelDia, diaDePromo } from '../src/scripts/logica/promo.ts';
import { horaEnZona } from '../src/scripts/logica/tiempo.ts';

const PROMOS = [
  { dia: 'lunes', platillo: 'alitas' },
  { dia: 'jueves', platillo: 'margarita' },
] as const;

test('lunes alitas, jueves margaritas', () => {
  assert.equal(promoDelDia(PROMOS, 1)?.platillo, 'alitas');
  assert.equal(promoDelDia(PROMOS, 4)?.platillo, 'margarita');
});

test('los demás días no hay promo', () => {
  for (const d of [0, 2, 3, 5, 6]) assert.equal(promoDelDia(PROMOS, d), null);
});

test('el día se calcula en Hermosillo, no en el reloj del teléfono', () => {
  // lunes 2026-11-30 a las 23:30 en Hermosillo = martes 06:30 UTC
  const fecha = new Date('2026-12-01T06:30:00Z');
  assert.equal(horaEnZona(fecha, 'America/Hermosillo').dia, 1);
  assert.equal(diaDePromo(fecha, 'America/Hermosillo', null), 1);
  assert.equal(promoDelDia(PROMOS, diaDePromo(fecha, 'America/Hermosillo', null))?.platillo, 'alitas');
});

test('?dia= fuerza el día para pruebas', () => {
  const lunes = new Date('2026-11-30T19:00:00Z');
  assert.equal(diaDePromo(lunes, 'America/Hermosillo', 'jueves'), 4);
  assert.equal(diaDePromo(lunes, 'America/Hermosillo', 'martes'), 2);
  assert.equal(diaDePromo(lunes, 'America/Hermosillo', 'basura'), 1);
});
