import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validar, listaFaltantes, horasDisponibles, folioNuevo, sanearFolio, firma, datosVacios, ALFABETO_FOLIO,
  TIPOS, PAGOS, DE_FORMATO, cercaDelCierre, type DatosPedido, type Validacion,
} from '../src/scripts/logica/pedido.ts';
import { horaEnZona, type Horario } from '../src/scripts/logica/tiempo.ts';
import { sanearComanda } from '../src/scripts/logica/comanda.ts';

function v(cambios: Partial<Omit<Validacion, 'datos'>> & { datos?: Partial<DatosPedido> } = {}) {
  const { datos, ...resto } = cambios;
  return validar({ tipo: 'aqui', total: 810, tipos: TIPOS, pagos: PAGOS, horas: ['14:00', '14:15'], ...resto, datos: { ...datosVacios(), ...datos } });
}
const campos = (f: ReturnType<typeof validar>) => f.map((x) => `${x.campo}:${x.clave}`);

test('validar: sin tipo, o con un tipo apagado, pide elegir', () => {
  assert.deepEqual(campos(v({ tipo: null })), ['tipo:errTipo']);
  assert.deepEqual(campos(v({ tipo: 'domicilio', tipos: ['aqui', 'llevar'] })), ['tipo:errTipo']);
});

test('validar: comer aquí no pide nada; la mesa, si viene, son 1 a 3 dígitos', () => {
  assert.deepEqual(v(), []);
  assert.deepEqual(v({ datos: { mesa: '12' } }), []);
  assert.deepEqual(v({ datos: { mesa: ' 7 ' } }), []);
  assert.deepEqual(campos(v({ datos: { mesa: '7a' } })), ['mesa:errMesa']);
  assert.deepEqual(campos(v({ datos: { mesa: '1234' } })), ['mesa:errMesa']);
});

test('validar: para llevar pide nombre y, si es a una hora, una de la lista', () => {
  assert.deepEqual(campos(v({ tipo: 'llevar' })), ['nombre:errNombre']);
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { nombre: ' A ' } })), ['nombre:errNombre']);
  assert.deepEqual(v({ tipo: 'llevar', datos: { nombre: 'Ana' } }), []);
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '' } })), ['hora:errHora']);
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '13:00' } })), ['hora:errHora']);
  assert.deepEqual(v({ tipo: 'llevar', datos: { nombre: 'Ana', cuando: 'hora', hora: '14:15' } }), []);
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { cuando: 'hora' } })), ['nombre:errNombre', 'hora:errHora']);
});

test('validar: a domicilio, en el orden de la pantalla', () => {
  assert.deepEqual(campos(v({ tipo: 'domicilio' })), ['nombre:errNombre', 'calle:errCalle', 'colonia:errColonia', 'pago:errPago']);
  const ok = { nombre: 'Ana', calle: 'Calle 13', colonia: 'Centro', pago: 'tarjeta' as const };
  assert.deepEqual(v({ tipo: 'domicilio', datos: ok }), []);
  assert.deepEqual(campos(v({ tipo: 'domicilio', datos: { ...ok, calle: 'ab' } })), ['calle:errCalle']);
  // con un solo pago activo, queda elegido solo
  assert.deepEqual(v({ tipo: 'domicilio', pagos: ['efectivo'], datos: { ...ok, pago: '' } }), []);
  assert.deepEqual(campos(v({ tipo: 'domicilio', pagos: ['efectivo', 'tarjeta'], datos: { ...ok, pago: 'transferencia' } })), ['pago:errPago']);
});

test('validar: «con cuánto pagas» es opcional, solo números y alcanza el total', () => {
  const ok = { nombre: 'Ana', calle: 'Calle 13', colonia: 'Centro', pago: 'efectivo' as const };
  assert.deepEqual(v({ tipo: 'domicilio', datos: ok }), []);
  assert.deepEqual(v({ tipo: 'domicilio', datos: { ...ok, cambio: '1000' } }), []);
  assert.deepEqual(campos(v({ tipo: 'domicilio', datos: { ...ok, cambio: '$1,000' } })), ['cambio:errCambio']);
  // («0» es como no decir con cuánto: ni error ni línea en el mensaje)
  assert.deepEqual(v({ tipo: 'domicilio', datos: { ...ok, cambio: '0' } }), []);
  assert.deepEqual(v({ tipo: 'domicilio', datos: { ...ok, cambio: '000' } }), []);
  assert.deepEqual(campos(v({ tipo: 'domicilio', datos: { ...ok, cambio: '500' } })), ['cambio:errCambioPoco']);
  assert.deepEqual(v({ tipo: 'domicilio', total: null, datos: { ...ok, cambio: '500' } }), []);
  // con tarjeta, lo que haya quedado escrito no cuenta
  assert.deepEqual(v({ tipo: 'domicilio', datos: { ...ok, pago: 'tarjeta', cambio: 'abc' } }), []);
});

test('listaFaltantes: «a», «a y b», «a, b y c»', () => {
  assert.equal(listaFaltantes(['tu nombre'], 'y'), 'tu nombre');
  assert.equal(listaFaltantes(['tu nombre', 'la colonia'], 'y'), 'tu nombre y la colonia');
  assert.equal(listaFaltantes(['tu nombre', 'la calle', 'la colonia'], 'y'), 'tu nombre, la calle y la colonia');
  assert.equal(listaFaltantes(['name', 'street', 'payment'], 'and'), 'name, street and payment');
  assert.equal(listaFaltantes([], 'y'), '');
});

const HORARIO: Horario = {
  domingo: { abre: '12:00', cierra: '22:00' }, lunes: { abre: '12:00', cierra: '22:00' }, martes: null,
  miercoles: { abre: '12:00', cierra: '22:00' }, jueves: { abre: '12:00', cierra: '22:00' },
  viernes: { abre: '12:00', cierra: '01:00' }, sabado: { abre: '12:00', cierra: '23:00' },
};
const m = (dia: number, hora: string) => {
  const [h = 0, mi = 0] = hora.split(':').map(Number);
  return { dia, minutos: h * 60 + mi };
};

test('horasDisponibles: abierto a media tarde, desde ahora + 20 al cuarto de hora siguiente', () => {
  const h = horasDisponibles(HORARIO, m(1, '14:07'), [20, 30]);
  assert.equal(h[0], '14:30');
  assert.equal(h.at(-1), '21:30');
  assert.equal(h[1], '14:45');
  assert.equal(horasDisponibles(HORARIO, m(1, '14:10'), [20, 30])[0], '14:30');
  assert.equal(horasDisponibles(HORARIO, m(1, '14:11'), [20, 30])[0], '14:45');
});

test('horasDisponibles: antes de abrir empieza media hora después de abrir', () => {
  assert.equal(horasDisponibles(HORARIO, m(1, '09:00'), [20, 30])[0], '12:30');
});

test('horasDisponibles: cerca del cierre, o el día que no abre, no hay horas', () => {
  assert.deepEqual(horasDisponibles(HORARIO, m(1, '21:20'), [20, 30]), []);
  assert.deepEqual(horasDisponibles(HORARIO, m(1, '23:00'), [20, 30]), []);
  assert.deepEqual(horasDisponibles(HORARIO, m(2, '13:00'), [20, 30]), []);
  assert.deepEqual(horasDisponibles(HORARIO, m(1, '21:00'), [20, 30]), ['21:30']);
});

test('horasDisponibles: un cierre que cruza la medianoche', () => {
  // viernes de 12:00 a 01:00: a las 23:00 todavía hay hasta las 00:30
  assert.deepEqual(horasDisponibles(HORARIO, m(5, '23:00'), [20, 30]).slice(-3), ['00:00', '00:15', '00:30']);
  // ya es sábado a las 00:05: sigue el turno del viernes
  assert.deepEqual(horasDisponibles(HORARIO, m(6, '00:05'), [20, 30]), ['00:30']);
});

test('horasDisponibles: en la zona de Hermosillo, no en la del teléfono', () => {
  // 21:00 UTC del lunes 30 de noviembre de 2026 = 14:00 en Hermosillo (UTC−7, sin horario de verano)
  const ahora = horaEnZona(new Date('2026-11-30T21:00:00Z'), 'America/Hermosillo');
  assert.deepEqual(ahora, { dia: 1, minutos: 14 * 60 });
  assert.equal(horasDisponibles(HORARIO, ahora, [20, 30])[0], '14:30');
});

test('folio: 4 caracteres del alfabeto sin letras que se confunden', () => {
  for (let i = 0; i < 200; i++) {
    const f = folioNuevo();
    assert.match(f, /^[ACDEFHJKMNPRTUVWXY3479]{4}$/);
    assert.equal(sanearFolio(f), f);
  }
  assert.equal(ALFABETO_FOLIO.length, 22);
  for (const malo of ['K7Q0', 'KOQ2', 'K1Q2', 'KIQ2', 'KLQ2', 'k7tr', 'K7T', 'K7TRA', 42, null]) assert.equal(sanearFolio(malo), null, String(malo));
  // con un azar fijo da siempre lo mismo
  assert.equal(folioNuevo(() => new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7])), 'ACDE');
});

test('el folio viaja en la comanda guardada y se descarta si no vale', () => {
  const ids = new Map([['atun', [] as string[]]]);
  const items = { atun: { q: 1, note: '' } };
  assert.equal(sanearComanda({ items, order: ['atun'], folio: 'K7TR' }, ids, {}).folio, 'K7TR');
  assert.equal(sanearComanda({ items, order: ['atun'], folio: 'K0TR' }, ids, {}).folio, undefined);
  assert.equal(sanearComanda({ items: {}, order: [], folio: 'K7TR' }, ids, {}).folio, undefined);
});

test('firma: cambia si cambia el pedido o los datos', () => {
  const a = firma({ l: [['atun', 2, '']], t: 'aqui', d: { mesa: '7' } });
  assert.equal(a, firma({ l: [['atun', 2, '']], t: 'aqui', d: { mesa: '7' } }));
  assert.notEqual(a, firma({ l: [['atun', 3, '']], t: 'aqui', d: { mesa: '7' } }));
  assert.notEqual(a, firma({ l: [['atun', 2, 'sin cebolla']], t: 'aqui', d: { mesa: '7' } }));
  assert.notEqual(a, firma({ l: [['atun', 2, '']], t: 'llevar', d: { mesa: '7' } }));
});

test('validar: un nombre o una dirección que solo son signos de formato («**») no cuentan', () => {
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { nombre: '**' } })), ['nombre:errNombre']);
  assert.deepEqual(campos(v({ tipo: 'llevar', datos: { nombre: '_ ~' } })), ['nombre:errNombre']);
  assert.deepEqual(
    campos(v({ tipo: 'domicilio', datos: { nombre: 'Ana', calle: '`*`', colonia: '__', pago: 'tarjeta' } })),
    ['calle:errCalle', 'colonia:errColonia'],
  );
  assert.deepEqual(v({ tipo: 'llevar', datos: { nombre: '*Ana*' } }), []);
});

test('DE_FORMATO: la mesa y el cambio mal escritos no son datos que faltan', () => {
  assert.deepEqual([...DE_FORMATO].sort(), ['errCambio', 'errCambioPoco', 'errMesa']);
});

test('cercaDelCierre: si lo que se pide ahora queda listo al cierre o después, la hora de cierre', () => {
  const abierto = { abierto: true as const, cierra: '22:00' };
  assert.equal(cercaDelCierre(abierto, { dia: 1, minutos: 21 * 60 + 40 }, [20, 30]), '22:00');
  assert.equal(cercaDelCierre(abierto, { dia: 1, minutos: 21 * 60 + 39 }, [20, 30]), null);
  assert.equal(cercaDelCierre(abierto, { dia: 1, minutos: 14 * 60 }, [20, 30]), null);
  // cierra después de medianoche
  assert.equal(cercaDelCierre({ abierto: true, cierra: '01:00' }, { dia: 5, minutos: 23 * 60 }, [20, 30]), null);
  assert.equal(cercaDelCierre({ abierto: true, cierra: '01:00' }, { dia: 6, minutos: 50 }, [20, 30]), '01:00');
  // cerrado: lo dice el aviso de cerrado, no este
  assert.equal(cercaDelCierre({ abierto: false, abre: '12:00', cuando: 'hoy' }, { dia: 1, minutos: 600 }, [20, 30]), null);
});

test('la firma de lo enviado viaja con el folio en la comanda guardada (y se descarta si no vale)', () => {
  const ids = new Map([['atun', [] as string[]]]);
  const c = (extra: Record<string, unknown>) => sanearComanda({ items: { atun: { q: 1, note: '' } }, order: ['atun'], folio: 'K7R4', ...extra }, ids, {});
  assert.equal(c({ enviado: '1x9kq0' }).enviado, '1x9kq0');
  assert.equal(c({ enviado: 'NO VALE' }).enviado, undefined);
  assert.equal(c({ enviado: 'a'.repeat(9) }).enviado, undefined);
  assert.equal(sanearComanda({ items: { atun: { q: 1, note: '' } }, order: ['atun'], enviado: 'abc' }, ids, {}).enviado, undefined, 'sin folio no hay enviado');
});
