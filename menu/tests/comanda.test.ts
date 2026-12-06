import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totalComanda, contarPlatillos, formatoPrecio, sanearComanda } from '../src/scripts/logica/comanda.ts';

test('total solo cuando todos los platillos tienen precio', () => {
  assert.equal(totalComanda([{ cantidad: 2, precio: 95 }, { cantidad: 1, precio: 180 }]), 370);
  assert.equal(totalComanda([{ cantidad: 2, precio: 95 }, { cantidad: 1, precio: null }]), null);
  assert.equal(totalComanda([{ cantidad: 1, precio: null }]), null);
});

test('comanda vacía no tiene total', () => {
  assert.equal(totalComanda([]), null);
});

test('total con centavos no se descuadra', () => {
  assert.equal(totalComanda([{ cantidad: 3, precio: 0.1 }]), 0.3);
});

test('contarPlatillos suma cantidades', () => {
  assert.equal(contarPlatillos([{ cantidad: 2 }, { cantidad: 3 }]), 5);
  assert.equal(contarPlatillos([]), 0);
});

test('formatoPrecio en pesos', () => {
  assert.equal(formatoPrecio(95), '$95');
  assert.equal(formatoPrecio(1250), '$1,250');
  assert.equal(formatoPrecio(89.5), '$89.50');
});

/** Platillos sin modificadores (el formato de antes): id → sin grupos. */
const sinOpciones = (ids: string[]) => new Map(ids.map((id) => [id, [] as string[]]));

test('sanearComanda descarta lo que no sirve', () => {
  const ids = sinOpciones(['gobernador', 'alitas']);
  const raw = {
    items: {
      gobernador: { q: 2.7, note: 'sin cebolla' },
      alitas: { q: 0, note: '' },
      fantasma: { q: 3, note: '' },
    },
    order: ['gobernador', 'alitas', 'fantasma', 'gobernador'],
  };
  assert.deepEqual(sanearComanda(raw, ids, {}), {
    items: { gobernador: { id: 'gobernador', sel: [], q: 2, note: 'sin cebolla' } },
    order: ['gobernador'],
  });
});

test('sanearComanda acota cantidad y nota', () => {
  const ids = sinOpciones(['gobernador']);
  const r = sanearComanda({ items: { gobernador: { q: 500, note: 'x'.repeat(200) } }, order: ['gobernador'] }, ids, {});
  assert.equal(r.items['gobernador']?.q, 99);
  assert.equal(r.items['gobernador']?.note.length, 80);
});

test('sanearComanda aguanta basura', () => {
  const vacia = { items: {}, order: [] };
  assert.deepEqual(sanearComanda(null, new Map(), {}), vacia);
  assert.deepEqual(sanearComanda('hola', new Map(), {}), vacia);
  assert.deepEqual(sanearComanda({ items: [], order: 'x' }, new Map(), {}), vacia);
  // (una clave heredada, como «constructor», no cuenta como renglón)
  assert.deepEqual(sanearComanda({ items: {}, order: ['constructor', 'toString'] }, sinOpciones(['constructor']), {}), vacia);
});

test('sanearComanda: una nota con un emoji en el límite no se parte a la mitad', () => {
  const ids = sinOpciones(['atun']);
  const nota = 'b'.repeat(79) + '🦐';
  const c = sanearComanda({ items: { atun: { q: 1, note: nota } }, order: ['atun'] }, ids, {});
  assert.equal(c.items['atun']?.note, nota);
  const mas = sanearComanda({ items: { atun: { q: 1, note: 'b'.repeat(80) + '🦐' } }, order: ['atun'] }, ids, {});
  assert.equal(mas.items['atun']?.note, 'b'.repeat(80));
  assert.doesNotThrow(() => encodeURIComponent(mas.items['atun']?.note ?? ''));
});
