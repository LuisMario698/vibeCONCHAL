import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esquemaNegocio, esquemaPedidos, PEDIDOS_DEFAULT } from '../src/data/esquema.ts';
import negocio from '../src/data/negocio.json' with { type: 'json' };

const PEDIDOS = { tipos: ['aqui', 'llevar', 'domicilio'], llevar: { tiempo: [20, 30] }, domicilio: { costo: null, minimo: null, zona: null }, pagos: ['efectivo'] };

test('esquema: el bloque "pedidos" de negocio.json es válido', () => {
  const r = esquemaNegocio.safeParse(negocio);
  assert.ok(r.success, r.success ? '' : r.error.message);
  assert.ok(esquemaPedidos.safeParse({ ...PEDIDOS, domicilio: { costo: 40, minimo: 250, zona: 'Puerto Peñasco' } }).success);
});

test('esquema: tipos repetidos, tiempo invertido, campos extra y valores fuera de rango no pasan', () => {
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, tipos: ['aqui', 'aqui'] }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, tipos: [] }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, tipos: ['avion'] }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, llevar: { tiempo: [30, 20] } }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, llevar: { tiempo: [2, 20] } }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, extra: 1 }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, domicilio: { costo: null, minimo: null, zona: null, radio: 3 } }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, domicilio: { costo: -5, minimo: null, zona: null } }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, domicilio: { costo: 40.5, minimo: null, zona: null } }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, pagos: [] }).success, false);
  assert.equal(esquemaPedidos.safeParse({ ...PEDIDOS, pagos: ['bitcoin'] }).success, false);
});

test('esquema: sin el bloque "pedidos", va el de siempre', () => {
  const { pedidos: _, ...sin } = negocio;
  const r = esquemaNegocio.safeParse(sin);
  assert.ok(r.success, r.success ? '' : r.error.message);
  assert.deepEqual(r.data.pedidos, PEDIDOS_DEFAULT);
});
