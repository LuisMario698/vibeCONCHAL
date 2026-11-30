import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerCliente, escribirCliente, sanearCliente, MAX_CLIENTE } from '../src/scripts/logica/cliente.ts';
import { resolverNumeroPrueba, numeroWa, numeroLegible } from '../src/scripts/logica/numero.ts';

test('cliente: JSON roto o de otra versión se descarta y se borra', () => {
  assert.deepEqual(leerCliente(null), { cliente: null, borrar: false });
  assert.deepEqual(leerCliente('{no es json'), { cliente: null, borrar: true });
  assert.deepEqual(leerCliente('[]'), { cliente: null, borrar: true });
  assert.deepEqual(leerCliente(JSON.stringify({ v: 2, nombre: 'Ana' })), { cliente: null, borrar: true });
  assert.deepEqual(leerCliente(JSON.stringify({ nombre: 'Ana' })), { cliente: null, borrar: true });
});

test('cliente: tipo o pago que no existen invalidan todo', () => {
  assert.equal(sanearCliente({ v: 1, tipo: 'avion', nombre: 'Ana' }), null);
  assert.equal(sanearCliente({ v: 1, pago: 'bitcoin', nombre: 'Ana' }), null);
  assert.deepEqual(sanearCliente({ v: 1, tipo: 'llevar', pago: 'tarjeta' }), { tipo: 'llevar', nombre: '', calle: '', colonia: '', refs: '', pago: 'tarjeta' });
});

test('cliente: textos largos y con controles se limpian', () => {
  const c = sanearCliente({
    v: 1, tipo: null, pago: null,
    nombre: `  Ana\u0000\n  Peña ${'x'.repeat(80)}`, calle: 'c'.repeat(200), colonia: 'Centro\t\t', refs: 'r'.repeat(300),
  });
  assert.ok(c);
  assert.equal(c.nombre.length, MAX_CLIENTE.nombre);
  assert.ok(c.nombre.startsWith('Ana Peña xxx'));
  assert.equal(c.calle.length, MAX_CLIENTE.calle);
  assert.equal(c.colonia, 'Centro');
  assert.equal(c.refs.length, MAX_CLIENTE.refs);
  // (un número donde va texto se queda vacío)
  assert.equal(sanearCliente({ v: 1, nombre: 42 })?.nombre, '');
});

test('cliente: guardar y leer de ida y vuelta, sin ubicación, cambio, hora ni mesa', () => {
  const texto = escribirCliente({
    tipo: 'domicilio', nombre: 'Ana Peña', calle: 'Calle 13 #45', colonia: 'Centro', refs: 'casa azul', pago: 'efectivo',
    // lo que nunca se guarda
    ubic: { lat: 31.3, lng: -113.5 }, cambio: '1000', hora: '14:30', mesa: '7', cuando: 'hora',
  });
  const crudo = JSON.parse(texto) as Record<string, unknown>;
  assert.deepEqual(Object.keys(crudo).sort(), ['calle', 'colonia', 'nombre', 'pago', 'refs', 'tipo', 'v']);
  assert.deepEqual(leerCliente(texto), {
    cliente: { tipo: 'domicilio', nombre: 'Ana Peña', calle: 'Calle 13 #45', colonia: 'Centro', refs: 'casa azul', pago: 'efectivo' },
    borrar: false,
  });
  // un pago vacío se guarda como null
  assert.equal((JSON.parse(escribirCliente({ tipo: 'llevar', nombre: 'Ana', pago: null })) as { pago: unknown }).pago, null);
});

test('?wa= de prueba: solo en la demo y con 10 dígitos', () => {
  assert.deepEqual(resolverNumeroPrueba('6381234567', true, null), { prueba: '6381234567', guardar: '6381234567' });
  assert.deepEqual(resolverNumeroPrueba('6381234567', false, null), { prueba: null, guardar: null });
  assert.deepEqual(resolverNumeroPrueba('638123', true, null), { prueba: null, guardar: null });
  assert.deepEqual(resolverNumeroPrueba('+526381234567', true, null), { prueba: null, guardar: null });
  // sin parámetro, el que se guardó en esta pestaña (si vale)
  assert.deepEqual(resolverNumeroPrueba(null, true, '6381234567'), { prueba: '6381234567', guardar: null });
  assert.deepEqual(resolverNumeroPrueba(null, true, 'basura'), { prueba: null, guardar: null });
  assert.deepEqual(resolverNumeroPrueba(null, false, '6381234567'), { prueba: null, guardar: null });
  assert.equal(numeroWa(true, '6381234567', null), '6381234567');
  assert.equal(numeroWa(true, null, '6383838173'), '6383838173');
  assert.equal(numeroWa(false, '6381234567', null), null);
  assert.equal(numeroWa(false, '6381234567', '6383838173'), '6383838173');
  assert.equal(numeroLegible('6381234567'), '638 123 4567');
});

test('cliente: un emoji en el límite no se parte a la mitad (ni al leer ni al guardar)', () => {
  const largo = 'a'.repeat(MAX_CLIENTE.nombre - 1) + '😀';
  assert.equal([...largo].length, MAX_CLIENTE.nombre);
  // un carácter más que el máximo: el emoji (dos unidades de JavaScript) queda entero o fuera, nunca a la mitad
  const mas = 'a'.repeat(MAX_CLIENTE.nombre) + '😀';
  const leido = leerCliente(JSON.stringify({ v: 1, tipo: 'llevar', nombre: mas })).cliente;
  assert.equal(leido?.nombre, 'a'.repeat(MAX_CLIENTE.nombre));
  assert.equal(leerCliente(JSON.stringify({ v: 1, tipo: 'llevar', nombre: largo })).cliente?.nombre, largo);
  const enMedio = 'a'.repeat(MAX_CLIENTE.nombre - 1) + '😀😀';
  const guardado = JSON.parse(escribirCliente({ tipo: 'llevar', nombre: enMedio })) as { nombre: string };
  assert.equal(guardado.nombre, largo);
  assert.doesNotMatch(guardado.nombre, /[\ud800-\udbff]$/);
  // un medio emoji que ya venía guardado se quita
  assert.equal(leerCliente(JSON.stringify({ v: 1, nombre: 'Ana\ud83d' })).cliente?.nombre, 'Ana');
});
