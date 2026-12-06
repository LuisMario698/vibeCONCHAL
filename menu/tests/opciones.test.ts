import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, faltan, hayQueElegir, extra, nombres, clave, deltaTexto, type Grupos } from '../src/scripts/logica/opciones.ts';
import { sanearComanda, formatoPrecio } from '../src/scripts/logica/comanda.ts';

const n = (es: string, en = es) => ({ es, en });
const G: Grupos = {
  tamano: { tipo: 'uno', nombre: n('Tamaño', 'Size'), def: 'mediano', opciones: [
    { id: 'chico', nombre: n('Chico', 'Small'), precio: -40 }, { id: 'mediano', nombre: n('Mediano', 'Medium') }, { id: 'grande', nombre: n('Grande', 'Large'), precio: 50 },
  ] },
  salsa: { tipo: 'uno', nombre: n('Salsa', 'Sauce'), opciones: [{ id: 'bbq', nombre: n('BBQ') }, { id: 'bufalo', nombre: n('Búfalo', 'Buffalo') }] },
  extras: { tipo: 'varios', nombre: n('Extras'), max: 2, opciones: [
    { id: 'aguacate', nombre: n('Aguacate', 'Avocado'), precio: 20 }, { id: 'pulpo', nombre: n('Pulpo', 'Octopus'), precio: 45 }, { id: 'queso', nombre: n('Queso extra', 'Extra cheese'), precio: 15.5 },
  ] },
  sin: { tipo: 'quitar', nombre: n('Quitar', 'Leave out'), opciones: [{ id: 'cebolla', nombre: n('Sin cebolla', 'No onion') }, { id: 'cilantro', nombre: n('Sin cilantro', 'No cilantro') }] },
};

test('normalizar: orden de la carta, sin repetidos, opciones que existen y default', () => {
  const ids = ['tamano', 'extras', 'sin'];
  assert.deepEqual(normalizar([], ids, G), ['tamano:mediano']);
  assert.deepEqual(normalizar([], ids, G, false), []);
  assert.deepEqual(
    normalizar(['sin:cilantro', 'extras:pulpo', 'tamano:grande', 'extras:aguacate', 'sin:cilantro', 'sin:nada', 'otro:x', 7, null], ids, G),
    ['tamano:grande', 'extras:aguacate', 'extras:pulpo', 'sin:cilantro'],
  );
  // «uno»: solo una (la primera en el orden de la carta); «varios»: hasta max
  assert.deepEqual(normalizar(['tamano:grande', 'tamano:chico'], ids, G), ['tamano:chico']);
  assert.deepEqual(normalizar(['extras:queso', 'extras:pulpo', 'extras:aguacate'], ids, G), ['tamano:mediano', 'extras:aguacate', 'extras:pulpo']);
  // un grupo que el platillo no tiene no cuenta
  assert.deepEqual(normalizar(['salsa:bbq'], ids, G), ['tamano:mediano']);
});

test('faltan y hayQueElegir: los «uno» sin opción por defecto', () => {
  assert.deepEqual(faltan([], ['tamano', 'salsa', 'sin'], G), ['tamano', 'salsa']);
  assert.deepEqual(faltan(normalizar([], ['tamano', 'salsa'], G), ['tamano', 'salsa'], G), ['salsa']);
  assert.deepEqual(faltan(['tamano:chico', 'salsa:bbq'], ['tamano', 'salsa'], G), []);
  assert.equal(hayQueElegir(['tamano', 'extras'], G), false);
  assert.equal(hayQueElegir(['tamano', 'salsa'], G), true);
  assert.equal(hayQueElegir([], G), false);
});

test('extra, nombres, clave y deltaTexto', () => {
  const sel = ['tamano:chico', 'extras:aguacate', 'extras:queso', 'sin:cebolla'];
  assert.equal(extra(sel, G), -4.5);
  assert.equal(extra([], G), 0);
  assert.deepEqual(nombres(sel, G, 'es'), ['Chico', 'Aguacate', 'Queso extra', 'Sin cebolla']);
  assert.deepEqual(nombres(sel, G, 'en'), ['Small', 'Avocado', 'Extra cheese', 'No onion']);
  assert.equal(clave('coctel', sel), 'coctel~tamano:chico,extras:aguacate,extras:queso,sin:cebolla');
  assert.equal(clave('limonada', []), 'limonada');
  assert.equal(deltaTexto(20, formatoPrecio), '+$20');
  assert.equal(deltaTexto(-110, formatoPrecio), '−$110');
  assert.equal(deltaTexto(undefined, formatoPrecio), '');
  assert.equal(deltaTexto(0, formatoPrecio), '');
});

test('sanearComanda: el pedido guardado de antes (sin opciones) se lee con las opciones por defecto', () => {
  const mods = new Map<string, readonly string[]>([['coctel', ['tamano', 'extras']], ['alitas', ['salsa']], ['limonada', []]]);
  const viejo = {
    items: { coctel: { q: 2, note: 'bien frío' }, alitas: { q: 1, note: '' }, limonada: { q: 3, note: '' } },
    order: ['coctel', 'alitas', 'limonada'],
    folio: 'ACDE',
  };
  const c = sanearComanda(viejo, mods, G);
  assert.deepEqual(c.order, ['coctel~tamano:mediano', 'alitas', 'limonada']);
  assert.deepEqual(c.items['coctel~tamano:mediano'], { id: 'coctel', sel: ['tamano:mediano'], q: 2, note: 'bien frío' });
  // (las alitas sin salsa elegida se quedan: en el pedido se ve «Elige la salsa» y se cambia con «Cambiar»)
  assert.deepEqual(c.items['alitas'], { id: 'alitas', sel: [], q: 1, note: '' });
  assert.equal(c.folio, 'ACDE');
});

test('sanearComanda: renglones con opciones, opciones borradas y renglones que quedan iguales se juntan', () => {
  const mods = new Map<string, readonly string[]>([['coctel', ['tamano', 'extras']]]);
  const raw = {
    items: {
      'coctel~tamano:grande,extras:pulpo': { id: 'coctel', sel: ['tamano:grande', 'extras:pulpo'], q: 1, note: 'a' },
      // el dueño quitó la opción «ostion»: queda igual que el de arriba y se junta
      'coctel~tamano:grande,extras:ostion': { id: 'coctel', sel: ['extras:ostion', 'tamano:grande', 'extras:pulpo'], q: 2, note: 'b' },
      'coctel~raro': { id: 'coctel', sel: 'no es lista', q: 1, note: '' },
      'fantasma~x': { id: 'fantasma', sel: [], q: 1, note: '' },
    },
    order: ['coctel~tamano:grande,extras:pulpo', 'coctel~tamano:grande,extras:ostion', 'coctel~raro', 'fantasma~x'],
  };
  const c = sanearComanda(raw, mods, G);
  assert.deepEqual(c.order, ['coctel~tamano:grande,extras:pulpo', 'coctel~tamano:mediano']);
  assert.deepEqual(c.items['coctel~tamano:grande,extras:pulpo'], { id: 'coctel', sel: ['tamano:grande', 'extras:pulpo'], q: 3, note: 'a' });
});
