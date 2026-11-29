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

test('los plurales encuentran el singular, en español y en inglés', () => {
  const taco = normalizar('Taco gobernador. Camarón, queso fundido y chile poblano. A shrimp taco with melted cheese');
  assert.equal(coincide(taco, 'tacos'), true);
  assert.equal(coincide(taco, 'camarones'), true);
  assert.equal(coincide(taco, 'shrimp tacos'), true);
  assert.equal(coincide('margarita coctel clasico', 'margaritas'), true);
  assert.equal(coincide('hamburguesa de salmon salmon burger', 'hamburguesas'), true);
  assert.equal(coincide('hamburguesa de salmon salmon burger', 'burgers'), true);
  assert.equal(coincide('aguachile rojo', 'aguachiles'), true);
});

test('quitar la s no inventa coincidencias con palabras cortas', () => {
  assert.equal(coincide('taco gobernador', 'res'), false);
  assert.equal(coincide('alitas de pollo', 'mas'), false);
  assert.equal(coincide('tostada de atun', 'tacos'), false);
});

test('las palabras cortas cuentan desde el inicio de una palabra; las largas, también dentro', () => {
  const cocteles = normalizar('Cocteles de la casa. Frutales: fresa, naranja o limón. Fruity: strawberry, orange or lime.');
  assert.equal(coincide(cocteles, 'raw'), false);
  assert.equal(coincide('tostada de atun raw tuna', 'raw'), true);
  assert.equal(coincide('rollo de la casa rice', 'ice'), false);
  assert.equal(coincide(cocteles, 'berry'), true);
  assert.equal(coincide('aguachile de camaron', 'chile'), true);
  assert.equal(coincide('caguama cerveza', 'agua'), false);
  assert.equal(coincide('tacos y burgers', 'burger'), true);
});
