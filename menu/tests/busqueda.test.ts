import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, coincide } from '../src/scripts/logica/busqueda.ts';

test('normalizar quita acentos y mayúsculas', () => {
  assert.equal(normalizar('Camarón ATÚN'), 'camaron atun');
});

test('coincide sin importar acentos', () => {
  assert.equal(coincide('taco gobernador camaron queso', 'Camarón'), true);
  assert.equal(coincide('tostada de atun', 'ATÚN'), true);
});

test('todas las palabras deben aparecer', () => {
  assert.equal(coincide('aguachile rojo camaron', 'camaron rojo'), true);
  assert.equal(coincide('aguachile rojo camaron', 'camaron verde'), false);
});

test('consulta vacía coincide con todo', () => {
  assert.equal(coincide('lo que sea', '   '), true);
});

test('busca en inglés también', () => {
  assert.equal(coincide('alitas wings chicken', 'wings'), true);
  assert.equal(coincide('alitas wings chicken', 'pizza'), false);
});
