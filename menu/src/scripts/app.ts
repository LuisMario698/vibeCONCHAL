/**
 * Comportamiento de la carta: agregar platillos (− n +), la barra y la hoja «Mi pedido» (su paso 1, con las fotos),
 * la burbuja de WhatsApp, la ficha de cada platillo, la vista para el mesero, notas para la cocina, buscador,
 * categorías con la ola, idioma y horario de hoy.
 * El paso 2 de «Mi pedido» («¿Cómo lo quieres?», el envío por WhatsApp y «listo») está en pedido-ui.ts, que se baja
 * aparte (import()) cuando hace falta: al tocar «Continuar» o la burbuja, o en un momento libre tras el primer
 * «Agregar». Sin señal también está: el service worker guarda todos los .js del sitio.
 * Lo de app instalable (service worker, «Instalar la carta», aviso de copia guardada) está en pwa.ts; las
 * animaciones (ficha que crece desde la foto, miniatura que vuela, números que ruedan), en movimiento.ts.
 * La carta ya viene impresa en el HTML en los dos idiomas; aquí solo se pinta lo que depende del cliente
 * (su pedido, la hora en Hermosillo, la mesa del QR) y las capas.
 */
import type { ClaveTexto } from '../data/esquema.ts';
import type { FotoLista } from '../data/fotos.ts';
import { sizesCubrir } from './logica/cubrir.ts';
import { horaEnZona, estadoHorario, textoEstadoCorto, type Idioma } from './logica/tiempo.ts';
import { diaDePromo, promoDelDia } from './logica/promo.ts';
import { totalComanda, contarPlatillos, formatoPrecio, sanearComanda, MAX_CANTIDAD, MAX_NOTA, type Comanda } from './logica/comanda.ts';
import { normalizar, faltan, hayQueElegir, extra, nombres, clave, deltaTexto, type Grupos } from './logica/opciones.ts';
import { saludoBurbuja } from './logica/enlace.ts';
import { cortar } from './logica/texto.ts';
import { cuadrosGiro } from './logica/giro.ts';
import { resolverMesa, CLAVE_MESA } from './logica/mesa.ts';
import { resolverNumeroPrueba, numeroWa, CLAVE_WA_PRUEBA } from './logica/numero.ts';
import { coincide } from './logica/busqueda.ts';
import { abrirCapa, cerrarCapa, deslizarParaCerrar, moverOla, contador, cifra, numero, alAgregar, brotar, latir, reducido, calentar, recienAbierta, entrarBurbuja, saltito, ligero } from './movimiento.ts';
import type { UI, Ctx, Paso, Datos } from './pedido-tipos.ts';

type Platillo = Datos['platillos'][number];
type Promo = Datos['promos'][number];

/* ================= datos ================= */
const D = JSON.parse(document.getElementById('datos')?.textContent ?? '{}') as Datos;
const PLAT = new Map<string, Platillo>(D.platillos.map((p) => [p.id, p]));
/** los grupos de modificadores (logica/opciones.ts) */
const G: Grupos = D.grupos;
const KEY = 'conchal-comanda-v1';
const PREFS = 'conchal-prefs-v1'; // también lo lee el script del <head> en Base.astro
const root = document.documentElement;
const params = new URLSearchParams(location.search);
const diaForzado = params.get('dia');

const S = {
  lang: (root.lang === 'en' ? 'en' : 'es') as Idioma,
  c: { items: {}, order: [] } as Comanda,
  q: '',
  buscando: false,
  editing: null as string | null,
  /** la nota como estaba antes de editarla: Escape la regresa (lo escrito se guarda mientras se escribe) */
  notaAntes: '',
  confirmClear: false,
  dia: diaDePromo(new Date(), D.zona, diaForzado),
  mesa: null as string | null,
  /**
   * La ficha abierta: el platillo, cuántos, lo elegido (logica/opciones.ts) y, si se abrió con «Cambiar» desde
   * «Mi pedido», la clave del renglón que se está cambiando. `falta`: se tocó «Agregar» sin elegir un obligatorio.
   */
  ficha: { id: null as string | null, n: 1, sel: [] as string[], editar: null as string | null, falta: false },
  /** la vista de «Mi pedido»: 1 «Tu pedido», 2 «¿Cómo lo quieres?» o «listo» (dura lo que la página) */
  paso: 1 as Paso,
  /** número de WhatsApp de prueba (?wa=, solo en la demo) */
  waPrueba: null as string | null,
  /** el paso 2 no se pudo bajar y no hay señal: el paso 1 ofrece enseñar el pedido al mesero */
  sinPaso2: false,
};
let promo: Promo | null = promoDelDia(D.promos, S.dia);

/* ================= utilidades ================= */
function $<E extends Element = HTMLElement>(sel: string, r: ParentNode = document): E {
  const el = r.querySelector<E>(sel);
  if (!el) throw new Error(`No encontré ${sel}`);
  return el;
}
function $opt<E extends Element = HTMLElement>(sel: string, r: ParentNode = document): E | null {
  return r.querySelector<E>(sel);
}
function $$<E extends Element = HTMLElement>(sel: string, r: ParentNode = document): E[] {
  return Array.from(r.querySelectorAll<E>(sel));
}
function t(k: ClaveTexto, v?: Record<string, string | number>, lang: Idioma = S.lang): string {
  let s = D.textos[lang][k];
  if (v) for (const [x, y] of Object.entries(v)) s = s.split(`{${x}}`).join(String(y));
  return s;
}
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c] ?? c);
}
function plat(id: string): Platillo {
  const p = PLAT.get(id);
  if (!p) throw new Error(`Platillo desconocido: ${id}`);
  return p;
}
function nombre(id: string, lang: Idioma = S.lang): string {
  return plat(id).nombre[lang];
}
/** Los grupos de modificadores del platillo. */
function modsDe(id: string): readonly string[] {
  return PLAT.get(id)?.mods ?? [];
}
/** Lo que va si no se cambia nada: la opción por defecto de cada «uno». */
function selInicial(id: string): string[] {
  return normalizar([], modsDe(id), G);
}
/** Cuántos de ese platillo hay en el pedido (sumando sus renglones, uno por cada combinación de opciones). */
function cantidad(id: string): number {
  let n = 0;
  for (const k of S.c.order) { const it = S.c.items[k]; if (it?.id === id) n += it.q; }
  return n;
}
/** El último renglón de ese platillo (el «− n +» de la lista suma y resta ahí). */
function ultimoDe(id: string): string | null {
  for (let i = S.c.order.length - 1; i >= 0; i--) { const k = S.c.order[i]; if (k && S.c.items[k]?.id === id) return k; }
  return null;
}
/** El precio de una pieza con esas opciones (null si el platillo no tiene precio). */
function precioCon(id: string, sel: readonly string[]): number | null {
  const base = plat(id).precio;
  return base === null ? null : base + extra(sel, G);
}
/** Los nombres de lo elegido, en el idioma dado: «Grande», «Con pulpo», «Sin cebolla». */
function opcionesTexto(sel: readonly string[], L: Idioma = S.lang): string[] {
  return nombres(sel, G, L);
}
function lineas() {
  return S.c.order.flatMap((k) => {
    const it = S.c.items[k];
    return it ? [{ clave: k, id: it.id, sel: it.sel, cantidad: it.q, precio: precioCon(it.id, it.sel), nota: it.note }] : [];
  });
}
/** ¿El pedido trae el platillo de la promo de hoy? */
function traePromo(): boolean {
  return S.c.order.some((k) => esPromo(S.c.items[k]?.id ?? ''));
}
function count(): number {
  return contarPlatillos(lineas());
}
function total(): number | null {
  return totalComanda(lineas());
}
function articulos(n: number, lang: Idioma = S.lang): string {
  return `${n} ${t(n === 1 ? 'item1' : 'itemN', undefined, lang)}`;
}
/**
 * Lo dice el lector de pantalla. Con una capa abierta (diálogo modal), lo de afuera queda fuera del árbol de
 * accesibilidad y no se oiría: se anuncia en la región de la capa de arriba.
 */
function announce(msg: string): void {
  const top = stack[stack.length - 1];
  const l = (top ? $opt('[data-live]', dialogo(top.id)) : null) ?? $('#live');
  l.textContent = '';
  setTimeout(() => { l.textContent = msg; }, 30);
}
/** El precio como lo debe leer el lector de pantalla: en inglés, «$95» se leería «95 dollars». */
function precioLeido(pesos: number): string {
  return S.lang === 'en' ? `${formatoPrecio(pesos).replace('$', '')} pesos` : formatoPrecio(pesos);
}
function esPromo(id: string): boolean {
  return promo?.platillo === id;
}

/* ================= persistencia ================= */
function load(): void {
  try {
    S.c = sanearComanda(JSON.parse(localStorage.getItem(KEY) ?? 'null'), new Map([...PLAT].map(([id, p]) => [id, p.mods])), G);
  } catch {
    S.c = { items: {}, order: [] };
  }
}
function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(S.c)); } catch { /* sin almacenamiento */ }
}
function savePrefs(): void {
  try { localStorage.setItem(PREFS, JSON.stringify({ lang: S.lang })); } catch { /* sin almacenamiento */ }
}
function leerMesa(param: string | null): void {
  let guardado: string | null = null;
  try { guardado = sessionStorage.getItem(CLAVE_MESA); } catch { /* sin almacenamiento */ }
  const r = resolverMesa(param, guardado, Date.now());
  try {
    if (r.guardar) sessionStorage.setItem(CLAVE_MESA, r.guardar);
    else if (r.borrar) sessionStorage.removeItem(CLAVE_MESA);
  } catch { /* sin almacenamiento */ }
  // si no se puede guardar, la mesa del parámetro dura lo que dure la página
  if (r.mesa || r.borrar || guardado !== null) S.mesa = r.mesa;
}

/* ================= fotos ================= */
/** Las fotos entran con un fundido cuando terminan de bajar; si una falla (sin señal), se queda el LQIP. */
function wireImages(r: ParentNode = document): void {
  $$<HTMLImageElement>('.ph img', r).forEach((img) => {
    if (img.dataset['w']) return;
    img.dataset['w'] = '1';
    const ok = () => img.classList.add('ok');
    if (img.complete && img.naturalWidth) ok();
    else {
      img.addEventListener('load', ok, { once: true });
      img.addEventListener('error', () => img.classList.add('ko'), { once: true });
    }
  });
}
/** La foto de la ficha va a 4:3, salvo las panorámicas (el taco), que se ven más completas: hasta 2:1. */
function fichaProporcion(f: FotoLista): number {
  return Math.min(2, Math.max(4 / 3, f.w / f.h));
}
/** `extra.clase`: clases de más para el recuadro; `extra.sinAlt`: decorativa (junto a un texto que ya dice lo mismo). */
function fotoHtml(f: FotoLista, sizes: string, proporcion?: number, extra: { clase?: string; sinAlt?: boolean } = {}): string {
  const css = [f.enfoque ? `--enfoque:${esc(f.enfoque)}` : '', proporcion ? `--ficha-ar:${proporcion.toFixed(3)}` : ''].filter(Boolean).join(';');
  const style = css ? ` style="${css}"` : '';
  return `<div class="ph ${esc(f.lq)}${extra.clase ? ` ${extra.clase}` : ''}"${style}${extra.sinAlt ? ' aria-hidden="true"' : ''}><picture>` +
    `<source type="image/avif" srcset="${esc(f.avif)}" sizes="${sizes}">` +
    `<source type="image/webp" srcset="${esc(f.webp)}" sizes="${sizes}">` +
    `<img src="${esc(f.src)}" width="${f.w}" height="${f.h}" alt="${extra.sinAlt ? '' : esc(f.alt[S.lang])}" decoding="async" draggable="false">` +
    '</picture></div>';
}

/* ================= idioma y horario ================= */
function renderAttrs(): void {
  root.lang = S.lang;
  document.title = t('metaTitle');
  $$<HTMLImageElement>('img[data-alt-en]').forEach((img) => {
    img.alt = img.getAttribute(`data-alt-${S.lang}`) ?? img.alt;
  });
  const q = $<HTMLInputElement>('#q');
  q.placeholder = q.getAttribute(`data-ph-${S.lang}`) ?? q.placeholder;
  $$('.lang [data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset['lang'] === S.lang ? 'true' : 'false'));
  $$('.copiar-ok').forEach((el) => { el.textContent = ''; });
}
function renderStatus(): void {
  const estado = estadoHorario(D.horario, horaEnZona(new Date(), D.zona));
  const txt = textoEstadoCorto(estado, S.lang);
  if (txt === null) return;
  $('#statusTxt').textContent = txt;
  $('#status').classList.toggle('abierto', estado.abierto);
}

/* ================= promo del día ================= */
function applyPromo(): void {
  root.setAttribute('data-dia', String(S.dia));
  $$('.list .dish').forEach((row) => {
    if (row.dataset['searchBase'] === undefined) row.dataset['searchBase'] = row.dataset['search'] ?? '';
    const id = row.dataset['id'] ?? '';
    const extra = promo && promo.platillo === id ? ` ${promo.etiqueta.es} ${promo.etiqueta.en} 2x1 promo` : '';
    row.dataset['search'] = (row.dataset['searchBase'] ?? '') + extra;
  });
}

/* ================= botones Agregar y barra ================= */
function updateCtl(id: string, rodar = false): void {
  const q = cantidad(id);
  $$(`.ctl[data-id="${id}"]`).forEach((c) => {
    const antes = c.classList.contains('on');
    c.classList.toggle('on', q > 0);
    const n = $opt('.ctl-n', c);
    if (!n) return;
    // el número de «− n +» rueda al tocar + o − (los de la lista; el pedido se vuelve a pintar entero); al
    // volverse «− n +», el botón da un pequeño pop
    if (rodar && c.closest('main')) {
      numero(n, String(q));
      if (!antes && q > 0) brotar(c);
    } else if (n.textContent !== String(q)) n.textContent = String(q);
  });
}
function updateAllCtl(): void {
  PLAT.forEach((_p, id) => updateCtl(id));
}
let barAntes = 0;
/** La barra «Mi pedido». `origen`: la foto del platillo recién agregado, de donde vuela la miniatura. */
function renderBar(origen: Element | null = null): void {
  const n = count();
  const tot = total();
  const bar = $<HTMLButtonElement>('#bar');
  const aparece = barAntes === 0 && n > 0;
  bar.classList.toggle('off', n === 0);
  // (la burbuja de WhatsApp sube con la barra y la carta deja más espacio abajo: global.css)
  root.classList.toggle('con-pedido', n > 0);
  // el número y el total cambian cuando la miniatura llega a la barra (el texto real, ya)
  const llegada = n > barAntes ? alAgregar(origen, $('#barN'), bar) : null;
  contador($('#barN'), n, barAntes, llegada);
  barAntes = n;
  cifra($('#barT'), tot === null ? '' : formatoPrecio(tot), llegada, aparece);
  $('#barSr').textContent = t('barAria', { n: articulos(n) + (tot === null ? '' : `, ${precioLeido(tot)}`) });
  if (n === 0 && document.activeElement === bar) $('#carta').focus({ preventScroll: true });
  renderBurbuja(llegada);
}

/**
 * Suma (o resta) a un renglón del platillo. `sel`: el de esas opciones (se crea si no está); sin `sel`, el último
 * renglón del platillo o, si no hay, uno con las opciones por defecto (el «− n +» de la lista).
 * `origen`: la foto desde donde vuela la miniatura a «Mi pedido» al agregar.
 * Devuelve lo que se anuncia al lector de pantalla (`anunciar` false: lo anuncia quien llama, más tarde).
 */
function sumar(id: string, delta: number, origen: Element | null = null, anunciar = true, sel?: readonly string[]): string {
  const k = sel ? clave(id, sel) : ultimoDe(id) ?? clave(id, selInicial(id));
  const it = S.c.items[k];
  const antes = it?.q ?? 0;
  const q = Math.max(0, Math.min(MAX_CANTIDAD, antes + delta));
  if (q === antes) return '';
  if (q > 0) {
    if (it) it.q = q;
    else { S.c.items[k] = { id, sel: sel ? [...sel] : selInicial(id), q, note: '' }; S.c.order.push(k); }
  } else {
    delete S.c.items[k];
    S.c.order = S.c.order.filter((x) => x !== k);
    if (S.editing === k) S.editing = null;
  }
  save();
  updateCtl(id, true);
  renderBar(q > antes ? origen : null);
  const tot = total();
  const n = cantidad(id);
  const msg = q > antes
    ? (tot === null ? t('added', { d: nombre(id), n }) : t('addedTotal', { d: nombre(id), n, t: precioLeido(tot) }))
    : (n ? t('removed', { d: nombre(id), n }) : t('removedAll', { d: nombre(id) }));
  if (anunciar) announce(msg);
  if (q > antes) precalentarUI();
  if (isOpen('pedido')) renderPedido();
  // (agregar desde la ficha la cierra: no se vuelve a pintar «Ya tienes n» mientras baja)
  if (isOpen('ficha') && S.ficha.id === id && dialogo('ficha').dataset['salida'] !== 'agregar') renderFichaEstado();
  return msg;
}

/**
 * «Guardar» en la ficha abierta con «Cambiar»: el renglón `k` queda con las opciones y la cantidad nuevas, en su
 * mismo lugar. Si queda igual a otro renglón, se juntan (en el lugar del otro, con la nota del otro o, si no
 * tiene, con la suya). Devuelve la clave con la que quedó.
 */
function cambiarRenglon(k: string, sel: readonly string[], q: number): string {
  const it = S.c.items[k];
  if (!it) return k;
  const nueva = clave(it.id, sel);
  const otro = nueva !== k ? S.c.items[nueva] : undefined;
  if (nueva === k) it.q = q;
  else if (otro) {
    otro.q = Math.min(MAX_CANTIDAD, otro.q + q);
    if (!otro.note) otro.note = it.note;
    delete S.c.items[k];
    S.c.order = S.c.order.filter((x) => x !== k);
  } else {
    S.c.items[nueva] = { id: it.id, sel: [...sel], q, note: it.note };
    delete S.c.items[k];
    S.c.order = S.c.order.map((x) => (x === k ? nueva : x));
  }
  if (S.editing === k) S.editing = null;
  save();
  updateCtl(it.id);
  renderBar();
  if (isOpen('pedido')) renderPedido();
  return nueva;
}

/** La foto de un platillo en la lista (o en la portada): de ahí vuela a la ficha y a «Mi pedido». */
function fotoDe(id: string, cerca?: Element | null): Element | null {
  return cerca?.closest('.dish, .hero')?.querySelector('.ph') ?? $opt(`#d-${id} .ph`);
}

/* ================= pedido ================= */
/** El número de WhatsApp: el de prueba (?wa=, solo en la demo) o el del negocio; null = el cliente elige el chat. */
function numeroActual(): string | null {
  return numeroWa(D.demo, S.waPrueba, D.whatsapp);
}

const CHEVRON = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * La foto de un platillo para el pedido: las mismas versiones AVIF/WebP y el mismo LQIP de la lista (ninguna imagen
 * nueva), con `sizes` de su recuadro. Sin foto, un cuadro de madera con la ostra del logo (o la inicial).
 */
function fotoPedido(id: string, sizes: string, clase: string): string {
  const p = plat(id);
  const f = p.foto ? D.fotos[p.foto] : undefined;
  if (!f) {
    const ostra = document.getElementById('i-ostra') ? '<svg aria-hidden="true"><use href="#i-ostra"/></svg>' : `<b>${esc([...nombre(id)][0] ?? '')}</b>`;
    return `<span class="${clase} sinfoto" aria-hidden="true">${clase.includes('mini') ? '' : ostra}</span>`;
  }
  return fotoHtml(f, sizesCubrir(sizes, f.w, f.h, 1), undefined, { clase, sinAlt: true });
}

/** El «− n +» de un renglón de «Mi pedido» (`nm`: el nombre con sus opciones, para el lector de pantalla). */
function ctlPedido(k: string, nm: string): string {
  return `<div class="ctl on" data-k="${esc(k)}"><div class="ctl-step" role="group" aria-label="${esc(nm)}">` +
    `<button type="button" data-act="dec" aria-label="${esc(`${t('decPre')} ${nm}`)}">−</button>` +
    `<span class="ctl-n">${S.c.items[k]?.q ?? 0}</span>` +
    `<button type="button" data-act="inc" aria-label="${esc(`${t('incPre')} ${nm}`)}">+</button></div></div>`;
}
/** Las etiquetas del renglón: la promo de hoy, los avisos en rojo (crudo, picante) y las de la comanda (por encargo). */
function etiquetasPedido(id: string, L: Idioma = S.lang): string[] {
  const out: string[] = [];
  if (esPromo(id) && promo) out.push(`<span class="tag tag--promo">${esc(promo.etiqueta[L])}</span>`);
  for (const k of plat(id).etiquetas) {
    const e = D.etiquetas[k];
    if (e?.comanda) out.push(`<span class="tag${e.alerta ? ' tag--alerta' : ''}">${esc(e.comanda[L])}</span>`);
    else if (e?.alerta && e.enLista) out.push(`<span class="tag tag--alerta">${esc(e.texto[L])}</span>`);
  }
  return out;
}
/** «Vaciar pedido» con su confirmación (paso 1 y «listo»), o los botones de abajo. */
function pieVaciar(izq = `<button type="button" class="txtbtn" data-close>${esc(t('seguirViendo'))}</button>`): string {
  const n = count();
  if (S.confirmClear) {
    return `<div class="confirm" role="group" aria-labelledby="clearQ"><p id="clearQ">${esc(t('clearQ', { n: articulos(n) }))}</p><div class="two">` +
      `<button class="btn btn--alerta" type="button" data-act="clear-yes">${esc(t('clearYes'))}</button>` +
      `<button class="btn btn--linea" type="button" data-act="clear-no">${esc(t('clearNo'))}</button></div></div>`;
  }
  return `<div class="sheet-sec p1-sec">${izq}` +
    `<button type="button" class="txtbtn txtbtn--quieto" data-act="clear">${esc(t('clearBtn'))}</button></div>`;
}

/** El encabezado de la hoja: ‹ (pasos 2 y «listo»), «Paso n de 2», el título y la ✕. */
function renderCabeza(): void {
  const dlg = dialogo('pedido');
  const vacio = count() === 0;
  dlg.dataset['paso'] = String(S.paso);
  dlg.classList.toggle('vacio', vacio);
  const atras = $<HTMLButtonElement>('#pedAtras');
  atras.hidden = S.paso === 1;
  atras.setAttribute('aria-label', t(S.paso === 'listo' ? 'cambiarAlgo' : 'pedAtras'));
  $('#pedCerrar').setAttribute('aria-label', t('close'));
  $('#pedPasosT').textContent = t(S.paso === 1 ? 'paso1de2' : 'paso2de2');
  $('#pedidoTitulo').textContent = t(S.paso === 1 ? 'tuPedido' : 'comoLoQuieres');
  dlg.setAttribute('aria-labelledby', S.paso === 'listo' ? 'listoTit' : 'pedidoTitulo');
}

let totalPedido = '';
/**
 * Pinta «Mi pedido». El paso 1 lo pinta aquí; el 2 y «listo», pedido-ui.ts (`completo`: la vista entera, por
 * ejemplo al cambiar de idioma; si no, solo lo que depende del pedido, sin tocar lo que el cliente escribe).
 */
function renderPedido(completo = false): void {
  if (!count()) S.paso = 1;
  if (S.paso !== 1 && ui) {
    renderCabeza();
    if (completo) ui.render(); else ui.actualizar();
    return;
  }
  S.paso = 1;
  renderCabeza();
  const body = $('#pedidoBody');
  const foot = $('#pedidoFoot');
  const dlg = $('#pedido');
  const n = count();
  const f = document.activeElement;
  const fAct = f instanceof HTMLElement && dlg.contains(f) ? f.getAttribute('data-act') : null;
  const focusId = fAct && f instanceof HTMLElement ? f.closest('[data-line]')?.getAttribute('data-line') ?? null : null;
  if (!n) {
    body.innerHTML = `<div class="empty"><p class="serif">${esc(t('empty1'))}</p><p>${esc(t('empty2'))}</p></div>`;
    foot.innerHTML = `<button type="button" class="btn" data-close>${esc(t('seeMenu'))}</button>`;
    S.confirmClear = false;
    totalPedido = '';
    if (fAct) $('#pedidoTitulo').focus();
    return;
  }
  const tot = total();
  let h = S.mesa ? `<p class="mesa mesa-qr"><span class="mesa-n">${esc(t('mesa', { m: S.mesa }))}</span><small>${esc(t('mesaNote'))}</small></p>` : '';
  h += '<ul class="lns">';
  for (const k of S.c.order) {
    const it = S.c.items[k];
    if (!it) continue;
    const id = it.id;
    const nm = nombre(id);
    const precio = precioCon(id, it.sel);
    const opc = opcionesTexto(it.sel);
    // (para el lector de pantalla, el nombre lleva sus opciones: «Coctel de camarón, Grande, Con pulpo»)
    const nmSr = [nm, ...opc].join(', ');
    const meta = (precio !== null ? [`<span>${esc(formatoPrecio(precio))} ${esc(t('each'))}</span>`] : []).concat(etiquetasPedido(id));
    const mods = modsDe(id);
    const sinElegir = faltan(it.sel, mods, G).map((g) => G[g]?.nombre[S.lang] ?? '');
    h += `<li class="ln" data-line="${esc(k)}">${fotoPedido(id, '(max-width: 359px) 68px, 88px', 'ln-foto')}<div class="ln-cuerpo">` +
      `<h3 class="ln-h serif"><span class="sr">${it.q} × </span>${esc(nm)}</h3>` +
      (mods.length
        ? `<div class="ln-opc"><p>${opc.map((x) => `<span>${esc(x)}</span>`).join('')}` +
          (sinElegir.length ? `<span class="ln-falta">${esc(t('opcFaltaLn', { g: sinElegir.join(', ') }))}</span>` : '') + '</p>' +
          `<button class="txtbtn" type="button" data-act="opc">${esc(t('opcCambiar'))}<span class="sr">: ${esc(nmSr)}</span></button></div>`
        : '') +
      (meta.length ? `<p class="ln-meta">${meta.join('')}</p>` : '') +
      `<div class="ln-pie"><span class="ln-sub">${precio !== null ? esc(formatoPrecio(precio * it.q)) : ''}</span>${ctlPedido(k, nmSr)}</div></div>`;
    if (S.editing === k) {
      h += `<div class="note-edit"><label for="noteIn">${esc(t('noteLabel'))}<span class="sr">: ${esc(nmSr)}</span></label><div class="row">` +
        `<input id="noteIn" maxlength="${MAX_NOTA}" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('notePh'))}" value="${esc(it.note)}">` +
        `<button class="btn" type="button" data-act="save-note">${esc(t('save'))}</button></div></div>`;
    } else if (it.note) {
      h += `<div class="ln-nota"><p><b>${esc(t('notaCorta'))}:</b> ${esc(it.note)}</p>` +
        `<button class="txtbtn" type="button" data-act="note">${esc(t('editNote'))}<span class="sr">: ${esc(t('noteLabel'))}, ${esc(nmSr)}</span></button></div>`;
    } else {
      h += `<div class="ln-nota"><button class="txtbtn" type="button" data-act="note">+ ${esc(t('addNote'))}<span class="sr">: ${esc(nmSr)}</span></button></div>`;
    }
    h += '</li>';
  }
  h += '</ul>';
  if (promo && traePromo()) {
    h += `<p class="promo-note"><span class="tag tag--promo">2×1</span><span>${esc(promo.pedido[S.lang])}</span></p>`;
  }
  // pantallas bajitas: «Seguir viendo» y «Vaciar» al final de la lista; el pie queda en el total y «Continuar»
  const bajita = matchMedia('(max-height: 700px)').matches;
  if (bajita && !S.confirmClear) h += pieVaciar().replace('sheet-sec p1-sec', 'fin-lista');
  body.innerHTML = h;
  wireImages(body);

  let pie = tot !== null
    ? `<div class="sum"><span>${esc(t('total'))}</span><strong>${esc(formatoPrecio(tot))}</strong></div>`
    : `<div class="sum"><span>${esc(articulos(n))}</span></div>`;
  pie += `<p class="fine">${esc(tot === null ? `${t('noTotal')} ${D.demo ? t('ejemplo') : t('fine')}` : `${articulos(n)} · ${D.demo ? t('ejemplo') : t('fine')}`)}</p>`;
  pie += `<button type="button" class="btn" data-act="continuar">${esc(t('continuar'))}${CHEVRON}</button>`;
  // (sin señal y sin el paso 2 en el teléfono: el pedido se le enseña al mesero desde aquí)
  if (S.sinPaso2) pie += `<p class="sin-paso2">${esc(t('sinPaso2'))}</p><button type="button" class="btn btn--linea" data-act="waiter">${esc(t('show'))}</button>`;
  if (!bajita || S.confirmClear) pie += pieVaciar();
  foot.innerHTML = pie;
  // el total rueda cuando cambia con el pedido abierto
  const suma = $opt('.sum strong', foot);
  if (suma && totalPedido && totalPedido !== suma.textContent) { suma.dataset['visto'] = totalPedido; cifra(suma, suma.textContent ?? ''); }
  totalPedido = suma?.textContent ?? '';

  // devolver el foco a donde estaba
  let target: HTMLElement | null = null;
  if (fAct === 'dec' || fAct === 'inc' || fAct === 'note' || fAct === 'save-note' || fAct === 'opc') {
    const li = focusId ? $opt(`[data-line="${focusId}"]`, body) : null;
    if (li) target = fAct === 'save-note' ? $opt('[data-act="note"]', li) : $opt(`[data-act="${fAct}"]`, li);
    if (!target && li) target = $opt('[data-act="inc"]', li);
    if (!target) target = $('#pedidoTitulo');
  } else if (fAct === 'clear') {
    target = $opt('[data-act="clear-no"]', dlg);
  } else if (fAct === 'clear-no') {
    target = $opt('[data-act="clear"]', dlg);
  }
  if (S.editing) {
    const inp = $opt<HTMLInputElement>('#noteIn');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); target = null; }
  }
  target?.focus();
}

/* ---------- el paso 2 (pedido-ui.ts): se baja aparte ---------- */
let ui: UI | null = null;
let cargando: Promise<UI> | null = null;
const ctx: Ctx = {
  D, t, esc,
  lang: () => S.lang,
  comanda: () => S.c,
  guardar: () => save(),
  lineas, total, count, articulos, nombre,
  opciones: (sel, L) => opcionesTexto(sel, L),
  promo: () => promo,
  mesaQr: () => S.mesa,
  numero: numeroActual,
  numeroPrueba: () => (D.demo ? S.waPrueba : null),
  foto: fotoPedido,
  wireImages,
  announce,
  paso: () => S.paso,
  irA: (p, historial) => irAPaso(p, historial),
  atras: () => pasoAtras(),
  pieVaciar: (izq) => pieVaciar(izq),
  porToque: () => porToque,
};
function cargarUI(): Promise<UI> {
  cargando ??= import('./pedido-ui.ts').then((m) => { ui = m.crear(ctx); return ui; }, (e: unknown) => { cargando = null; throw e; });
  return cargando;
}
/** Se baja en un momento libre (después del primer «Agregar»): al tocar «Continuar» ya está. */
function precalentarUI(): void {
  if (cargando) return;
  const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
  const ir = () => { void cargarUI().catch(() => undefined); };
  if (w.requestIdleCallback) w.requestIdleCallback(ir, { timeout: 3000 });
  else setTimeout(ir, 1200);
}
const ORDEN: Record<string, number> = { 1: 1, 2: 2, listo: 3 };
/** Cuántos pasos del historial tiene «Mi pedido» abierto en esa vista (el de la hoja y uno por vista de más). */
function pasosDe(p: Paso | undefined): number {
  return p === 'listo' ? 3 : p === 2 ? 2 : 1;
}
/**
 * La vista a la que se está yendo (la nueva se pinta hasta que la vieja termina de salir): un doble toque en
 * «Continuar» no vuelve a empezar la transición ni agrega otro paso al historial.
 */
let hacia: Paso | null = null;
/** Cambia de vista dentro de la hoja abierta; `historial`: agrega su paso (para que Atrás regrese). */
async function irAPaso(p: Paso, historial: boolean): Promise<void> {
  if (p !== 1 && !count()) p = 1;
  if (p === S.paso || p === hacia || !isOpen('pedido')) return;
  hacia = p;
  const u = p === 1 ? ui : await cargarUI().catch(() => null);
  if (!u || !isOpen('pedido')) {
    if (hacia === p) hacia = null;
    if (!u && isOpen('pedido')) sinPaso2();
    return;
  }
  if (S.sinPaso2) S.sinPaso2 = false;
  const dir = (ORDEN[p] ?? 1) > (ORDEN[S.paso] ?? 1) ? 1 : -1;
  const st = history.state as { capa?: string; paso?: Paso } | null;
  if (historial && !(st?.capa === 'pedido' && st.paso === p)) { try { history.pushState({ capa: 'pedido', paso: p }, ''); } catch { /* sin historial */ } }
  S.confirmClear = false;
  S.editing = null;
  u.transicion(dir, () => { S.paso = p; hacia = null; renderPedido(true); });
}
const RECARGA = 'conchal-recarga';
/**
 * El paso 2 no se pudo bajar. Con señal, casi seguro se publicó una versión nueva de la carta y este archivo ya no
 * existe: se recarga la página (una vez por minuto, nunca en bucle) y la hoja vuelve a abrir en el paso de enviar
 * (el pedido está guardado en el teléfono). Sin señal: se avisa y el paso 1 ofrece enseñar el pedido al mesero.
 */
function sinPaso2(): void {
  let antes = 0;
  try { antes = Number(sessionStorage.getItem(RECARGA)) || 0; } catch { /* sin almacenamiento */ }
  if (navigator.onLine !== false && Date.now() - antes > 60_000) {
    try {
      sessionStorage.setItem(RECARGA, String(Date.now()));
      location.reload();
      return;
    } catch { /* sin almacenamiento: no se recarga (podría repetirse) */ }
  }
  S.sinPaso2 = true;
  if (S.paso === 1) renderPedido();
  announce(t('sinPaso2'));
}
/** ‹, «Ver», «Cambiar algo»: un paso atrás, por el historial si la vista tiene su paso (así Atrás y ‹ coinciden). */
function pasoAtras(): void {
  const st = history.state as { capa?: string; paso?: Paso } | null;
  const antes: Paso = S.paso === 'listo' ? 2 : 1;
  if (st?.capa === 'pedido' && st.paso === S.paso) history.back();
  else void irAPaso(antes, false);
}
/** Quita del historial los pasos de las vistas 2 y «listo» (al vaciar el pedido): la hoja vuelve al paso 1. */
function bajarAPaso1(): void {
  const st = history.state as { capa?: string; paso?: Paso } | null;
  const k = st?.capa === 'pedido' ? pasosDe(st.paso) - 1 : 0;
  if (k > 0) { popsIgnorados++; history.go(-k); }
}

/** Abre «Mi pedido» desde la burbuja: en el paso de enviar (o en «listo», si ya se mandó y no cambió nada). */
async function abrirDesdeBurbuja(opener: HTMLElement): Promise<void> {
  if (isOpen('pedido')) return;
  let u = ui;
  if (!u) {
    // casi siempre ya se bajó; si tarda, la hoja abre en el paso 1 y pasa al 2 en cuanto llega
    u = await Promise.race([cargarUI().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 250))]);
  }
  if (isOpen('pedido') || !count()) return;
  S.paso = u ? u.pasoBurbuja() : 1;
  S.confirmClear = false;
  renderPedido(true);
  openLayer('pedido', opener, S.paso === 'listo' ? '#listoTit' : '#pedidoTitulo');
  try {
    if (S.paso !== 1) history.pushState({ capa: 'pedido', paso: 2 }, '');
    if (S.paso === 'listo') history.pushState({ capa: 'pedido', paso: 'listo' }, '');
  } catch { /* sin historial */ }
  if (u) u.enfocarInicio();
  else void cargarUI().then(() => { if (isOpen('pedido') && S.paso === 1) void irAPaso(2, true); }, () => undefined);
}

/* ================= vista para el mesero ================= */
/*
 * Pantalla completa que el cliente le enseña al mesero: lo del mesero siempre en español y en grande (lo que toca el
 * cliente, «Girar» y «Volver», en su idioma). Va en el JS inicial porque tiene que servir sin señal.
 * - Palomear: el mesero toca cada renglón al anotarlo. Se recuerda mientras la página vive, por platillo, cantidad y
 *   nota: si cambia la cantidad o la nota, ese renglón vuelve solo a «sin anotar».
 * - Girar: el cliente voltea la pantalla 180° para que el mesero la lea de frente (la hoja gira como una tarjeta
 *   sobre la mesa: se encoge a medio giro para caber acostada). Solo transform; un toque a medio giro lo regresa
 *   desde donde va. Al cerrar, vuelve derecha.
 * - Pantalla encendida (wake lock) mientras está abierta, si el teléfono lo permite; si no, nada (sin avisos).
 */
type DatosMesero = ReturnType<UI['mesero']>;
const anotados = new Set<string>();
let girada = false;
let pantalla: WakeLockSentinel | null = null;
let giro: Animation | null = null;
let entradaMesero: Animation[] = [];
const ICO = (d: string, w = 2) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO_OK = (w = 3) => ICO('<path d="m5 12.5 4.5 4.5L19 7.5"/>', w);
const ICO_GIRAR = ICO('<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18.6 3v4.3h-4.3M5.4 21v-4.3h4.3"/>');
const ICO_MANO = ICO('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.8-2.4l-3-4a1.6 1.6 0 0 1 2.4-2L9 15"/>');
const esM = (k: ClaveTexto, v?: Record<string, string | number>) => t(k, v, 'es');
/** La clave de un renglón palomeado: el renglón (platillo y opciones), la cantidad y la nota. */
function claveAnotado(k: string): string {
  const it = S.c.items[k];
  return `${k}|${it?.q ?? 0}|${it?.note ?? ''}`;
}

function renderMesero(): void {
  const n = count();
  const tot = total();
  const datos: DatosMesero | null = ui?.mesero() ?? null;
  const tipo = datos?.tipo ?? null;
  // comer aquí: la mesa y el nombre del paso 2; si no, la del QR
  const mesa = tipo === 'aqui' ? datos?.mesa ?? null : S.mesa;
  const quien = datos?.nombre ?? '';
  // (sin el paso 2 bajado, el folio que ya tenga la comanda guardada: sanearComanda ya lo revisó)
  const folio = datos ? datos.folio : S.c.folio ?? null;
  const enviado = datos?.enviado ?? 'no';
  const aqui = esM('tipoAqui');
  const tipoTxt = tipo === 'aqui' ? aqui : tipo === 'llevar' ? esM('tipoLlevar') : tipo === 'domicilio' ? esM('tipoDom') : S.mesa ? aqui : '';
  const titulo = quien || (mesa ? aqui : esM('waiterTitle'));
  // abajo del nombre: el tipo (si no es ya el título) y el folio (o «Sin mesa»; si el cuadro ya dice el folio, nada)
  const meta = [tipoTxt !== titulo ? tipoTxt : '', mesa && folio ? `${esM('waiterFolio')} ${folio}` : !mesa && tipoTxt === aqui ? esM('waiterSinMesa') : '']
    // (el «·» va dentro del span que le sigue: si ese baja de renglón, el punto baja con él y no se queda colgado)
    .filter(Boolean).map((x, i) => `<span>${i ? '· ' : ''}${esc(x)}</span>`).join(' ');
  const cuadro = mesa ? `<span class="kicker">${esc(esM('waiterMesa'))}</span><b>${esc(mesa)}</b>`
    : folio ? `<span class="kicker">${esc(esM('waiterFolio'))}</span><b class="mz-fol">${esc(folio)}</b>`
    : document.getElementById('i-ostra') ? '<svg focusable="false"><use href="#i-ostra"/></svg>' : '';

  // el título para el lector de pantalla: «Mesa 7. Nombre: Ana» (lo visible es solo «Ana»; la mesa va en el cuadro)
  const mesaSr = mesa ? `${esM('waiterMesa')} ${mesa}. ` : '';
  const h2 = quien ? `<span class="sr">${esc(`${mesaSr}Nombre: ${quien}`)}</span><span aria-hidden="true">${esc(quien)}</span>`
    : `${mesaSr ? `<span class="sr">${esc(mesaSr)}</span>` : ''}${esc(titulo)}`;
  let h = `<header class="mz-cab"><div class="mz-fila"><div class="mz-mesa${mesa?.length === 3 ? ' mz-mesa--3' : ''}" aria-hidden="true">${cuadro}</div>` +
    `<div class="mz-txt" lang="es"><p class="kicker">${esc(esM('waiterK'))}</p>` +
    `<h2 class="serif" id="meseroTitulo" lang="es" tabindex="-1">${h2}</h2>` +
    (meta ? `<p class="mz-meta">${meta}</p>` : '') + '</div>' +
    `<button type="button" class="mz-girar" data-act="waiter-flip" aria-pressed="${girada}" aria-label="${esc(t('waiterFlipAria'))}">${ICO_GIRAR}` +
    `<span class="mz-girar-t" aria-hidden="true">${esc(t(girada ? 'waiterUnflip' : 'waiterFlip'))}</span></button></div>` +
    '<div class="mz-avance" lang="es"><span class="mz-avance-t"></span><span class="mz-barra"><i></i></span></div>' +
    (t('waiterNote') ? `<p class="mz-en">${esc(t('waiterNote'))}</p>` : '') + '</header>';

  h += '<div class="mz-cuerpo"><div class="mz-hoja" lang="es">';
  if (enviado !== 'no') {
    const igual = enviado === 'igual';
    h += `<div class="mz-aviso${igual ? '' : ' mz-aviso--cambio'}"><span class="mz-disco" aria-hidden="true">${igual ? ICO_OK(2.8) : '!'}</span>` +
      `<p><b>${esc(esM(igual ? 'waiterEnviadoT' : 'waiterCambioT'))}</b> ${esc(esM(igual ? 'waiterEnviado' : 'waiterCambio', { f: folio ?? '' }))}</p></div>`;
  }
  h += `<p class="mz-pista">${ICO_MANO}<span class="mz-pista-t"><span>${esc(esM('waiterPista'))}</span><span>${esc(esM('waiterPista2'))}</span></span></p><ol class="mz-lista">`;
  const vivas = new Set<string>();
  for (const r of S.c.order) {
    const it = S.c.items[r];
    if (!it) continue;
    const id = it.id;
    const p = plat(id);
    const k = claveAnotado(r);
    vivas.add(k);
    const m = etiquetasPedido(id, 'es');
    const precio = precioCon(id, it.sel);
    if (precio !== null) m.push(`<span>${esc(formatoPrecio(precio))} c/u</span>`);
    // las opciones, en español y bien a la vista (lo de quitar, «Sin cebolla», en negritas: es lo que más se olvida)
    const opc = it.sel.map((x) => {
      const g = G[x.slice(0, x.indexOf(':'))];
      const nm = opcionesTexto([x], 'es')[0] ?? '';
      return g?.tipo === 'quitar' ? `<b>${esc(nm)}</b>` : `<span>${esc(nm)}</span>`;
    });
    // (la foto es un <span>: un <div> no va dentro de un botón)
    const foto = fotoPedido(id, '(max-width: 359px) 44px, 52px', 'mz-foto').replace(/^<div/, '<span').replace(/<\/div>$/, '</span>');
    h += `<li><button type="button" class="mz-ren" data-i="${esc(r)}" aria-pressed="${anotados.has(k)}">` +
      `<span class="mz-q${it.q > 1 ? ' mas' : ''}" aria-hidden="true">${it.q}<small>×</small></span>${foto}` +
      `<span class="mz-c"><span class="mz-n serif"><span class="sr">${it.q} × </span>${esc(p.nombre.es)}</span>` +
      (opc.length ? `<span class="mz-opc">${opc.join('')}</span>` : '') +
      (m.length ? `<span class="mz-m">${m.join('')}</span>` : '') +
      (it.note ? `<span class="mz-nota"><span class="kicker">${esc(esM('waiterNota'))}</span> ${esc(it.note)}</span>` : '') +
      `</span><span class="mz-ok" aria-hidden="true"><i>${ICO_OK()}</i></span></button></li>`;
  }
  for (const k of anotados) if (!vivas.has(k)) anotados.delete(k);
  h += '</ol>';
  if (promo && traePromo()) {
    h += `<p class="mz-promo"><span class="tag tag--promo">2×1</span><span><strong>${esc(esM('waiterPromo'))}</strong> ${esc(promo.mesero)} ${esc(esM('waiterPromoFin'))}</span></p>`;
  }
  // ¿nadie viene? en el paso 2 (y si no se mandó ya tal cual), la otra salida: mandarlo por WhatsApp
  if (ui && !S.sinPaso2 && isOpen('pedido') && S.paso === 2 && enviado !== 'igual') {
    h += `<div class="mz-wa" lang="${S.lang}"><p>${esc(t('waiterOtraP'))}</p><button type="button" class="btn btn--linea" data-act="waiter-wa">` +
      `<svg aria-hidden="true" focusable="false"><use href="#i-wa"/></svg>${esc(t('waiterOtra'))}</button></div>`;
  }
  h += '</div></div><footer class="mz-pie"><div class="mz-suma" lang="es">';
  h += tot !== null
    ? `<span class="kicker">${esc(esM('total'))}</span><strong>${esc(formatoPrecio(tot))}</strong><small>${esc(articulos(n, 'es'))}</small>`
    : `<strong class="mz-cuenta">${esc(esM('waiterCount', { n: articulos(n, 'es') }))}</strong>`;
  if (D.demo) h += `<small>${esc(esM('waiterDemo'))}</small>`;
  h += `</div><button type="button" class="btn" data-close>${esc(t('back'))}</button></footer>`;
  const el = $('#meseroIn');
  el.innerHTML = h;
  el.classList.toggle('girada', girada);
  wireImages(el);
  pintarAvance();
}
/** «Anotados 2 de 3», la barra y la pista (sin volver a pintar los renglones: sus transiciones siguen). */
function pintarAvance(): { a: number; n: number } {
  const el = $('#meseroIn');
  const rens = $$('.mz-ren', el);
  const n = rens.length;
  const a = rens.filter((r) => r.getAttribute('aria-pressed') === 'true').length;
  const txt = $opt('.mz-avance-t', el);
  if (txt) txt.innerHTML = n && a === n ? `${ICO_OK()}${esc(esM('waiterTodo'))}` : esc(esM('waiterAnotados', { a, n }));
  const barra = $opt('.mz-barra i', el);
  if (barra) barra.style.transform = `scaleX(${n ? a / n : 0})`;
  const pista = $$('.mz-pista-t > span', el);
  // (aria-hidden="true" explícito: un aria-hidden vacío no oculta nada y el lector leería las dos frases)
  pista.forEach((s, i) => { if ((i === 1) !== a > 0) s.setAttribute('aria-hidden', 'true'); else s.removeAttribute('aria-hidden'); });
  $opt('.mz-pista', el)?.classList.toggle('ya', a > 0);
  return { a, n };
}
function palomear(ren: HTMLElement): void {
  const k = claveAnotado(ren.dataset['i'] ?? '');
  const on = !anotados.has(k);
  if (on) anotados.add(k);
  else anotados.delete(k);
  ren.setAttribute('aria-pressed', String(on));
  const { a, n } = pintarAvance();
  navigator.vibrate?.(8);
  const live = $opt('[data-live]', dialogo('mesero'));
  if (live) {
    live.lang = 'es';
    live.textContent = a === n ? esM('waiterLiveTodo') : esM('waiterLive', { a, n });
  }
}
function pintarGiro(): void {
  const b = $opt('#meseroIn .mz-girar');
  if (!b) return;
  b.setAttribute('aria-pressed', String(girada));
  const txt = $opt('.mz-girar-t', b);
  if (txt) txt.textContent = t(girada ? 'waiterUnflip' : 'waiterFlip');
}
/** Gira 180° (o endereza). A medio giro, otro toque lo regresa desde donde va; al terminar queda la clase .girada. */
function girar(): void {
  const el = $('#meseroIn');
  if (giro?.playState === 'running') { giro.reverse(); girada = !girada; pintarGiro(); return; }
  const r0 = girada ? 180 : 0;
  girada = !girada;
  pintarGiro();
  if (reducido() || ligero || typeof el.animate !== 'function') { el.classList.toggle('girada', girada); return; }
  const a = el.animate(cuadrosGiro(el.offsetWidth, el.offsetHeight, r0), { duration: 520, easing: 'cubic-bezier(.45,0,.25,1)' });
  giro = a;
  a.onfinish = () => { el.classList.toggle('girada', girada); a.cancel(); if (giro === a) giro = null; };
}
/** Vuelve derecha (al cerrar). */
function enderezar(): void {
  giro?.cancel();
  giro = null;
  girada = false;
  $('#meseroIn').classList.remove('girada');
}
/** Que la pantalla no se apague mientras el mesero lee (si el teléfono lo permite; si no, nada). */
async function pedirPantalla(): Promise<void> {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (pantalla && !pantalla.released)) return;
  try { pantalla = await navigator.wakeLock.request('screen'); } catch { pantalla = null; }
  // (se cerró mientras contestaba)
  if (pantalla && !isOpen('mesero')) soltarPantalla();
}
function soltarPantalla(): void {
  void pantalla?.release().catch(() => undefined);
  pantalla = null;
}
function abrirMesero(opener: HTMLElement): void {
  renderMesero();
  openLayer('mesero', opener, '#meseroTitulo');
  void pedirPantalla();
  // entrada: el papel sale de abajo del troquel y el cuadro de la mesa aparece con un saltito (solo transform y opacity)
  entradaMesero.forEach((x) => x.cancel());
  entradaMesero = [];
  const hoja = $opt('#meseroIn .mz-hoja');
  const caja = $opt('#meseroIn .mz-mesa');
  if (!hoja || !caja || reducido() || ligero || typeof hoja.animate !== 'function') return;
  entradaMesero = [
    hoja.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }],
      { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }),
    caja.animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 320, delay: 60, easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'backwards' }),
  ];
}
/** «Mejor mandarlo por WhatsApp»: cierra la vista (como «Volver») y deja el foco en «Enviar por WhatsApp»; no envía. */
function meseroAWhatsApp(): void {
  const arriba = stack[stack.length - 1];
  const wa = $opt('#waEnviar');
  if (arriba?.id === 'mesero' && wa) arriba.opener = wa;
  requestClose();
}

/* ================= burbuja de WhatsApp ================= */
let burbujaAntes = 0;
/**
 * El contador, el enlace y lo que dice la burbuja; se esconde con una capa abierta o el teclado del buscador.
 * `llegada`: la miniatura que vuela a la barra; el contador cambia cuando llega, a la par del de la barra.
 */
function renderBurbuja(llegada: Promise<void> | null = null): void {
  const b = $opt<HTMLAnchorElement>('#waBurbuja');
  if (!b) return;
  const n = count();
  const nEl = $('#waN');
  const txt = n > 99 ? '99+' : String(n);
  const sube = n > burbujaAntes;
  if (llegada && burbujaAntes === 0 && n) {
    // el primero: el contador aparece cuando la miniatura llega
    nEl.hidden = true;
    nEl.textContent = txt;
    nEl.dataset['visto'] = txt;
    void llegada.then(() => { if (count() && !nEl.hidden) return; nEl.hidden = !count(); if (count()) saltito(nEl); });
  } else {
    nEl.hidden = n === 0;
    if (n && nEl.textContent !== txt) {
      cifra(nEl, txt, llegada);
      if (sube) { if (llegada) void llegada.then(() => saltito(nEl)); else saltito(nEl); }
    }
  }
  burbujaAntes = n;
  b.dataset['n'] = String(n);
  b.href = saludoBurbuja(numeroActual());
  b.setAttribute('aria-label', n ? t('burbujaPedido', { n: articulos(n) }) : t('burbujaVacia'));
  if (n) b.setAttribute('aria-haspopup', 'dialog'); else b.removeAttribute('aria-haspopup');
  esconderBurbuja();
}
let tecladoBuscador = false;
function esconderBurbuja(): void {
  const b = $opt<HTMLAnchorElement>('#waBurbuja');
  if (!b) return;
  const fuera = stack.length > 0 || tecladoBuscador;
  b.classList.toggle('fuera', fuera);
  const oculta = fuera || b.classList.contains('espera');
  if (oculta) { b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; } else { b.removeAttribute('aria-hidden'); b.removeAttribute('tabindex'); }
}
/** Entra después de la intro (o poco después de cargar si no hay intro), con un «hola» del glifo una vez por sesión. */
function presentarBurbuja(): void {
  const b = $opt<HTMLAnchorElement>('#waBurbuja');
  if (!b || !b.classList.contains('espera')) return;
  const cara = $('.wa-cara', b);
  // (sin transición de CSS: la entrada la hace la animación, que si no quedaría tapada por la transición)
  cara.style.transition = 'none';
  b.classList.remove('espera');
  void getComputedStyle(cara).opacity;
  cara.style.transition = '';
  let hola = false;
  try { hola = !sessionStorage.getItem('conchal-hola'); sessionStorage.setItem('conchal-hola', '1'); } catch { /* sin almacenamiento */ }
  if (!b.classList.contains('fuera')) entrarBurbuja(cara, $opt('.wa-g', b), hola);
  esconderBurbuja();
}

/* ================= ficha del platillo ================= */
/**
 * La foto grande de la ficha de cada platillo. Se arma (y empieza a bajar y decodificarse) desde que el dedo toca
 * la foto o el nombre, antes del clic: cuando la ficha abre, muchas veces ya está lista y vuela nítida. Se guarda
 * el mismo elemento para cuando se vuelva a abrir.
 */
const fotosFicha = new Map<string, HTMLElement>();
function fotoFicha(id: string): HTMLElement | null {
  const p = PLAT.get(id);
  const f = p?.foto ? D.fotos[p.foto] : undefined;
  if (!f) return null;
  let nodo = fotosFicha.get(id);
  if (!nodo) {
    const ar = fichaProporcion(f);
    const caja = document.createElement('div');
    caja.innerHTML = fotoHtml(f, sizesCubrir('(min-width: 431px) 430px, 100vw', f.w, f.h, ar), ar);
    const ph = caja.firstElementChild;
    if (!(ph instanceof HTMLElement)) return null;
    nodo = ph;
    fotosFicha.set(id, nodo);
    const img = $opt<HTMLImageElement>('picture img', nodo);
    img?.decode().then(() => { img.dataset['decod'] = '1'; }, () => undefined);
  }
  const img = $opt<HTMLImageElement>('picture img', nodo);
  if (img) img.alt = f.alt[S.lang];
  return nodo;
}

function renderFicha(): void {
  const id = S.ficha.id;
  if (!id) return;
  const p = plat(id);
  const L = S.lang;
  const otro: Idioma = L === 'es' ? 'en' : 'es';
  const f = p.foto ? D.fotos[p.foto] : undefined;
  const titulo = `<h2 class="ficha-h serif" id="fichaTitulo" tabindex="-1"><span class="ficha-h-in">${esc(p.nombre[L])}</span></h2>`;
  const seccion = D.secciones.find((s) => s.id === p.seccion);
  const media = $('#fichaMedia');
  const foto = f ? fotoFicha(id) : null;
  if (foto) {
    // (la misma foto ya puesta no se mueve: sigue su carga y su fundido sin empezar de nuevo)
    if (media.firstElementChild !== foto) {
      const grab = document.createElement('div');
      grab.className = 'grab';
      grab.setAttribute('aria-hidden', 'true');
      media.replaceChildren(foto, grab);
    }
  } else {
    media.innerHTML = `<div class="ficha-sin">${titulo}</div>`;
  }
  // una foto de ejemplo (no es del restaurante) lo dice, discreta, en el renglón de la sección
  const ilustrativa = f?.ejemplo ? `<span class="ficha-ilus">${esc(t('fotoEjemplo'))}</span>` : '';
  let h = seccion || ilustrativa
    ? `<p class="ficha-k"><span class="kicker">${seccion ? esc(seccion.nombre[L]) : ''}</span>${ilustrativa}</p>`
    : '';
  if (f) h += titulo;
  if (p.nombre[otro] !== p.nombre[L]) {
    h += L === 'en'
      ? `<p class="ficha-otro" lang="es">${esc(p.nombre.es)} <span class="sr" lang="en">${esc(t('inSpanish'))}</span></p>`
      : `<p class="ficha-otro" lang="en">${esc(p.nombre.en)}</p>`;
  }
  if (p.precio !== null) h += `<p class="ficha-precio price" id="fichaPrecio">${esc(formatoPrecio(p.precio))}</p>`;
  // (junto al precio, a la vista sin deslizar: «Ya tienes 2 en tu pedido» en la píldora azul claro)
  h += '<p class="ficha-ya" id="fichaYa" aria-live="polite"></p>';
  const tags: string[] = [];
  if (esPromo(id) && promo) tags.push(`<li class="tag tag--promo">${esc(promo.etiqueta[L])}</li>`);
  for (const k of p.etiquetas) {
    const e = D.etiquetas[k];
    if (e?.enLista) tags.push(`<li class="tag${e.alerta ? ' tag--alerta' : ''}">${esc(e.texto[L])}</li>`);
  }
  if (tags.length) h += `<ul class="tags">${tags.join('')}</ul>`;
  h += `<p class="ficha-desc">${esc(p.descripcion[L])}</p>`;
  h += opcionesFicha(id);
  const avisos: string[] = [];
  if (esPromo(id) && promo) avisos.push(`<li class="promo-a"><b>${esc(promo.aviso.titulo[L])}</b>${esc(promo.aviso.texto[L])}</li>`);
  for (const k of p.etiquetas) {
    const e = D.etiquetas[k];
    if (e) avisos.push(`<li class="${e.alerta ? 'alerta' : ''}"><b>${esc(e.aviso.titulo[L])}</b>${esc(e.aviso.texto[L])}</li>`);
  }
  if (avisos.length) h += `<ul class="avisos">${avisos.join('')}</ul>`;
  $('#fichaBody').innerHTML = h;
  $('#fichaFoot').innerHTML =
    `<div class="paso" role="group" aria-label="${esc(t('fichaQty'))}">` +
    `<button type="button" data-act="f-dec" aria-label="${esc(`${t('decPre')} ${p.nombre[L]}`)}">−</button>` +
    `<output id="fichaN">1</output>` +
    `<button type="button" data-act="f-inc" aria-label="${esc(`${t('incPre')} ${p.nombre[L]}`)}">+</button></div>` +
    `<button type="button" class="btn" data-act="f-add" id="fichaAdd"></button>`;
  wireImages($('#fichaMedia'));
  renderFichaEstado();
}
/**
 * Los modificadores en la ficha: un grupo por <fieldset>, con radios («uno») o casillas («varios», «quitar») de
 * verdad dentro de cada chip (el teclado y el lector de pantalla los usan como siempre). Lo elegido sale de
 * S.ficha.sel; si un «varios» llegó a su tope, las demás casillas se apagan (renderOpciones).
 */
function opcionesFicha(id: string): string {
  const mods = modsDe(id);
  if (!mods.length) return '';
  const L = S.lang;
  const conPrecio = plat(id).precio !== null;
  let h = `<div class="mods" id="fichaOps">`;
  for (const g of mods) {
    const grupo = G[g];
    if (!grupo) continue;
    const uno = grupo.tipo === 'uno';
    const pista = uno ? t(grupo.def ? 'opcElige' : 'opcObligatorio')
      : grupo.max && grupo.max < grupo.opciones.length ? t('opcHasta', { n: grupo.max }) : t('opcOpcional');
    h += `<fieldset class="md-g" data-g="${esc(g)}"${uno && !grupo.def ? ' data-obligatorio' : ''}>` +
      `<legend><span class="md-t">${esc(grupo.nombre[L])}</span><span class="md-h">${esc(pista)}</span></legend>` +
      `<p class="md-err" id="mdErr-${esc(g)}" aria-live="polite"></p><div class="md-ls">`;
    for (const o of grupo.opciones) {
      const v = `${g}:${o.id}`;
      const delta = conPrecio ? deltaTexto(o.precio, formatoPrecio) : '';
      h += `<label class="md"><input type="${uno ? 'radio' : 'checkbox'}" name="md-${esc(g)}" value="${esc(v)}"${S.ficha.sel.includes(v) ? ' checked' : ''}>` +
        `<span class="md-n">${esc(o.nombre[L])}</span>${delta ? `<span class="md-p">${esc(delta)}</span>` : ''}</label>`;
    }
    h += '</div></fieldset>';
  }
  // (como «Foto ilustrativa»: mientras no sean las del restaurante, se dice)
  if (D.opcionesEjemplo) h += `<p class="md-ej">${esc(t('opcEjemplo'))}</p>`;
  return h + '</div>';
}
/** Lo que cambia en los grupos sin volver a pintarlos: casillas apagadas por el tope y el aviso de «Elige una». */
function renderOpciones(): void {
  const id = S.ficha.id;
  const ops = $opt('#fichaOps');
  if (!id || !ops) return;
  const pendientes = S.ficha.falta ? faltan(S.ficha.sel, modsDe(id), G) : [];
  for (const fs of $$<HTMLFieldSetElement>('.md-g', ops)) {
    const g = fs.dataset['g'] ?? '';
    const grupo = G[g];
    if (!grupo) continue;
    const elegidas = S.ficha.sel.filter((x) => x.startsWith(`${g}:`)).length;
    const lleno = grupo.tipo === 'varios' && !!grupo.max && elegidas >= grupo.max;
    for (const inp of $$<HTMLInputElement>('input', fs)) {
      inp.checked = S.ficha.sel.includes(inp.value);
      inp.disabled = lleno && !inp.checked;
    }
    const falta = pendientes.includes(g);
    fs.toggleAttribute('data-falta', falta);
    const err = $(`#mdErr-${g}`, fs);
    const msg = falta ? t('opcFalta', { g: grupo.nombre[S.lang] }) : '';
    if (err.textContent !== msg) err.textContent = msg;
  }
}
/** La palomita blanca del disco ostra de «Ya tienes n en tu pedido». */
const PALOMITA = '<svg viewBox="0 0 24 24" focusable="false"><path d="m6 12.5 4 4 8-9"/></svg>';
/** Lo que cambia sin volver a pintar la ficha: la cantidad elegida, el botón «Agregar · $» y cuántos ya lleva. */
function renderFichaEstado(): void {
  const id = S.ficha.id;
  if (!id) return;
  const editando = S.ficha.editar ? S.c.items[S.ficha.editar] : undefined;
  const ya = cantidad(id);
  // (cambiando un renglón, su cantidad es la del renglón; agregando, lo que cabe en el renglón de esas opciones)
  const max = editando ? MAX_CANTIDAD : Math.max(1, MAX_CANTIDAD - (S.c.items[clave(id, S.ficha.sel)]?.q ?? 0));
  S.ficha.n = Math.min(Math.max(1, S.ficha.n), max);
  $('#fichaN').textContent = String(S.ficha.n);
  $<HTMLButtonElement>('[data-act="f-dec"]', $('#fichaFoot')).disabled = S.ficha.n <= 1;
  $<HTMLButtonElement>('[data-act="f-inc"]', $('#fichaFoot')).disabled = S.ficha.n >= max;
  const precio = precioCon(id, S.ficha.sel);
  const accion = t(editando ? 'fichaGuardar' : 'fichaAdd');
  $('#fichaAdd').textContent = precio !== null ? `${accion} · ${formatoPrecio(precio * S.ficha.n)}` : accion;
  const yaEl = $('#fichaYa');
  const yaTexto = ya && !editando ? t('fichaHave', { n: ya }) : '';
  if (yaEl.textContent !== yaTexto) yaEl.innerHTML = yaTexto ? `<span class="ficha-ya-ok" aria-hidden="true">${PALOMITA}</span>${esc(yaTexto)}` : '';
  dialogo('ficha').toggleAttribute('data-en-pedido', ya > 0 && !editando);
  renderOpciones();
}
/** La ficha que ya quedó pintada (cerrada) desde que el dedo tocó su foto o su nombre. */
let fichaPreparada: string | null = null;
/**
 * Pinta la ficha antes del clic (al poner el dedo): así el toque solo la abre. Nunca con la ficha a la vista (si se
 * está cerrando, se pinta al abrir).
 */
function prepararFicha(id: string): void {
  fotoFicha(id);
  if (!PLAT.has(id) || dialogo('ficha').open || isOpen('ficha') || fichaPreparada === id) return;
  S.ficha = { id, n: 1, sel: selInicial(id), editar: null, falta: false };
  renderFicha();
  fichaPreparada = id;
}
function abrirFicha(id: string, opener: HTMLElement): void {
  if (fichaPreparada === id && S.ficha.id === id && !S.ficha.editar && !dialogo('ficha').open) {
    S.ficha.n = 1;
    S.ficha.sel = selInicial(id);
    S.ficha.falta = false;
    renderFichaEstado();
  } else {
    S.ficha = { id, n: 1, sel: selInicial(id), editar: null, falta: false };
    renderFicha();
  }
  fichaPreparada = null;
  openLayer('ficha', opener, '#fichaTitulo', fotoDe(id, opener) ?? opener.closest('.dish'));
}
/**
 * «Cambiar» en un renglón de «Mi pedido»: la ficha abre encima con sus opciones y su cantidad, y el botón dice
 * «Guardar». Sube como hoja (sin vuelo de foto: la foto de la lista está tapada por «Mi pedido»).
 */
function abrirFichaCambiar(k: string, opener: HTMLElement): void {
  const it = S.c.items[k];
  if (!it) return;
  S.ficha = { id: it.id, n: it.q, sel: [...it.sel], editar: k, falta: false };
  fichaPreparada = null;
  renderFicha();
  openLayer('ficha', opener, '#fichaTitulo');
}
/** Se tocó una opción: lo elegido sale de las casillas marcadas (normalizado: orden de la carta y topes). */
function elegirOpcion(): void {
  const id = S.ficha.id;
  if (!id) return;
  const marcadas = $$<HTMLInputElement>('#fichaOps input:checked').map((i) => i.value);
  S.ficha.sel = normalizar(marcadas, modsDe(id), G, false);
  renderFichaEstado();
}

/* ================= capas ================= */
/** Pasos del historial que se quitan a mano (al cerrar una capa o el buscador con «Cerrar»): su popstate no hace nada. */
let popsIgnorados = 0;
type Capa = 'pedido' | 'ficha' | 'mesero';
const stack: { id: Capa; opener: Element | null }[] = [];
/** Lo que se anuncia cuando la capa de arriba termine de cerrarse (agregar desde la ficha la cierra). */
let anuncioPendiente = '';
function isOpen(id: Capa): boolean {
  return stack.some((l) => l.id === id);
}
function dialogo(id: Capa): HTMLDialogElement {
  return $<HTMLDialogElement>(`#${id}`);
}
/** ¿Lo último fue un toque (o el ratón) y no el teclado? Entonces el título que recibe el foco no lleva anillo. */
let porToque = false;
function openLayer(id: Capa, opener: Element | null, focusSel: string, origen: Element | null = null): void {
  stack.push({ id, opener: opener ?? document.activeElement });
  root.classList.add('locked');
  const dlg = dialogo(id);
  dlg.classList.toggle('por-toque', porToque);
  $opt('[data-live]', dlg)?.replaceChildren();
  abrirCapa(dlg, origen);
  $opt(focusSel, dlg)?.focus({ preventScroll: true });
  $('#bar').setAttribute('aria-expanded', isOpen('pedido') ? 'true' : 'false');
  esconderBurbuja();
  // así el botón o gesto de Atrás (Android) cierra la capa en vez de salir de la carta
  try { history.pushState({ capa: id }, ''); } catch { /* sin historial: se cierra solo con los botones */ }
}
/** Cierra la capa de arriba pasando por el historial, para que Atrás y «Cerrar» hagan lo mismo. */
function requestClose(): void {
  // la capa empieza a cerrarse en este mismo cuadro; luego se quita su paso del historial (ese popstate no hace nada)
  const st = history.state as { capa?: string; paso?: Paso } | null;
  const conPaso = stack.length > 0 && st?.capa === stack[stack.length - 1]?.id;
  closeTop();
  // «Mi pedido» en el paso 2 o en «listo» tiene un paso del historial por vista: se quitan todos de una vez
  if (conPaso) { popsIgnorados++; history.go(-(st?.capa === 'pedido' ? pasosDe(st.paso) : 1)); }
}
/** `instantaneo`: sin animación (el gesto de Atrás del sistema ya animó la salida). */
function closeTop(instantaneo = false): void {
  const L = stack.pop();
  if (!L) return;
  const fichaId = S.ficha.id;
  const fichaCambiar = !!S.ficha.editar;
  if (L.id === 'pedido') { S.confirmClear = false; S.editing = null; S.notaAntes = ''; hacia = null; ui?.alCerrar(); }
  if (L.id === 'ficha') S.ficha = { id: null, n: 1, sel: [], editar: null, falta: false };
  if (L.id === 'mesero') { soltarPantalla(); entradaMesero.forEach((x) => x.cancel()); entradaMesero = []; }
  if (!stack.length) root.classList.remove('locked');
  esconderBurbuja();
  $('#bar').setAttribute('aria-expanded', isOpen('pedido') ? 'true' : 'false');
  const dlg = dialogo(L.id);
  const origen = L.id === 'ficha' && fichaId && !fichaCambiar ? fotoDe(fichaId, L.opener) ?? (L.opener instanceof Element ? L.opener.closest('.dish') : null) : null;
  const agrego = L.id === 'ficha' && dlg.dataset['salida'] === 'agregar';
  cerrarCapa(dlg, () => {
    // (la vista del mesero vuelve derecha ya cerrada: girarla de regreso durante el fundido se vería)
    if (L.id === 'mesero' && !isOpen('mesero')) enderezar();
    // el foco regresa cuando la capa ya cerró (mientras está abierta, lo de abajo está inerte)
    const o = L.opener;
    const bar = $('#bar');
    // (la barra es fija: offsetParent no sirve para saber si se ve; getClientRects sí)
    if (o instanceof HTMLElement && o.isConnected && o.getClientRects().length > 0 && !(o === bar && bar.classList.contains('off'))) {
      o.focus({ preventScroll: true });
    } else if (stack.length) {
      const top = stack[stack.length - 1];
      if (top) $opt<HTMLElement>('h2', dialogo(top.id))?.focus();
    } else {
      $('#carta').focus({ preventScroll: true });
    }
    // agregar desde la ficha: que se vea el botón ya en azul («− n +»), sin que lo tape la barra que acaba de salir
    if (agrego && fichaId) {
      const ctl = (L.opener instanceof Element ? L.opener.closest('.dish, .hero')?.querySelector<HTMLElement>('.ctl') : null) ?? $opt(`#d-${fichaId} .ctl`);
      ctl?.scrollIntoView({ block: 'nearest', behavior: reducido() ? 'auto' : 'smooth' });
    }
    // (ya fuera de la capa: el lector de pantalla oye la región de la carta)
    if (anuncioPendiente) { const m = anuncioPendiente; anuncioPendiente = ''; announce(m); }
  }, origen, instantaneo);
}

/* ================= categorías, ola y scroll ================= */
let activa: string | null = null;
let bloqueo = false;
function chips(): HTMLElement[] {
  return $$('.chip');
}
function ponerOla(instantaneo: boolean): void {
  const chip = activa ? $opt(`.chip[data-sec="${activa}"]`) : null;
  chips().forEach((c) => c.setAttribute('aria-current', c === chip ? 'true' : 'false'));
  const ola = $('#wave');
  if (!chip) { ola.classList.remove('on'); return; }
  moverOla(ola, chip, instantaneo || S.buscando);
  // que el botón activo quede a la vista dentro de la barra
  const cats = $('#cats');
  const izq = chip.offsetLeft - 16;
  const der = chip.offsetLeft + chip.offsetWidth + 16 - cats.clientWidth;
  const behavior: ScrollBehavior = instantaneo || reducido() ? 'auto' : 'smooth';
  if (cats.scrollLeft > izq) cats.scrollTo({ left: izq, behavior });
  else if (cats.scrollLeft < der) cats.scrollTo({ left: der, behavior });
}
function setActiva(id: string | null): void {
  if (id === activa) return;
  activa = id;
  ponerOla(false);
}
function navAbajo(): number {
  return $('#catnav').getBoundingClientRect().bottom;
}
function spy(): void {
  if (bloqueo) return;
  const secs = $$('.sec').filter((s) => !s.hidden);
  if (!secs.length) { setActiva(null); return; }
  const lim = navAbajo();
  let cur = secs[0];
  for (const s of secs) if (s.getBoundingClientRect().top - lim <= 40) cur = s;
  const doc = document.documentElement;
  if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
    const ultima = secs[secs.length - 1];
    if (ultima && ultima.getBoundingClientRect().top < window.innerHeight * 0.6) cur = ultima;
  }
  setActiva(cur?.dataset['sec'] ?? null);
}
/** Lleva a un elemento dejándolo justo debajo de la barra de categorías. */
function irA(el: Element, gap = 16): void {
  const y = el.getBoundingClientRect().top + window.scrollY - $('#catnav').offsetHeight - gap;
  bloqueo = true;
  let listo = false;
  const soltar = () => {
    if (listo) return;
    listo = true;
    bloqueo = false;
    window.removeEventListener('scrollend', soltar);
    spy();
  };
  window.addEventListener('scrollend', soltar, { once: true });
  setTimeout(soltar, 900);
  window.scrollTo({ top: Math.max(0, y), behavior: reducido() ? 'auto' : 'smooth' });
}
/** Conserva lo que se estaba leyendo al cambiar de idioma (los textos cambian de largo). */
function keepPosition(fn: () => void): void {
  const lim = navAbajo();
  let ancla: HTMLElement | null = null;
  let off = 0;
  for (const c of $$('.sec-head, .dish')) {
    if (c.offsetParent === null) continue;
    const r = c.getBoundingClientRect();
    if (r.bottom > lim + 4) { ancla = c; off = r.top; break; }
  }
  const arriba = window.scrollY < 4;
  fn();
  if (arriba) { window.scrollTo(0, 0); return; }
  if (ancla) window.scrollBy(0, ancla.getBoundingClientRect().top - off);
}
function measure(): void {
  root.style.setProperty('--nav-h', `${$('#catnav').offsetHeight}px`);
}

/* ================= búsqueda ================= */
const centinela = document.createElement('div');
function abrirBusqueda(): void {
  S.buscando = true;
  $('#app').classList.add('buscando');
  $('#buscador').hidden = false;
  $('#buscarBtn').setAttribute('aria-expanded', 'true');
  measure();
  // la barra queda arriba y los resultados justo debajo, aunque se abra el teclado
  window.scrollTo({ top: centinela.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  $('#q').focus({ preventScroll: true });
  applySearch();
  // así Atrás (Android) cierra el buscador en vez de salir de la carta; al volver, la posición la pone el script
  // (si el navegador la restaurara, se pelearía con el scroll de «Ver toda la carta»)
  try {
    history.scrollRestoration = 'manual';
    history.pushState({ busqueda: 1 }, '');
  } catch { /* sin historial: se cierra con «Cerrar» */ }
}
function cerrarBusqueda(enfocar: boolean): void {
  S.q = '';
  $<HTMLInputElement>('#q').value = '';
  S.buscando = false;
  if (tecladoBuscador) { tecladoBuscador = false; esconderBurbuja(); }
  $('#app').classList.remove('buscando');
  $('#buscador').hidden = true;
  $('#buscarBtn').setAttribute('aria-expanded', 'false');
  applySearch();
  measure();
  window.scrollTo({ top: centinela.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  if (enfocar) $('#buscarBtn').focus({ preventScroll: true });
  ponerOla(true);
  // se quita su paso del historial (si se cerró con Atrás, ya no está)
  if ((history.state as { busqueda?: number } | null)?.busqueda) { popsIgnorados++; history.back(); }
}
function applySearch(): void {
  const raw = S.q.trim();
  if (!raw) {
    $$('.list .dish, .sec, .more, .cards').forEach((el) => { el.hidden = false; });
    $('#noRes').hidden = true;
    $('#qStatus').textContent = '';
    spy();
    return;
  }
  let n = 0;
  $$('.sec').forEach((s) => {
    let alguno = false;
    $$('.dish', s).forEach((r) => {
      const ok = coincide(r.dataset['search'] ?? '', raw);
      r.hidden = !ok;
      if (ok) { alguno = true; n++; }
    });
    $$('.more, .cards', s).forEach((m) => { m.hidden = !$$('.dish', m).some((r) => !r.hidden); });
    s.hidden = !alguno;
  });
  $('#noRes').hidden = n > 0;
  // el aviso va pegado al buscador: con el teclado abierto es lo único que se ve de la carta
  $('#qStatus').textContent = n ? t('results', { n: articulos(n), q: raw }) : t('noResT', { q: raw });
  // los resultados empiezan justo debajo del buscador (el navegador movería la página al esconder platillos)
  if (S.buscando) window.scrollTo({ top: centinela.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  spy();
}

/* ================= copiar ================= */
function copiar(btn: HTMLElement): void {
  const target = document.getElementById(btn.dataset['copiar'] ?? '');
  const st = btn.parentElement?.querySelector('.copiar-ok');
  if (!target || !st) return;
  const texto = (target.textContent ?? '').trim();
  const ok = () => { st.textContent = t('copied'); };
  // sin API de portapapeles (navegadores dentro de Instagram o Facebook, páginas sin HTTPS):
  // se selecciona el texto y se intenta el copiado clásico; si tampoco, la persona lo copia a mano
  const respaldo = () => {
    try {
      const r = document.createRange();
      r.selectNodeContents(target);
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
      const legado = document as unknown as { execCommand?: (comando: string) => boolean };
      if (legado.execCommand?.('copy')) { ok(); return; }
    } catch { /* nada más que hacer */ }
    st.textContent = t('copyFail');
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(ok, respaldo);
  else respaldo();
}

/* ================= notas ================= */
function saveNote(): void {
  const inp = $opt<HTMLInputElement>('#noteIn');
  const id = S.editing;
  const it = id ? S.c.items[id] : undefined;
  if (inp && it) { it.note = cortar(inp.value.trim(), MAX_NOTA); save(); }
  S.editing = null;
  renderPedido();
  if (id) $opt(`[data-line="${id}"] [data-act="note"]`)?.focus();
}

/* ================= eventos ================= */
/**
 * Safari en iPhone/iPad anima el gesto de Atrás desde la orilla también en los pasos de pushState, pero
 * `hasUAVisualTransition` (el aviso de que ya lo animó) llegó hasta Safari 18. En iOS 16.4–17 se da por hecho:
 * si no, la hoja reaparecería y se animaría otra vez encima de la animación del sistema. (El costo: ahí la flecha
 * de Atrás también cierra sin animación.)
 */
const sinAvisoUA = typeof PopStateEvent !== 'undefined' && !('hasUAVisualTransition' in PopStateEvent.prototype) &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
function yaAnimoElSistema(e: PopStateEvent & { hasUAVisualTransition?: boolean }): boolean {
  return e.hasUAVisualTransition === true || sinAvisoUA;
}

function setup(): void {
  const main = $('main');
  // en cuanto el dedo toca una foto o un nombre, se pinta su ficha y su foto grande empieza a bajar y decodificarse.
  // Con el dedo, solo si es un toque y no el principio de un scroll: espera 80 ms (o a que se suelte) y se olvida si
  // el dedo se movió o el navegador tomó el gesto para hacer scroll (así recorrer la carta no baja fotos grandes)
  let preparo: { id: string; x: number; y: number; puntero: number; t: number } | null = null;
  const olvidar = () => { if (preparo) { clearTimeout(preparo.t); preparo = null; } };
  const ahoraSi = () => { if (preparo) { const id = preparo.id; olvidar(); prepararFicha(id); } };
  main.addEventListener('pointerdown', (e) => {
    olvidar();
    const abre = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-open]') : null;
    if (!abre) return;
    const id = abre.dataset['open'] ?? '';
    if (e.pointerType !== 'touch') { prepararFicha(id); return; }
    preparo = { id, x: e.clientX, y: e.clientY, puntero: e.pointerId, t: window.setTimeout(ahoraSi, 80) };
  }, { passive: true });
  main.addEventListener('pointermove', (e) => {
    if (preparo && e.pointerId === preparo.puntero && Math.hypot(e.clientX - preparo.x, e.clientY - preparo.y) > 10) olvidar();
  }, { passive: true });
  main.addEventListener('pointerup', (e) => { if (preparo && e.pointerId === preparo.puntero) ahoraSi(); }, { passive: true });
  main.addEventListener('pointercancel', olvidar, { passive: true });
  window.addEventListener('scroll', olvidar, { passive: true });
  // Safari en iPhone solo aplica :active (la respuesta al tocar un botón) si hay quien escuche touchstart
  document.addEventListener('touchstart', () => undefined, { passive: true });
  document.addEventListener('pointerdown', () => { porToque = true; }, { capture: true, passive: true });
  document.addEventListener('keydown', () => { porToque = false; }, { capture: true, passive: true });
  // respaldo de la modalidad: mientras una hoja está abierta (la página se vuelve inerte un cuadro después de que
  // arranca), si el foco se escapa a la carta, regresa al título de la hoja
  document.addEventListener('focusin', (e) => {
    const top = stack[stack.length - 1];
    if (!top || top.id === 'mesero') return;
    const dlg = dialogo(top.id);
    if (!dlg.open || dlg.classList.contains('saliendo') || !(e.target instanceof Node) || dlg.contains(e.target)) return;
    $opt<HTMLElement>('h2', dlg)?.focus({ preventScroll: true });
  });
  main.addEventListener('click', (e) => {
    const tgt = e.target instanceof Element ? e.target : null;
    if (!tgt) return;
    // la foto o el nombre abren la ficha
    const abre = tgt.closest<HTMLElement>('[data-open]');
    if (abre) {
      const id = abre.dataset['open'] ?? '';
      const opener = abre.tagName === 'BUTTON' ? abre : $opt<HTMLElement>(`[data-open="${id}"].abrir`, abre.closest('.dish, .hero') ?? document) ?? abre;
      abrirFicha(id, opener);
      return;
    }
    const chip = tgt.closest<HTMLAnchorElement>('.chip');
    if (chip) {
      e.preventDefault();
      const sec = $opt(`#sec-${chip.dataset['sec'] ?? ''}`);
      if (!sec || sec.hidden) return;
      activa = chip.dataset['sec'] ?? null;
      ponerOla(false);
      irA($('.sec-head', sec), 18);
      $('.sec-h', sec).focus({ preventScroll: true });
      return;
    }
    const promoBtn = tgt.closest<HTMLElement>('[data-goto]');
    if (promoBtn) {
      const id = promoBtn.dataset['goto'] ?? '';
      const d = $opt(`#d-${id}`);
      if (!d) return;
      irA(d);
      $opt(`#n-${id} .abrir`)?.focus({ preventScroll: true });
      setTimeout(() => latir(d, 'pulse'), reducido() ? 0 : 500);
      return;
    }
    const b = tgt.closest<HTMLElement>('[data-act]');
    const ctl = b?.closest<HTMLElement>('.ctl');
    if (b && ctl) {
      const id = ctl.dataset['id'] ?? '';
      const act = b.dataset['act'];
      if (act === 'add' && hayQueElegir(modsDe(id), G)) {
        // hay que elegir algo (la salsa de las alitas): «Agregar» abre la ficha
        abrirFicha(id, b);
      } else if (act === 'add' || act === 'inc') {
        sumar(id, 1, fotoDe(id, ctl));
        // «Agregar» se esconde al volverse «− n +»: el foco pasa al «+»
        if (act === 'add') $opt('[data-act="inc"]', ctl)?.focus();
      } else if (act === 'dec') {
        sumar(id, -1);
        if (!cantidad(id)) $opt('[data-act="add"]', ctl)?.focus();
      }
      return;
    }
    if (tgt.closest('#seeAll')) {
      // a la primera sección y no al buscador: en el teléfono abriría el teclado encima de la carta
      cerrarBusqueda(false);
      const sec = $('.sec');
      irA($('.sec-head', sec), 18);
      $('.sec-h', sec).focus({ preventScroll: true });
    }
  });

  $$('.lang [data-lang]').forEach((b) => b.addEventListener('click', () => {
    const l = b.dataset['lang'] === 'en' ? 'en' : 'es';
    if (l === S.lang) return;
    keepPosition(() => {
      S.lang = l;
      savePrefs();
      renderLang();
    });
  }));

  $('#buscarBtn').addEventListener('click', abrirBusqueda);
  $('#qClose').addEventListener('click', () => cerrarBusqueda(true));
  const qIn = $<HTMLInputElement>('#q');
  qIn.addEventListener('input', () => { S.q = qIn.value; applySearch(); });
  qIn.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (qIn.value) { S.q = ''; qIn.value = ''; applySearch(); } else cerrarBusqueda(true); }
    if (e.key === 'Enter') qIn.blur();
  });
  $$('[data-copiar]').forEach((b) => b.addEventListener('click', () => copiar(b)));

  $('#bar').addEventListener('click', () => { S.paso = 1; renderPedido(true); openLayer('pedido', $('#bar'), '#pedidoTitulo'); });
  // la burbuja: con el pedido vacío es el enlace al chat (con su saludo); con platillos abre el paso de enviar
  $opt('#waBurbuja')?.addEventListener('click', (e) => {
    if (!count()) return;
    e.preventDefault();
    void abrirDesdeBurbuja(e.currentTarget as HTMLElement);
  });
  $('#pedAtras').addEventListener('click', pasoAtras);

  (['pedido', 'ficha', 'mesero'] as const).forEach((id) => {
    const dlg = dialogo(id);
    // Escape (o el gesto de cerrar del sistema): pasa por el historial como «Cerrar»
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
    dlg.addEventListener('click', (e) => {
      const tgt = e.target instanceof Element ? e.target : null;
      if (tgt?.closest('[data-close]')) { requestClose(); return; }
      // toque en el velo café (no mientras la hoja apenas sube: el segundo toque de un doble toque cae aquí)
      if (tgt?.classList.contains('velo')) { if (!recienAbierta(dlg)) requestClose(); return; }
      // o en el fondo, fuera de la hoja (al arrastrar, el clic también llega al <dialog>)
      if (tgt === dlg && id !== 'mesero' && !recienAbierta(dlg)) {
        const r = dlg.getBoundingClientRect();
        if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) requestClose();
      }
    });
    if (id !== 'mesero') deslizarParaCerrar(dlg, requestClose);
  });
  // la vista del mesero: palomear un renglón, girar y «Mejor mandarlo por WhatsApp»
  dialogo('mesero').addEventListener('click', (e) => {
    const tgt = e.target instanceof Element ? e.target : null;
    const ren = tgt?.closest<HTMLElement>('.mz-ren');
    if (ren) { palomear(ren); return; }
    const act = tgt?.closest<HTMLElement>('[data-act]')?.dataset['act'];
    if (act === 'waiter-flip') girar();
    else if (act === 'waiter-wa') meseroAWhatsApp();
  });
  // la pantalla encendida se suelta sola al cambiar de app: al volver, se pide otra vez
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isOpen('mesero')) void pedirPantalla(); });
  // Escape cierra la capa de arriba (las hojas no son modales: el navegador no manda «cancel»). La nota del pedido
  // y el buscador usan su propio Escape (preventDefault)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return;
    e.preventDefault();
    requestClose();
  });
  window.addEventListener('popstate', (e) => {
    const st = history.state as { capa?: string; busqueda?: number } | null;
    if (!st?.capa && !st?.busqueda) { try { history.scrollRestoration = 'auto'; } catch { /* sin historial */ } }
    if (popsIgnorados) { popsIgnorados--; return; }
    // dentro de «Mi pedido», Atrás regresa una vista (de «listo» al paso 2 y del 2 al 1) sin cerrar la hoja
    const arriba = stack[stack.length - 1];
    if (arriba?.id === 'pedido' && st?.capa === 'pedido') {
      const p = (st as { paso?: Paso }).paso ?? 1;
      if (p !== S.paso) void irAPaso(p, false);
      return;
    }
    // con el gesto de deslizar desde la orilla (iOS, Android) el navegador ya animó la salida: se cierra al instante
    if (stack.length) closeTop(yaAnimoElSistema(e));
    else if (S.buscando) cerrarBusqueda(false);
  });

  const pedido = dialogo('pedido');
  pedido.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    if (!b) return;
    const act = b.dataset['act'];
    const k = b.closest('[data-line]')?.getAttribute('data-line') ?? '';
    const it = S.c.items[k];
    if (act === 'inc' && it) sumar(it.id, 1, null, true, it.sel);
    else if (act === 'dec' && it) sumar(it.id, -1, null, true, it.sel);
    else if (act === 'opc' && it) abrirFichaCambiar(k, b);
    else if (act === 'note') { S.editing = k; S.notaAntes = it?.note ?? ''; renderPedido(); }
    else if (act === 'save-note') saveNote();
    else if (act === 'waiter') abrirMesero(b);
    else if (act === 'continuar') void irAPaso(2, true);
    else if (act === 'ver' || act === 'cambiar') pasoAtras();
    else if (act === 'clear') { S.confirmClear = true; renderPedido(); }
    else if (act === 'clear-no') { S.confirmClear = false; renderPedido(); }
    else if (act === 'clear-yes') {
      const ids = [...new Set(S.c.order.map((k) => S.c.items[k]?.id ?? ''))];
      S.c = { items: {}, order: [] };
      S.confirmClear = false;
      S.editing = null;
      anotados.clear();
      save();
      ids.forEach((x) => updateCtl(x));
      // desde el paso 2 o «listo»: la hoja vuelve al paso 1 (vacía) y se quitan sus pasos del historial
      if (S.paso !== 1) bajarAPaso1();
      S.paso = 1;
      ui?.vaciado();
      renderBar();
      renderPedido(true);
      $('#pedidoTitulo').focus();
      announce(t('cleared'));
    }
  });
  // la nota se guarda mientras se escribe: si el cliente toca «+», «Enseñar al mesero» o «Cerrar» sin «Guardar»,
  // no se pierde y el mesero la ve
  pedido.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.id !== 'noteIn' || !S.editing) return;
    const it = S.c.items[S.editing];
    if (it) { it.note = cortar(el.value, MAX_NOTA); save(); }
  });
  pedido.addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLElement) || e.target.id !== 'noteIn') return;
    if (e.key === 'Enter') { e.preventDefault(); saveNote(); }
    if (e.key === 'Escape') {
      // Escape deshace: regresa la nota como estaba antes de editarla (y no cierra la hoja)
      e.preventDefault();
      e.stopPropagation();
      const id = S.editing;
      const it = id ? S.c.items[id] : undefined;
      if (it) { it.note = S.notaAntes; save(); }
      S.editing = null;
      renderPedido();
      if (id) $opt(`[data-line="${id}"] [data-act="note"]`)?.focus();
    }
  });

  $('#fichaFoot').addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    const id = S.ficha.id;
    if (!b || !id) return;
    const act = b.dataset['act'];
    if (act === 'f-dec') { S.ficha.n--; renderFichaEstado(); }
    else if (act === 'f-inc') { S.ficha.n++; renderFichaEstado(); }
    else if (act === 'f-add') {
      // falta un obligatorio: se marca el grupo, se lleva ahí y se dice (no se agrega)
      const pendientes = faltan(S.ficha.sel, modsDe(id), G);
      if (pendientes.length) {
        S.ficha.falta = true;
        renderOpciones();
        const fs = $opt(`#fichaOps .md-g[data-g="${pendientes[0]}"]`);
        fs?.scrollIntoView({ block: 'center', behavior: reducido() ? 'auto' : 'smooth' });
        $opt<HTMLInputElement>('input', fs ?? undefined)?.focus({ preventScroll: true });
        announce(t('opcFalta', { g: G[pendientes[0] ?? '']?.nombre[S.lang] ?? '' }));
        if (fs) latir(fs, 'pulse');
        return;
      }
      if (S.ficha.editar) {
        // «Guardar»: el renglón cambia en su lugar y la ficha baja; el foco vuelve a su «Cambiar»
        const nueva = cambiarRenglon(S.ficha.editar, S.ficha.sel, S.ficha.n);
        const arriba = stack[stack.length - 1];
        const boton = $opt(`#pedidoBody [data-line="${nueva}"] [data-act="opc"]`);
        if (arriba?.id === 'ficha' && boton) arriba.opener = boton;
        anuncioPendiente = t('opcActualizado', { d: nombre(id) });
        requestClose();
        return;
      }
      // agregar desde la ficha la cierra: la hoja baja, la miniatura vuela a «Mi pedido» y ves el botón ya en azul;
      // el aviso para el lector de pantalla sale cuando la ficha ya cerró (dentro de ella se perdería)
      dialogo('ficha').dataset['salida'] = 'agregar';
      anuncioPendiente = sumar(id, S.ficha.n, $opt('#fichaMedia .ph'), false, S.ficha.sel);
      requestClose();
    }
  });

  $('#fichaBody').addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.closest('#fichaOps')) elegirOpcion();
  });

  let raf = 0;
  window.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; spy(); });
  }, { passive: true });
  window.addEventListener('resize', () => { measure(); ponerOla(true); });
  // la pantalla cambia de alto con la hoja abierta (girar el teléfono, otra ventana): el paso 1 decide en dónde van
  // «Seguir viendo» y «Vaciar» según el alto, así que se vuelve a pintar
  matchMedia('(max-height: 700px)').addEventListener?.('change', () => { if (isOpen('pedido') && S.paso === 1) renderPedido(); });
  // con el buscador abierto y el teclado arriba, la burbuja se esconde (taparía los resultados)
  const vv = window.visualViewport;
  vv?.addEventListener('resize', () => {
    const tapa = S.buscando && vv.height < innerHeight - 150;
    if (tapa !== tecladoBuscador) { tecladoBuscador = tapa; esconderBurbuja(); }
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    load();
    updateAllCtl();
    renderBar();
    if (isOpen('pedido')) renderPedido(S.paso === 1);
    if (isOpen('ficha')) renderFichaEstado();
    if (isOpen('mesero')) renderMesero();
  });
  // cada minuto: abierto/cerrado, cambio de día (promo) y caducidad de la mesa
  setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  // sombra bajo la barra de categorías cuando se queda fija arriba
  const catnav = $('#catnav');
  catnav.before(centinela);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (!en) return;
      const lejos = !en.isIntersecting && en.boundingClientRect.top < 0;
      catnav.classList.toggle('stuck', lejos);
      // (el rebote de Safari al jalar más allá de la orilla: madera junto a la banda, blanco en la lista; global.css)
      root.classList.toggle('lejos', lejos);
    }).observe(centinela);
  }
}

function tick(): void {
  renderStatus();
  const mesaAntes = S.mesa;
  leerMesa(null);
  const dia = diaDePromo(new Date(), D.zona, diaForzado);
  const cambioDia = dia !== S.dia;
  if (cambioDia) {
    S.dia = dia;
    promo = promoDelDia(D.promos, dia);
    applyPromo();
    if (S.q) applySearch();
  }
  if (cambioDia || mesaAntes !== S.mesa) {
    fichaPreparada = null;
    if (isOpen('pedido')) renderPedido(true);
    if (isOpen('ficha')) renderFicha();
    if (isOpen('mesero')) renderMesero();
  }
}

function renderLang(): void {
  fichaPreparada = null;
  renderAttrs();
  renderStatus();
  renderBar();
  applySearch();
  if (isOpen('pedido')) renderPedido(true);
  if (isOpen('ficha')) renderFicha();
  if (isOpen('mesero')) renderMesero();
  measure();
  ponerOla(true);
}

/* ================= arranque ================= */
// la intro (Intro.astro) viene en el HTML; si el <head> decidió no mostrarla, se quita
if (!root.classList.contains('intro')) document.getElementById('intro')?.remove();
load();
leerMesa(params.get('mesa'));
{
  // ?wa=<10 dígitos>: un número de prueba para esta pestaña, solo en la demo (fuera de ella se ignora)
  let guardado: string | null = null;
  try { guardado = sessionStorage.getItem(CLAVE_WA_PRUEBA); } catch { /* sin almacenamiento */ }
  const r = resolverNumeroPrueba(params.get('wa'), D.demo, guardado);
  S.waPrueba = r.prueba;
  if (r.guardar) { try { sessionStorage.setItem(CLAVE_WA_PRUEBA, r.guardar); } catch { /* dura lo que la página */ } }
}
{
  // Se quitan ?mesa= y ?wa= de la dirección: si el teléfono recarga la pestaña horas después, no revive una mesa
  // vieja (la mesa queda guardada 3 horas en el teléfono), y el número de prueba no se comparte por error al copiar
  // el enlace. Tampoco se vuelve a una capa o al buscador que estaban abiertos.
  const u = new URL(location.href);
  const habiaMesa = u.searchParams.has('mesa') || u.searchParams.has('wa');
  u.searchParams.delete('mesa');
  u.searchParams.delete('wa');
  const st = history.state as { capa?: string; busqueda?: number } | null;
  if (habiaMesa || st?.capa || st?.busqueda) {
    try { history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* sin historial */ }
  }
}
applyPromo();
setup();
wireImages();
renderAttrs();
renderStatus();
updateAllCtl();
barAntes = count();
renderBar();
measure();
spy();
ponerOla(true);
document.fonts?.ready.then(() => { measure(); ponerOla(true); });
// la burbuja de WhatsApp entra cuando se va la intro (o poco después de abrir la carta, si no hubo intro)
if (document.getElementById('intro')) {
  document.addEventListener('conchal-intro-fin', presentarBurbuja, { once: true });
  setTimeout(presentarBurbuja, 6000);
} else if (document.readyState === 'complete') setTimeout(presentarBurbuja, 600);
else window.addEventListener('load', () => setTimeout(presentarBurbuja, 600), { once: true });
if (count()) precalentarUI();
// se recargó porque el paso 2 no se pudo bajar (sinPaso2): la hoja abre otra vez en el paso de enviar
try {
  if (Date.now() - (Number(sessionStorage.getItem(RECARGA)) || 0) < 15_000 && count()) {
    setTimeout(() => { if (!stack.length) void abrirDesdeBurbuja($('#bar')); }, 300);
  }
} catch { /* sin almacenamiento */ }
// el primer formateador de precios carga los datos del idioma y las cuentas de las capas se compilan la primera vez
// (lento en un teléfono lento): que no le toque al primer toque, sino a un momento libre después de abrir la carta
{
  const listo = () => { formatoPrecio(1); formatoPrecio(1.5); calentar(); };
  const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(listo, { timeout: 2000 });
  else setTimeout(listo, 600);
}
