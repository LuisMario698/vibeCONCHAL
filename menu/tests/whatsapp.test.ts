import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mensajeWhatsApp, urlWhatsApp } from '../src/scripts/logica/whatsapp.ts';

const textos = {
  hola: 'Hola, Conchal. Quiero pedir para recoger:',
  encargo: 'La charola de sushi es por encargo: ¿con cuánto tiempo la pido?',
  totalPendiente: 'Total: me lo confirman, por favor.',
  total: 'Total: {total}',
  pregunta: '¿A qué hora puedo pasar? Gracias.',
};

test('mensaje con platillos, notas y total pendiente', () => {
  const m = mensajeWhatsApp({
    lineas: [
      { cantidad: 2, nombre: 'Taco gobernador', nota: 'sin cebolla' },
      { cantidad: 1, nombre: 'Ceviche', nota: '' },
    ],
    encargo: false,
    total: null,
    textos,
  });
  assert.equal(m, [
    'Hola, Conchal. Quiero pedir para recoger:',
    '- 2 × Taco gobernador (sin cebolla)',
    '- 1 × Ceviche',
    '',
    'Total: me lo confirman, por favor.',
    '¿A qué hora puedo pasar? Gracias.',
  ].join('\n'));
});

test('con charola pregunta por el encargo y con precios pone el total', () => {
  const m = mensajeWhatsApp({
    lineas: [{ cantidad: 1, nombre: 'Charola de sushi', nota: '' }],
    encargo: true,
    total: '$650',
    textos,
  });
  assert.match(m, /¿con cuánto tiempo la pido\?/);
  assert.match(m, /^Total: \$650$/m);
  assert.doesNotMatch(m, /me lo confirman/);
});

test('sin número del negocio, WhatsApp deja elegir el chat', () => {
  assert.equal(urlWhatsApp(null, 'Hola & adiós'), 'https://wa.me/?text=Hola%20%26%20adi%C3%B3s');
});

test('con número usa el 52 de México', () => {
  assert.equal(urlWhatsApp('6381234567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
  assert.equal(urlWhatsApp('638 123 4567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
  assert.equal(urlWhatsApp('526381234567', 'Hola'), 'https://wa.me/526381234567?text=Hola');
});

test('los saltos de línea viajan codificados', () => {
  assert.match(urlWhatsApp(null, 'a\nb'), /text=a%0Ab$/);
});
