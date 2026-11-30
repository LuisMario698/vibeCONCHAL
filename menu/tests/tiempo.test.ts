import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  horaEnZona, parsearDia, estadoHorario, formatoHora, gruposHorario, textoGrupoDias, textoEstado, textoEstadoCorto,
  type Horario,
} from '../src/scripts/logica/tiempo.ts';

const ZONA = 'America/Hermosillo';
const H: Horario = {
  domingo: { abre: '12:00', cierra: '22:00' },
  lunes: { abre: '12:00', cierra: '22:00' },
  martes: { abre: '12:00', cierra: '22:00' },
  miercoles: { abre: '12:00', cierra: '22:00' },
  jueves: { abre: '12:00', cierra: '22:00' },
  viernes: { abre: '12:00', cierra: '23:00' },
  sabado: { abre: '12:00', cierra: '23:00' },
};

test('Hermosillo es UTC-7 todo el año (sin horario de verano)', () => {
  // jueves 2026-11-26 05:30 UTC = miércoles 22:30 en Hermosillo
  assert.deepEqual(horaEnZona(new Date('2026-11-26T05:30:00Z'), ZONA), { dia: 3, minutos: 22 * 60 + 30 });
  // julio: sigue siendo UTC-7
  assert.deepEqual(horaEnZona(new Date('2026-07-06T19:00:00Z'), ZONA), { dia: 1, minutos: 12 * 60 });
});

test('parsearDia entiende nombres en español, sin acento y en inglés', () => {
  assert.equal(parsearDia('lunes'), 1);
  assert.equal(parsearDia('Jueves'), 4);
  assert.equal(parsearDia('miércoles'), 3);
  assert.equal(parsearDia('miercoles'), 3);
  assert.equal(parsearDia('SÁBADO'), 6);
  assert.equal(parsearDia('sunday'), 0);
  assert.equal(parsearDia('nada'), null);
  assert.equal(parsearDia(null), null);
  assert.equal(parsearDia(''), null);
});

test('abierto: dice hasta qué hora', () => {
  assert.deepEqual(estadoHorario(H, { dia: 4, minutos: 13 * 60 }), { abierto: true, cierra: '22:00' });
  assert.deepEqual(estadoHorario(H, { dia: 5, minutos: 22 * 60 + 30 }), { abierto: true, cierra: '23:00' });
});

test('antes de abrir: abre hoy', () => {
  assert.deepEqual(estadoHorario(H, { dia: 2, minutos: 9 * 60 }), { abierto: false, abre: '12:00', cuando: 'hoy' });
});

test('después de cerrar: abre mañana', () => {
  assert.deepEqual(estadoHorario(H, { dia: 4, minutos: 22 * 60 }), { abierto: false, abre: '12:00', cuando: 'manana' });
  assert.deepEqual(estadoHorario(H, { dia: 6, minutos: 23 * 60 + 15 }), { abierto: false, abre: '12:00', cuando: 'manana' });
});

test('día cerrado: busca el siguiente día que abre', () => {
  const h: Horario = { ...H, lunes: null, martes: null };
  assert.deepEqual(estadoHorario(h, { dia: 0, minutos: 23 * 60 }), { abierto: false, abre: '12:00', cuando: 3 });
  assert.deepEqual(estadoHorario(h, { dia: 1, minutos: 15 * 60 }), { abierto: false, abre: '12:00', cuando: 3 });
});

test('horario que pasa de medianoche', () => {
  const h: Horario = { ...H, sabado: { abre: '18:00', cierra: '02:00' } };
  assert.deepEqual(estadoHorario(h, { dia: 6, minutos: 23 * 60 }), { abierto: true, cierra: '02:00' });
  assert.deepEqual(estadoHorario(h, { dia: 0, minutos: 60 }), { abierto: true, cierra: '02:00' });
  assert.deepEqual(estadoHorario(h, { dia: 0, minutos: 3 * 60 }), { abierto: false, abre: '12:00', cuando: 'hoy' });
});

test('sin ningún día abierto no inventa hora', () => {
  const h = Object.fromEntries(Object.keys(H).map((k) => [k, null])) as unknown as Horario;
  assert.deepEqual(estadoHorario(h, { dia: 1, minutos: 0 }), { abierto: false, abre: null });
});

test('formatoHora: 24 h en español, am/pm en inglés', () => {
  assert.equal(formatoHora('22:00', 'es'), '22:00');
  assert.equal(formatoHora('12:00', 'es'), '12:00');
  assert.equal(formatoHora('22:00', 'en'), '10\u00a0pm');
  assert.equal(formatoHora('12:00', 'en'), '12\u00a0pm');
  assert.equal(formatoHora('12:30', 'en'), '12:30\u00a0pm');
  assert.equal(formatoHora('00:00', 'en'), '12\u00a0am');
  assert.equal(formatoHora('24:00', 'en'), '12\u00a0am');
  assert.equal(formatoHora('09:05', 'en'), '9:05\u00a0am');
});

test('gruposHorario junta días seguidos con el mismo horario', () => {
  const g = gruposHorario(H);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0], { desde: 0, hasta: 4, horas: { abre: '12:00', cierra: '22:00' } });
  assert.deepEqual(g[1], { desde: 5, hasta: 6, horas: { abre: '12:00', cierra: '23:00' } });
});

test('textoGrupoDias en los dos idiomas', () => {
  assert.equal(textoGrupoDias({ desde: 0, hasta: 4 }, 'es'), 'Domingo a jueves');
  assert.equal(textoGrupoDias({ desde: 5, hasta: 6 }, 'es'), 'Viernes y sábado');
  assert.equal(textoGrupoDias({ desde: 2, hasta: 2 }, 'es'), 'Martes');
  assert.equal(textoGrupoDias({ desde: 0, hasta: 4 }, 'en'), 'Sunday to Thursday');
  assert.equal(textoGrupoDias({ desde: 5, hasta: 6 }, 'en'), 'Friday and Saturday');
});

test('textoEstado arma la frase de la franja de hoy', () => {
  assert.equal(textoEstado({ abierto: true, cierra: '22:00' }, 'es'), 'Abierto ahora, hasta las 22:00');
  assert.equal(textoEstado({ abierto: true, cierra: '23:00' }, 'en'), 'Open now, until 11\u00a0pm');
  assert.equal(textoEstado({ abierto: false, abre: '12:00', cuando: 'hoy' }, 'es'), 'Cerrado ahora. Abre hoy a las 12:00');
  assert.equal(textoEstado({ abierto: false, abre: '12:00', cuando: 'manana' }, 'en'), 'Closed now. Opens tomorrow at 12\u00a0pm');
  assert.equal(textoEstado({ abierto: false, abre: '12:00', cuando: 3 }, 'es'), 'Cerrado ahora. Abre el miércoles a las 12:00');
  assert.equal(textoEstado({ abierto: false, abre: '12:00', cuando: 3 }, 'en'), 'Closed now. Opens Wednesday at 12\u00a0pm');
  assert.equal(textoEstado({ abierto: false, abre: null }, 'es'), null);
});

test('textoEstadoCorto arma la frase de la banda de arriba', () => {
  assert.equal(textoEstadoCorto({ abierto: true, cierra: '22:00' }, 'es'), 'Abierto · hasta las 22:00');
  assert.equal(textoEstadoCorto({ abierto: true, cierra: '23:00' }, 'en'), 'Open · until 11\u00a0pm');
  assert.equal(textoEstadoCorto({ abierto: false, abre: '12:00', cuando: 'hoy' }, 'es'), 'Cerrado · abre hoy a las 12:00');
  assert.equal(textoEstadoCorto({ abierto: false, abre: '12:00', cuando: 'manana' }, 'en'), 'Closed · opens tomorrow at 12\u00a0pm');
  assert.equal(textoEstadoCorto({ abierto: false, abre: '12:00', cuando: 3 }, 'es'), 'Cerrado · abre el miércoles a las 12:00');
  assert.equal(textoEstadoCorto({ abierto: false, abre: '12:00', cuando: 3 }, 'en'), 'Closed · opens Wednesday at 12\u00a0pm');
  assert.equal(textoEstadoCorto({ abierto: false, abre: null }, 'en'), null);
});
