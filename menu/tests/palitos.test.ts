import { test } from 'node:test';
import assert from 'node:assert/strict';
import { palitosSvg } from '../src/scripts/logica/palitos.ts';

const trazos = (svg: string) => (svg.match(/<path /g) ?? []).length;

test('sin cantidad no dibuja nada', () => {
  assert.equal(palitosSvg(0, false), '');
});

test('de 1 a 4 dibuja un palito por cada uno', () => {
  for (let q = 1; q <= 4; q++) assert.equal(trazos(palitosSvg(q, false)), q);
});

test('el quinto es la raya que cruza los cuatro', () => {
  const svg = palitosSvg(5, false);
  assert.equal(trazos(svg), 5);
  assert.match(svg, /M-1 21 Q16 15 38 8/);
});

test('más de cinco se escribe ×N a mano', () => {
  const svg = palitosSvg(7, false);
  assert.equal(trazos(svg), 0);
  assert.match(svg, /×7/);
});

test('solo el último trazo se anima', () => {
  const svg = palitosSvg(3, true);
  assert.equal((svg.match(/class="draw"/g) ?? []).length, 1);
  assert.ok(svg.lastIndexOf('class="draw"') > svg.lastIndexOf('<path ') - 1);
  assert.equal(palitosSvg(3, false).includes('draw'), false);
});

test('es decorativo para lectores de pantalla', () => {
  assert.match(palitosSvg(2, false), /aria-hidden="true"/);
  assert.match(palitosSvg(9, false), /aria-hidden="true"/);
});
