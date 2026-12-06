/**
 * El mensaje de WhatsApp con el pedido y su enlace (wa.me). El mensaje va SIEMPRE en español (lo lee el
 * restaurante), con el formato de WhatsApp (*negritas*, _cursivas_), corto y fácil de leer en la cocina.
 * Lo que escribe el cliente se limpia (limpiarCampo) para que no rompa el formato ni el renglón.
 */
import { formatoPrecio, MAX_NOTA } from './comanda.ts';
import type { DatosPedido, Tipo } from './pedido.ts';
import { MAX_CLIENTE } from './cliente.ts';
import { urlWhatsApp } from './enlace.ts';
import { limpiarCampo } from './texto.ts';

export { urlWhatsApp, saludoBurbuja, SALUDO_BURBUJA } from './enlace.ts';
export { limpiarCampo } from './texto.ts';

export interface LineaMensaje {
  cantidad: number;
  /** el nombre en español */
  nombre: string;
  /** las opciones elegidas, en español («Grande», «Con pulpo», «Sin cebolla») */
  opciones?: readonly string[];
  precio: number | null;
  nota: string;
  /** es «por encargo» */
  encargo: boolean;
}

export interface DatosMensaje {
  folio: string;
  /** ya se había mandado este folio con otro contenido */
  actualizado: boolean;
  tipo: Tipo;
  datos: DatosPedido;
  ubic: { lat: number; lng: number } | null;
  lineas: readonly LineaMensaje[];
  /** solo si el pedido trae el platillo de la promo de hoy: `aqui` es promo.mesero; `fuera`, su nombre («alitas») */
  promo: { aqui: string; fuera: string } | null;
  encargo: boolean;
  /** suma de los platillos, o null si falta algún precio */
  total: number | null;
  /** el local está cerrado ahora */
  cerrado: boolean;
  /** a qué hora abre («12:00»), si está cerrado */
  apertura: string | null;
  /** abierto, pero lo que se pide ahora quedaría al cierre: a qué hora cierra («22:00») (pedido.ts → cercaDelCierre) */
  cierre?: string | null;
  /** minutos que tarda la cocina para llevar: [20, 30] */
  tiempo: readonly [number, number];
  /** costo fijo del envío a domicilio, o null si se confirma por WhatsApp */
  envio: number | null;
  demo: boolean;
  /** recortes para que el enlace no pase de MAX_URL (recortarParaUrl) */
  limites?: { nota?: number; refs?: number };
}

const PAGO: Record<string, string> = { tarjeta: 'tarjeta (terminal)', transferencia: 'transferencia (¿me pasan los datos?)' };

export function armarMensaje(m: DatosMensaje): string {
  const d = m.datos;
  const lim = { nota: m.limites?.nota ?? MAX_NOTA, refs: m.limites?.refs ?? MAX_CLIENTE.refs };
  const nombre = limpiarCampo(d.nombre, MAX_CLIENTE.nombre);
  const r: string[] = [`*Pedido Conchal · #${m.folio}${m.actualizado ? ' · actualizado' : ''}*`];
  const fijaHora = m.tipo === 'llevar' && d.cuando === 'hora' && !!d.hora;
  if (m.tipo === 'aqui') {
    const mesa = d.mesa.replace(/\D/g, '').slice(0, 3);
    r.push(`🍽️ *Comer aquí${mesa ? ` · Mesa ${mesa}` : ''}*`);
    if (nombre) r.push(`Nombre: ${nombre}`);
  } else if (m.tipo === 'llevar') {
    r.push('🥡 *Para llevar*', `Nombre: ${nombre}`);
    r.push(`Hora: ${fijaHora ? `hoy a las ${d.hora}` : m.cerrado && m.apertura ? `cuando abran (${m.apertura})` : `lo antes posible (~${m.tiempo[0]}–${m.tiempo[1]} min)`}`);
  } else {
    r.push('🛵 *A domicilio*', `Nombre: ${nombre}`);
    // (si el cliente ya escribió «Col. Centro», no sale «col. Col. Centro»)
    const colonia = limpiarCampo(d.colonia, MAX_CLIENTE.colonia).replace(/^col(onia)?\.?\s+/i, '');
    r.push(`Dirección: ${limpiarCampo(d.calle, MAX_CLIENTE.calle)}, col. ${colonia}`);
    const refs = limpiarCampo(d.refs, lim.refs);
    if (refs) r.push(`Referencias: ${refs}`);
    if (m.ubic) r.push(`Mapa: https://maps.google.com/?q=${m.ubic.lat.toFixed(5)},${m.ubic.lng.toFixed(5)}`);
    const cambio = d.cambio.trim();
    if (d.pago === 'efectivo') r.push(`Pago: efectivo${/^\d+$/.test(cambio) && Number(cambio) > 0 ? `, paga con ${formatoPrecio(Number(cambio))}` : ''}`);
    else if (d.pago) r.push(`Pago: ${PAGO[d.pago]}`);
  }
  r.push('');
  for (const l of m.lineas) {
    const precio = l.precio !== null ? formatoPrecio(l.cantidad * l.precio) : l.encargo ? 'por encargo' : 'precio por confirmar';
    r.push(`${l.cantidad} × ${limpiarCampo(l.nombre, 80)} — ${precio}`);
    // (las opciones van en su renglón, antes de la nota: «• Grande · Con pulpo · Sin cebolla»)
    const opc = (l.opciones ?? []).map((o) => limpiarCampo(o, 40)).filter(Boolean);
    if (opc.length) r.push(`   • ${opc.join(' · ')}`);
    const nota = lim.nota > 0 ? limpiarCampo(l.nota, lim.nota) : '';
    if (nota) r.push(`   ↳ ${nota}`);
  }
  r.push('');
  if (m.promo) r.push(m.tipo === 'aqui' ? `☀️ Promo de hoy: ${m.promo.aqui}` : `☀️ El 2×1 de ${m.promo.fuera} es solo en el local: aquí va a precio normal.`);
  if (m.encargo) r.push('⚠️ Trae algo por encargo: ¿con cuánto tiempo lo pido?');
  if (m.total === null) {
    if (m.tipo === 'domicilio' && m.envio !== null) r.push(`Envío: ${formatoPrecio(m.envio)}`);
    r.push('*Total: por confirmar*');
  }
  else if (m.tipo === 'domicilio' && m.envio === null) r.push(`*Total: ${formatoPrecio(m.total)} + envío*`);
  else if (m.tipo === 'domicilio' && m.envio !== null) r.push(`Envío: ${formatoPrecio(m.envio)}`, `*Total: ${formatoPrecio(m.total + m.envio)}*`);
  else r.push(`*Total: ${formatoPrecio(m.total)}*`);
  if (m.tipo === 'aqui') r.push('¿Me lo confirman? Gracias.');
  else if (m.tipo === 'llevar') r.push(fijaHora ? '¿Me confirman? Gracias.' : '¿Me confirman a qué hora paso? Gracias.');
  else r.push(m.envio !== null ? '¿Me confirman el tiempo de entrega? Gracias.' : '¿Cuánto es el envío? Gracias.');
  if (m.tipo !== 'aqui' && m.cerrado && m.apertura) {
    // (con una hora ya elegida no se dice «para cuando abran»: en la cocina se leerían dos horas)
    r.push(fijaHora ? `_Lo mando con el local cerrado (abren a las ${m.apertura})._` : `_Lo mando con el local cerrado: es para cuando abran (${m.apertura})._`);
  } else if (m.tipo !== 'aqui' && !fijaHora && m.cierre) r.push(`_Lo mando cerca del cierre (${m.cierre}): ¿todavía alcanzo?_`);
  if (m.demo) r.push('_Demo: precios de ejemplo._');
  return r.join('\n');
}

/** Más largo que esto, algunos teléfonos y navegadores cortan el enlace (el texto completo sigue en «Copiar»). */
export const MAX_URL = 4000;

/**
 * El mensaje y su enlace. Si el enlace pasa de MAX_URL, primero se recortan las notas a 40 caracteres y luego las
 * referencias a 60 (y, si ni así cabe, las notas a 20 y al final sin notas). `recortado`: el enlace lleva menos que
 * el texto completo, que sigue entero en `texto` (para «Copiar el pedido»).
 */
export function recortarParaUrl(m: DatosMensaje, numero: string | null): { texto: string; url: string; recortado: boolean } {
  const completo = armarMensaje(m);
  let url = urlWhatsApp(numero, completo);
  if (url.length <= MAX_URL) return { texto: completo, url, recortado: false };
  for (const limites of [{ nota: 40 }, { nota: 40, refs: 60 }, { nota: 20, refs: 60 }, { nota: 0, refs: 60 }]) {
    url = urlWhatsApp(numero, armarMensaje({ ...m, limites }));
    if (url.length <= MAX_URL) break;
  }
  return { texto: completo, url, recortado: true };
}
