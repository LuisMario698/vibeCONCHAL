import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarMensaje, limpiarCampo, urlWhatsApp, recortarParaUrl, saludoBurbuja, MAX_URL, type DatosMensaje } from '../src/scripts/logica/whatsapp.ts';
import { datosVacios, type DatosPedido } from '../src/scripts/logica/pedido.ts';

const LINEAS = [
  { cantidad: 2, nombre: 'Tostada de atún', precio: 120, nota: 'sin cebolla, porfa', encargo: false },
  { cantidad: 1, nombre: 'Aguachile de camarón', precio: 240, nota: '', encargo: false },
  { cantidad: 2, nombre: 'Alitas', precio: 165, nota: '', encargo: false },
];
const PROMO = { aqui: 'alitas 2×1, en consumo en el local.', fuera: 'alitas' };

function msj(cambios: Partial<Omit<DatosMensaje, 'datos'>> & { datos?: Partial<DatosPedido> } = {}): DatosMensaje {
  const { datos, ...resto } = cambios;
  return {
    folio: 'K7Q2', actualizado: false, tipo: 'aqui', ubic: null, lineas: LINEAS, promo: null, encargo: false,
    total: 810, cerrado: false, apertura: null, tiempo: [20, 30], envio: null, demo: false,
    ...resto,
    datos: { ...datosVacios(), ...datos },
  };
}

test('comer aquí, con mesa, nombre, promo, encargo y demo: el texto exacto', () => {
  assert.equal(armarMensaje(msj({ datos: { mesa: '7', nombre: 'Ana' }, promo: PROMO, encargo: true, demo: true })), [
    '*Pedido Conchal · #K7Q2*',
    '🍽️ *Comer aquí · Mesa 7*',
    'Nombre: Ana',
    '',
    '2 × Tostada de atún — $240',
    '   ↳ sin cebolla, porfa',
    '1 × Aguachile de camarón — $240',
    '2 × Alitas — $330',
    '',
    '☀️ Promo de hoy: alitas 2×1, en consumo en el local.',
    '⚠️ Trae algo por encargo: ¿con cuánto tiempo lo pido?',
    '*Total: $810*',
    '¿Me lo confirman? Gracias.',
    '_Demo: precios de ejemplo._',
  ].join('\n'));
});

test('comer aquí sin mesa ni nombre', () => {
  const m = armarMensaje(msj());
  assert.match(m, /^🍽️ \*Comer aquí\*$/m);
  assert.doesNotMatch(m, /Nombre:/);
  assert.doesNotMatch(m, /Demo/);
  assert.doesNotMatch(m, /☀️|⚠️/);
});

test('para llevar lo antes posible, con promo (fuera del local) y cerrado', () => {
  assert.equal(armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana Peña' }, promo: PROMO, encargo: true, demo: true })), [
    '*Pedido Conchal · #K7Q2*',
    '🥡 *Para llevar*',
    'Nombre: Ana Peña',
    'Hora: lo antes posible (~20–30 min)',
    '',
    '2 × Tostada de atún — $240',
    '   ↳ sin cebolla, porfa',
    '1 × Aguachile de camarón — $240',
    '2 × Alitas — $330',
    '',
    '☀️ El 2×1 de alitas es solo en el local: aquí va a precio normal.',
    '⚠️ Trae algo por encargo: ¿con cuánto tiempo lo pido?',
    '*Total: $810*',
    '¿Me confirman a qué hora paso? Gracias.',
    '_Demo: precios de ejemplo._',
  ].join('\n'));
  const fija = armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '14:30' } }));
  assert.match(fija, /^Hora: hoy a las 14:30$/m);
  assert.match(fija, /^¿Me confirman\? Gracias\.$/m);
  const cerrado = armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana' }, cerrado: true, apertura: '12:00' }));
  assert.match(cerrado, /^Hora: cuando abran \(12:00\)$/m);
  assert.match(cerrado, /^_Lo mando con el local cerrado: es para cuando abran \(12:00\)\._$/m);
  // a una hora ya elegida, con el local cerrado: una sola hora para la cocina
  const fijaCerrado = armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '12:30' }, cerrado: true, apertura: '12:00' }));
  assert.match(fijaCerrado, /^Hora: hoy a las 12:30$/m);
  assert.doesNotMatch(fijaCerrado, /para cuando abran/);
  assert.match(fijaCerrado, /^_Lo mando con el local cerrado \(abren a las 12:00\)\._$/m);
});

test('cerca del cierre: para llevar lo antes posible y a domicilio lo dicen; a una hora o en el local, no', () => {
  const nota = /^_Lo mando cerca del cierre \(22:00\): ¿todavía alcanzo\?_$/m;
  assert.match(armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana' }, cierre: '22:00' })), nota);
  assert.match(armarMensaje(msj({ tipo: 'domicilio', datos: { nombre: 'Ana', calle: 'Calle 13', colonia: 'Centro', pago: 'tarjeta' }, cierre: '22:00' })), nota);
  assert.doesNotMatch(armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '21:30' }, cierre: '22:00' })), /cierre/);
  assert.doesNotMatch(armarMensaje(msj({ cierre: '22:00' })), /cierre/);
  assert.doesNotMatch(armarMensaje(msj({ tipo: 'llevar', datos: { nombre: 'Ana' } })), /cierre/);
});

test('a domicilio: «Col. Centro» no sale «col. Col. Centro»', () => {
  const dir = (colonia: string) => /^Dirección: .*$/m.exec(armarMensaje(msj({ tipo: 'domicilio', datos: { nombre: 'Ana', calle: 'Calle 5 #10', colonia, pago: 'tarjeta' } })))?.[0];
  assert.equal(dir('Col. Centro'), 'Dirección: Calle 5 #10, col. Centro');
  assert.equal(dir('colonia Las Conchas'), 'Dirección: Calle 5 #10, col. Las Conchas');
  assert.equal(dir('COL Centro'), 'Dirección: Calle 5 #10, col. Centro');
  assert.equal(dir('Colosio'), 'Dirección: Calle 5 #10, col. Colosio');
});

test('a domicilio con referencias, mapa y efectivo con cambio: el texto exacto', () => {
  assert.equal(armarMensaje(msj({
    tipo: 'domicilio', promo: PROMO, cerrado: true, apertura: '12:00', demo: true,
    ubic: { lat: 31.317201, lng: -113.537399 },
    datos: { nombre: 'Ana Peña', calle: 'Calle Sinaloa 123', colonia: 'Centro', refs: 'Casa azul, portón blanco', pago: 'efectivo', cambio: '1000' },
  })), [
    '*Pedido Conchal · #K7Q2*',
    '🛵 *A domicilio*',
    'Nombre: Ana Peña',
    'Dirección: Calle Sinaloa 123, col. Centro',
    'Referencias: Casa azul, portón blanco',
    'Mapa: https://maps.google.com/?q=31.31720,-113.53740',
    'Pago: efectivo, paga con $1,000',
    '',
    '2 × Tostada de atún — $240',
    '   ↳ sin cebolla, porfa',
    '1 × Aguachile de camarón — $240',
    '2 × Alitas — $330',
    '',
    '☀️ El 2×1 de alitas es solo en el local: aquí va a precio normal.',
    '*Total: $810 + envío*',
    '¿Cuánto es el envío? Gracias.',
    '_Lo mando con el local cerrado: es para cuando abran (12:00)._',
    '_Demo: precios de ejemplo._',
  ].join('\n'));
});

test('a domicilio: formas de pago, sin referencias ni mapa, y con costo de envío fijo', () => {
  const base = { nombre: 'Ana', calle: 'Calle 13 #45', colonia: 'Centro' };
  assert.match(armarMensaje(msj({ tipo: 'domicilio', datos: { ...base, pago: 'efectivo' } })), /^Pago: efectivo$/m);
  assert.match(armarMensaje(msj({ tipo: 'domicilio', datos: { ...base, pago: 'tarjeta' } })), /^Pago: tarjeta \(terminal\)$/m);
  assert.match(armarMensaje(msj({ tipo: 'domicilio', datos: { ...base, pago: 'transferencia' } })), /^Pago: transferencia \(¿me pasan los datos\?\)$/m);
  const fijo = armarMensaje(msj({ tipo: 'domicilio', envio: 40, datos: { ...base, pago: 'tarjeta' } }));
  assert.doesNotMatch(fijo, /Referencias|Mapa/);
  assert.match(fijo, /^Envío: \$40\n\*Total: \$850\*\n¿Me confirman el tiempo de entrega\? Gracias\.$/m);
});

test('precio faltante: «precio por confirmar» o «por encargo», y total por confirmar', () => {
  const m = armarMensaje(msj({
    total: null, encargo: true,
    lineas: [
      { cantidad: 1, nombre: 'Charola de sushi', precio: null, nota: '', encargo: true },
      { cantidad: 2, nombre: 'Ceviche', precio: null, nota: '', encargo: false },
    ],
  }));
  assert.match(m, /^1 × Charola de sushi — por encargo$/m);
  assert.match(m, /^2 × Ceviche — precio por confirmar$/m);
  assert.match(m, /^\*Total: por confirmar\*$/m);
  assert.match(armarMensaje(msj({ tipo: 'domicilio', total: null, datos: { nombre: 'A', calle: 'abc', colonia: 'cd', pago: 'tarjeta' } })), /^\*Total: por confirmar\*$/m);
  // con envío fijo, el envío sale aunque el total esté por confirmar
  assert.match(armarMensaje(msj({ tipo: 'domicilio', envio: 40, total: null, datos: { nombre: 'A', calle: 'abc', colonia: 'cd', pago: 'tarjeta' } })), /^Envío: \$40\n\*Total: por confirmar\*$/m);
});

test('reenviado con cambios: «actualizado» en el encabezado', () => {
  assert.match(armarMensaje(msj({ actualizado: true })), /^\*Pedido Conchal · #K7Q2 · actualizado\*$/m);
});

test('lo que escribe el cliente no rompe el formato', () => {
  const m = armarMensaje(msj({ tipo: 'llevar', datos: { nombre: '*Ana*\n_Peña_' }, lineas: [{ ...LINEAS[0]!, nota: 'sin\r\ncebolla ~ni~ `chile`' }] }));
  assert.match(m, /^Nombre: Ana · Peña$/m);
  assert.match(m, /^ {3}↳ sin · cebolla ni chile$/m);
});

test('limpiarCampo: quita * _ ~ `, saltos y controles; recorta con «…»', () => {
  assert.equal(limpiarCampo('*hola* _a_ ~b~ `c`', 50), 'hola a b c');
  assert.equal(limpiarCampo('uno\ndos\r\ntres\rcuatro', 50), 'uno · dos · tres · cuatro');
  assert.equal(limpiarCampo('\n\nuno\n\n\ndos\n', 50), 'uno · dos');
  assert.equal(limpiarCampo('a\u0000b\u0007c\u009Fd\te', 50), 'a b c d e');
  assert.equal(limpiarCampo('   mucho     espacio  ', 50), 'mucho espacio');
  assert.equal(limpiarCampo('abcdefghij', 5), 'abcd…');
  assert.equal(limpiarCampo('abcde', 5), 'abcde');
  // un emoji no se parte a la mitad
  assert.equal(limpiarCampo('🦐🦐🦐🦐🦐🦐', 4), '🦐🦐🦐…');
});

test('urlWhatsApp: sin número deja elegir el chat; con número, lada 52', () => {
  assert.equal(urlWhatsApp(null, 'Hola & adiós'), 'https://wa.me/?text=Hola%20%26%20adi%C3%B3s');
  assert.equal(urlWhatsApp('6381234567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
  assert.equal(urlWhatsApp('638 123 4567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
  assert.equal(urlWhatsApp('526381234567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
  assert.match(urlWhatsApp(null, 'a\nb'), /text=a%0Ab$/);
});

test('urlWhatsApp: ida y vuelta con acentos, signos, saltos y emojis', () => {
  const texto = 'Peña ñ á é í ó ú ü Ü & # + ? = % / \n línea 2\r\n🍽️🥡🛵☀️⚠️👋 *negrita* _cursiva_';
  for (const n of [null, '6381234567']) {
    const url = urlWhatsApp(n, texto);
    assert.equal(decodeURIComponent(url.split('text=')[1] ?? ''), texto);
    assert.doesNotMatch(url.split('text=')[1] ?? '', /[ #&+?=\n]/, 'quedaron signos sin codificar');
  }
  assert.equal(saludoBurbuja(null), `https://wa.me/?text=${encodeURIComponent('Hola Conchal 👋 Tengo una pregunta:')}`);
});

test('recortarParaUrl: 20 platillos con notas largas y referencias largas caben en el enlace', () => {
  const lineas = Array.from({ length: 20 }, (_, i) => ({
    cantidad: 3, nombre: `Aguachile de camarón ${i}`, precio: 240, encargo: false,
    nota: 'ñáéíóú sin cebolla, con mucho limón y chiltepín aparte; por favor bien frío, gracias ñáéíóú'.slice(0, 80),
  }));
  const m = msj({ tipo: 'domicilio', lineas, total: 14400, datos: { nombre: 'Ana Peña', calle: 'Calle Sinaloa 123', colonia: 'Centro', refs: 'á'.repeat(140), pago: 'efectivo' } });
  assert.ok(urlWhatsApp(null, armarMensaje(m)).length > MAX_URL, 'el caso de prueba debería pasarse del largo');
  const r = recortarParaUrl(m, '6381234567');
  assert.ok(r.url.length <= MAX_URL, `la URL mide ${r.url.length}`);
  assert.equal(r.recortado, true);
  // el texto para copiar va completo
  assert.equal(r.texto, armarMensaje(m));
  // con notas normales basta con recortarlas a 40
  const llanas = lineas.map((l) => ({ ...l, nota: 'sin cebolla, con mucho limon y chiltepin aparte; por favor bien frio, gracias!!' }));
  const r2 = recortarParaUrl({ ...m, lineas: llanas }, null);
  assert.ok(urlWhatsApp(null, armarMensaje({ ...m, lineas: llanas })).length > MAX_URL);
  assert.ok(r2.url.length <= MAX_URL, `la URL mide ${r2.url.length}`);
  assert.match(decodeURIComponent(r2.url.split('text=')[1] ?? ''), /↳ sin cebolla, con mucho limon y chiltepi…$/m);
  // un pedido normal no se recorta
  const corto = recortarParaUrl(msj(), null);
  assert.equal(corto.recortado, false);
  assert.equal(decodeURIComponent(corto.url.split('text=')[1] ?? ''), corto.texto);
});

test('urlWhatsApp: medio emoji (un sustituto suelto) no truena; el emoji completo pasa entero', () => {
  const roto = `Nombre: ${'a'.repeat(3)}\ud83d`;
  assert.doesNotThrow(() => urlWhatsApp(null, roto));
  assert.equal(decodeURIComponent(urlWhatsApp(null, roto).split('text=')[1] ?? ''), 'Nombre: aaa');
  assert.equal(decodeURIComponent(urlWhatsApp(null, 'x\udc00y 🦐').split('text=')[1] ?? ''), 'xy 🦐');
  // un mensaje armado con datos guardados rotos tampoco truena
  const m = msj({ tipo: 'llevar', datos: { nombre: `Ana\ud83d` }, lineas: [{ ...LINEAS[0]!, nota: 'sin chile \ud83c' }] });
  assert.doesNotThrow(() => recortarParaUrl(m, null));
  assert.match(decodeURIComponent(recortarParaUrl(m, null).url.split('text=')[1] ?? ''), /^Nombre: Ana$/m);
});
