import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolverMesa, TTL_MESA } from '../src/scripts/logica/mesa.ts';

const AHORA = 1_800_000_000_000;

test('la caducidad es de 3 horas', () => {
  assert.equal(TTL_MESA, 3 * 60 * 60 * 1000);
});

test('?mesa=12 se toma y se guarda con caducidad', () => {
  const r = resolverMesa('12', null, AHORA);
  assert.equal(r.mesa, '12');
  assert.deepEqual(JSON.parse(r.guardar ?? 'null'), { mesa: '12', vence: AHORA + TTL_MESA });
});

test('sin parámetro usa la guardada si no ha vencido', () => {
  const guardado = JSON.stringify({ mesa: '7', vence: AHORA + 1000 });
  assert.deepEqual(resolverMesa(null, guardado, AHORA), { mesa: '7', guardar: null, borrar: false });
});

test('la guardada vencida se borra y no hay mesa', () => {
  const guardado = JSON.stringify({ mesa: '7', vence: AHORA - 1 });
  assert.deepEqual(resolverMesa(null, guardado, AHORA), { mesa: null, guardar: null, borrar: true });
});

test('sin parámetro ni guardada: sin mesa', () => {
  assert.deepEqual(resolverMesa(null, null, AHORA), { mesa: null, guardar: null, borrar: false });
});

test('el parámetro nuevo reemplaza a la guardada', () => {
  const guardado = JSON.stringify({ mesa: '7', vence: AHORA + 1000 });
  assert.equal(resolverMesa('3', guardado, AHORA).mesa, '3');
});

test('parámetro inválido se ignora', () => {
  assert.deepEqual(resolverMesa('abc', null, AHORA), { mesa: null, guardar: null, borrar: false });
  assert.deepEqual(resolverMesa('0', null, AHORA), { mesa: null, guardar: null, borrar: false });
  assert.equal(resolverMesa('<b>5</b>', null, AHORA).mesa, '5');
  assert.equal(resolverMesa('007', null, AHORA).mesa, '7');
  assert.equal(resolverMesa('12345', null, AHORA).mesa, '123');
});

test('guardado corrupto se borra', () => {
  assert.deepEqual(resolverMesa(null, '{malo', AHORA), { mesa: null, guardar: null, borrar: true });
  assert.deepEqual(resolverMesa(null, JSON.stringify({ mesa: '<x>', vence: AHORA + 5 }), AHORA), { mesa: null, guardar: null, borrar: true });
});
