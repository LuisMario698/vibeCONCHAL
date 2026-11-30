/**
 * Comportamiento de la carta: agregar platillos (− n +), la barra y la hoja «Mi pedido», la ficha de cada
 * platillo, la vista para el mesero, notas para la cocina, WhatsApp (solo si negocio.json tiene número),
 * buscador, categorías con la ola, idioma y horario de hoy.
 * Lo de app instalable (service worker, «Instalar la carta», aviso de copia guardada) está en pwa.ts; las
 * animaciones (ficha que crece desde la foto, miniatura que vuela, números que ruedan), en movimiento.ts.
 * La carta ya viene impresa en el HTML en los dos idiomas; aquí solo se pinta lo que depende del cliente
 * (su pedido, la hora en Hermosillo, la mesa del QR) y las capas.
 */
import type { DatosCliente } from '../data/index.ts';
import type { ClaveTexto } from '../data/esquema.ts';
import type { FotoLista } from '../data/fotos.ts';
import { sizesCubrir } from './logica/cubrir.ts';
import { horaEnZona, estadoHorario, textoEstadoCorto, type Idioma } from './logica/tiempo.ts';
import { diaDePromo, promoDelDia } from './logica/promo.ts';
import { totalComanda, contarPlatillos, formatoPrecio, sanearComanda, MAX_CANTIDAD, MAX_NOTA, type Comanda } from './logica/comanda.ts';
import { mensajeWhatsApp, urlWhatsApp } from './logica/whatsapp.ts';
import { resolverMesa, CLAVE_MESA } from './logica/mesa.ts';
import { coincide } from './logica/busqueda.ts';
import { abrirCapa, cerrarCapa, deslizarParaCerrar, moverOla, contador, cifra, numero, alAgregar, brotar, latir, reducido, calentar, recienAbierta } from './movimiento.ts';

type Datos = DatosCliente & { fotos: Record<string, FotoLista> };
type Platillo = Datos['platillos'][number];
type Promo = Datos['promos'][number];

/* ================= datos ================= */
const D = JSON.parse(document.getElementById('datos')?.textContent ?? '{}') as Datos;
const PLAT = new Map<string, Platillo>(D.platillos.map((p) => [p.id, p]));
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
  ficha: { id: null as string | null, n: 1 },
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
function cantidad(id: string): number {
  return S.c.items[id]?.q ?? 0;
}
function lineas() {
  return S.c.order.map((id) => ({ id, cantidad: cantidad(id), precio: plat(id).precio, nota: S.c.items[id]?.note ?? '' }));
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
    S.c = sanearComanda(JSON.parse(localStorage.getItem(KEY) ?? 'null'), new Set(PLAT.keys()));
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
function fotoHtml(f: FotoLista, sizes: string, proporcion?: number): string {
  const css = [f.enfoque ? `--enfoque:${esc(f.enfoque)}` : '', proporcion ? `--ficha-ar:${proporcion.toFixed(3)}` : ''].filter(Boolean).join(';');
  const style = css ? ` style="${css}"` : '';
  return `<div class="ph ${esc(f.lq)}"${style}><picture>` +
    `<source type="image/avif" srcset="${esc(f.avif)}" sizes="${sizes}">` +
    `<source type="image/webp" srcset="${esc(f.webp)}" sizes="${sizes}">` +
    `<img src="${esc(f.src)}" width="${f.w}" height="${f.h}" alt="${esc(f.alt[S.lang])}" decoding="async" draggable="false">` +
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
  // el número y el total cambian cuando la miniatura llega a la barra (el texto real, ya)
  const llegada = n > barAntes ? alAgregar(origen, $('#barN'), bar) : null;
  contador($('#barN'), n, barAntes, llegada);
  barAntes = n;
  cifra($('#barT'), tot === null ? '' : formatoPrecio(tot), llegada, aparece);
  $('#barSr').textContent = t('barAria', { n: articulos(n) + (tot === null ? '' : `, ${precioLeido(tot)}`) });
  if (n === 0 && document.activeElement === bar) $('#carta').focus({ preventScroll: true });
}

/**
 * Suma (o resta) a un platillo. `origen`: la foto desde donde vuela la miniatura a «Mi pedido» al agregar.
 * Devuelve lo que se anuncia al lector de pantalla (`anunciar` false: lo anuncia quien llama, más tarde).
 */
function sumar(id: string, delta: number, origen: Element | null = null, anunciar = true): string {
  const antes = cantidad(id);
  const q = Math.max(0, Math.min(MAX_CANTIDAD, antes + delta));
  if (q === antes) return '';
  if (q > 0) {
    const it = S.c.items[id];
    if (it) it.q = q;
    else { S.c.items[id] = { q, note: '' }; S.c.order.push(id); }
  } else {
    delete S.c.items[id];
    S.c.order = S.c.order.filter((x) => x !== id);
    if (S.editing === id) S.editing = null;
  }
  save();
  updateCtl(id, true);
  renderBar(q > antes ? origen : null);
  const tot = total();
  const msg = q > antes
    ? (tot === null ? t('added', { d: nombre(id), n: q }) : t('addedTotal', { d: nombre(id), n: q, t: precioLeido(tot) }))
    : (q ? t('removed', { d: nombre(id), n: q }) : t('removedAll', { d: nombre(id) }));
  if (anunciar) announce(msg);
  if (isOpen('pedido')) renderPedido();
  // (agregar desde la ficha la cierra: no se vuelve a pintar «Ya tienes n» mientras baja)
  if (isOpen('ficha') && S.ficha.id === id && dialogo('ficha').dataset['salida'] !== 'agregar') renderFichaEstado();
  return msg;
}

/** La foto de un platillo en la lista (o en la portada): de ahí vuela a la ficha y a «Mi pedido». */
function fotoDe(id: string, cerca?: Element | null): Element | null {
  return cerca?.closest('.dish, .hero')?.querySelector('.ph') ?? $opt(`#d-${id} .ph`);
}

/* ================= pedido ================= */
function waHref(): string {
  const tot = total();
  const texto = mensajeWhatsApp({
    lineas: lineas().map((l) => ({ cantidad: l.cantidad, nombre: nombre(l.id, 'es'), nota: l.nota })),
    encargo: S.c.order.some((id) => plat(id).etiquetas.includes('encargo')),
    total: tot === null ? null : formatoPrecio(tot),
    textos: { hola: t('waHello'), encargo: t('waEncargo'), totalPendiente: t('waTotalPend'), total: t('waTotal'), pregunta: t('waAsk') },
  });
  return urlWhatsApp(D.whatsapp, texto);
}

function ctlPedido(id: string): string {
  const nm = nombre(id);
  return `<div class="ctl on" data-id="${id}"><div class="ctl-step" role="group" aria-label="${esc(nm)}">` +
    `<button type="button" data-act="dec" aria-label="${esc(`${t('decPre')} ${nm}`)}">−</button>` +
    `<span class="ctl-n">${cantidad(id)}</span>` +
    `<button type="button" data-act="inc" aria-label="${esc(`${t('incPre')} ${nm}`)}">+</button></div></div>`;
}

let totalPedido = '';
function renderPedido(): void {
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
  let h = S.mesa ? `<p class="mesa"><span class="mesa-n">${esc(t('mesa', { m: S.mesa }))}</span><small>${esc(t('mesaNote'))}</small></p>` : '';
  h += '<ul class="lines">';
  for (const id of S.c.order) {
    const it = S.c.items[id];
    if (!it) continue;
    const p = plat(id);
    const nm = nombre(id);
    let meta = p.precio !== null ? `<span>${esc(formatoPrecio(p.precio))} ${esc(t('each'))}</span>` : '';
    if (esPromo(id) && promo) meta += `<span class="tag tag--promo">${esc(promo.etiqueta[S.lang])}</span>`;
    for (const k of p.etiquetas) {
      const e = D.etiquetas[k];
      if (e?.comanda) meta += `<span class="tag">${esc(e.comanda[S.lang])}</span>`;
    }
    h += `<li class="line" data-line="${id}"><span class="line-name serif"><span class="sr">${it.q} × </span>${esc(nm)}</span>` +
      `<span class="line-tot">${p.precio !== null ? esc(formatoPrecio(p.precio * it.q)) : ''}</span>` +
      `<span class="line-meta">${meta}</span>${ctlPedido(id)}`;
    if (S.editing === id) {
      h += `<div class="note-edit"><label for="noteIn">${esc(t('noteLabel'))}: ${esc(nm)}</label><div class="row">` +
        `<input id="noteIn" maxlength="${MAX_NOTA}" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('notePh'))}" value="${esc(it.note)}">` +
        `<button class="btn" type="button" data-act="save-note">${esc(t('save'))}</button></div></div>`;
    } else if (it.note) {
      h += `<div class="line-note"><p><b>${esc(t('noteLabel'))}:</b> ${esc(it.note)}</p>` +
        `<button class="txtbtn" type="button" data-act="note">${esc(t('editNote'))}<span class="sr">: ${esc(nm)}</span></button></div>`;
    } else {
      h += `<div class="line-note"><button class="txtbtn" type="button" data-act="note">+ ${esc(t('addNote'))}<span class="sr">: ${esc(nm)}</span></button></div>`;
    }
    h += '</li>';
  }
  h += '</ul>';
  if (promo && S.c.order.some(esPromo)) {
    h += `<p class="promo-note"><span class="tag tag--promo">2×1</span><span>${esc(promo.pedido[S.lang])}</span></p>`;
  }
  body.innerHTML = h;

  let pie = tot !== null
    ? `<div class="sum"><span>${esc(t('total'))}</span><strong>${esc(formatoPrecio(tot))}</strong></div>`
    : `<div class="sum"><span>${esc(articulos(n))}</span></div>`;
  pie += `<p class="fine">${esc(D.demo ? t('fineDemo') : tot === null ? `${t('noTotal')} ${t('fine')}` : t('fine'))}</p>`;
  pie += `<button type="button" class="btn" data-act="waiter">${esc(t('show'))}</button>`;
  // pedir por WhatsApp solo aparece cuando negocio.json tiene número
  if (D.whatsapp) pie += `<a class="btn btn--linea" id="waLink" target="_blank" rel="noopener" href="${esc(waHref())}">${esc(t('waBtn'))}</a>`;
  if (S.confirmClear) {
    pie += `<div class="confirm" role="group" aria-labelledby="clearQ"><p id="clearQ">${esc(t('clearQ', { n: articulos(n) }))}</p><div class="two">` +
      `<button class="btn btn--alerta" type="button" data-act="clear-yes">${esc(t('clearYes'))}</button>` +
      `<button class="btn btn--linea" type="button" data-act="clear-no">${esc(t('clearNo'))}</button></div></div>`;
  } else {
    pie += `<div class="sheet-sec"><button type="button" class="txtbtn" data-close>${esc(t('keep'))}</button>` +
      `<button type="button" class="txtbtn txtbtn--quieto" data-act="clear">${esc(t('clearBtn'))}</button></div>`;
  }
  foot.innerHTML = pie;
  // el total rueda cuando cambia con el pedido abierto
  const suma = $opt('.sum strong', foot);
  if (suma && totalPedido && totalPedido !== suma.textContent) { suma.dataset['visto'] = totalPedido; cifra(suma, suma.textContent ?? ''); }
  totalPedido = suma?.textContent ?? '';

  // devolver el foco a donde estaba
  let target: HTMLElement | null = null;
  if (fAct === 'dec' || fAct === 'inc' || fAct === 'note' || fAct === 'save-note') {
    const li = focusId ? $opt(`[data-line="${focusId}"]`, body) : null;
    if (li) target = fAct === 'save-note' ? $opt('[data-act="note"]', li) : $opt(`[data-act="${fAct}"]`, li);
    if (!target && li) target = $opt('[data-act="inc"]', li);
    if (!target) target = $('#pedidoTitulo');
  } else if (fAct === 'clear') {
    target = $opt('[data-act="clear-no"]', foot);
  } else if (fAct === 'clear-no') {
    target = $opt('[data-act="clear"]', foot);
  }
  if (S.editing) {
    const inp = $opt<HTMLInputElement>('#noteIn');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); target = null; }
  }
  target?.focus();
}

function renderMesero(): void {
  const n = count();
  const tot = total();
  const es = (k: ClaveTexto, v?: Record<string, string | number>) => t(k, v, 'es');
  const titulo = S.mesa ? `Mesa ${S.mesa}` : es('waiterTitle');
  const logo = $opt('.band .logo');
  let h = `<div class="mesero-band"><div class="mesero-band-txt"><p class="kicker" lang="es">${esc(es('waiterK'))}</p>` +
    `<h2 class="mesero-h serif" id="meseroTitulo" lang="es" tabindex="-1">${esc(titulo)}</h2>` +
    (t('waiterNote') ? `<p class="mesero-note">${esc(t('waiterNote'))}</p>` : '') +
    `</div>${logo ? logo.outerHTML.replace(/alt="[^"]*"/, 'alt="" aria-hidden="true"') : ''}</div>`;
  h += '<div class="mesero-body"><ol class="mesero-list" lang="es">';
  for (const id of S.c.order) {
    const it = S.c.items[id];
    if (!it) continue;
    const p = plat(id);
    h += `<li><span class="mesero-q">${it.q}</span><span class="mesero-n serif">${esc(p.nombre.es)}` +
      (p.precio !== null ? `<span class="mesero-x">${esc(formatoPrecio(p.precio))} c/u</span>` : '') +
      (it.note ? `<span class="mesero-x nota">${esc(es('noteLabel'))}: ${esc(it.note)}</span>` : '') +
      '</span></li>';
  }
  h += '</ol>';
  if (promo && S.c.order.some(esPromo)) {
    h += `<p class="mesero-promo" lang="es"><span class="tag tag--promo">2×1</span><span><strong>${esc(es('waiterPromo'))}</strong> ${esc(promo.mesero)}</span></p>`;
  }
  h += '</div><div class="mesero-foot">';
  h += tot !== null
    ? `<div class="sum" lang="es"><span>${esc(es('total'))}</span><strong>${esc(formatoPrecio(tot))}</strong></div>`
    : `<div class="sum" lang="es"><span>${esc(es('waiterCount', { n: articulos(n, 'es') }))}</span></div>`;
  if (D.demo) h += `<p class="fine" lang="es">${esc(es('waiterDemo'))}</p>`;
  h += `<button type="button" class="btn" data-close>${esc(t('back'))}</button></div>`;
  $('#meseroIn').innerHTML = h;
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
  const tags: string[] = [];
  if (esPromo(id) && promo) tags.push(`<li class="tag tag--promo">${esc(promo.etiqueta[L])}</li>`);
  for (const k of p.etiquetas) {
    const e = D.etiquetas[k];
    if (e?.enLista) tags.push(`<li class="tag${e.alerta ? ' tag--alerta' : ''}">${esc(e.texto[L])}</li>`);
  }
  if (tags.length) h += `<ul class="tags">${tags.join('')}</ul>`;
  h += `<p class="ficha-desc">${esc(p.descripcion[L])}</p>`;
  const avisos: string[] = [];
  if (esPromo(id) && promo) avisos.push(`<li class="promo-a"><b>${esc(promo.aviso.titulo[L])}</b>${esc(promo.aviso.texto[L])}</li>`);
  for (const k of p.etiquetas) {
    const e = D.etiquetas[k];
    if (e) avisos.push(`<li class="${e.alerta ? 'alerta' : ''}"><b>${esc(e.aviso.titulo[L])}</b>${esc(e.aviso.texto[L])}</li>`);
  }
  if (avisos.length) h += `<ul class="avisos">${avisos.join('')}</ul>`;
  h += '<p class="ficha-ya" id="fichaYa" aria-live="polite"></p>';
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
/** Lo que cambia sin volver a pintar la ficha: la cantidad elegida, el botón «Agregar · $» y cuántos ya lleva. */
function renderFichaEstado(): void {
  const id = S.ficha.id;
  if (!id) return;
  const p = plat(id);
  const ya = cantidad(id);
  const max = Math.max(1, MAX_CANTIDAD - ya);
  S.ficha.n = Math.min(Math.max(1, S.ficha.n), max);
  $('#fichaN').textContent = String(S.ficha.n);
  $<HTMLButtonElement>('[data-act="f-dec"]', $('#fichaFoot')).disabled = S.ficha.n <= 1;
  $<HTMLButtonElement>('[data-act="f-inc"]', $('#fichaFoot')).disabled = S.ficha.n >= max;
  $('#fichaAdd').textContent = p.precio !== null ? `${t('fichaAdd')} · ${formatoPrecio(p.precio * S.ficha.n)}` : t('fichaAdd');
  $('#fichaYa').textContent = ya ? t('fichaHave', { n: ya }) : '';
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
  S.ficha = { id, n: 1 };
  renderFicha();
  fichaPreparada = id;
}
function abrirFicha(id: string, opener: HTMLElement): void {
  if (fichaPreparada === id && S.ficha.id === id && !dialogo('ficha').open) {
    S.ficha.n = 1;
    renderFichaEstado();
  } else {
    S.ficha = { id, n: 1 };
    renderFicha();
  }
  fichaPreparada = null;
  openLayer('ficha', opener, '#fichaTitulo', fotoDe(id, opener) ?? opener.closest('.dish'));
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
  // así el botón o gesto de Atrás (Android) cierra la capa en vez de salir de la carta
  try { history.pushState({ capa: id }, ''); } catch { /* sin historial: se cierra solo con los botones */ }
}
/** Cierra la capa de arriba pasando por el historial, para que Atrás y «Cerrar» hagan lo mismo. */
function requestClose(): void {
  // la capa empieza a cerrarse en este mismo cuadro; luego se quita su paso del historial (ese popstate no hace nada)
  const st = history.state as { capa?: string } | null;
  const conPaso = stack.length > 0 && st?.capa === stack[stack.length - 1]?.id;
  closeTop();
  if (conPaso) { popsIgnorados++; history.back(); }
}
/** `instantaneo`: sin animación (el gesto de Atrás del sistema ya animó la salida). */
function closeTop(instantaneo = false): void {
  const L = stack.pop();
  if (!L) return;
  const fichaId = S.ficha.id;
  if (L.id === 'pedido') { S.confirmClear = false; S.editing = null; S.notaAntes = ''; }
  if (L.id === 'ficha') S.ficha = { id: null, n: 1 };
  if (!stack.length) root.classList.remove('locked');
  $('#bar').setAttribute('aria-expanded', isOpen('pedido') ? 'true' : 'false');
  const dlg = dialogo(L.id);
  const origen = L.id === 'ficha' && fichaId ? fotoDe(fichaId, L.opener) ?? (L.opener instanceof Element ? L.opener.closest('.dish') : null) : null;
  const agrego = L.id === 'ficha' && dlg.dataset['salida'] === 'agregar';
  cerrarCapa(dlg, () => {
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
  if (inp && it) { it.note = inp.value.trim().slice(0, MAX_NOTA); save(); }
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
      if (act === 'add' || act === 'inc') {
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

  $('#bar').addEventListener('click', () => { renderPedido(); openLayer('pedido', $('#bar'), '#pedidoTitulo'); });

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
    // con el gesto de deslizar desde la orilla (iOS, Android) el navegador ya animó la salida: se cierra al instante
    if (stack.length) closeTop(yaAnimoElSistema(e));
    else if (S.buscando) cerrarBusqueda(false);
  });

  const pedido = dialogo('pedido');
  pedido.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    if (!b) return;
    const act = b.dataset['act'];
    const id = b.closest('[data-line]')?.getAttribute('data-line') ?? '';
    if (act === 'inc') sumar(id, 1);
    else if (act === 'dec') sumar(id, -1);
    else if (act === 'note') { S.editing = id; S.notaAntes = S.c.items[id]?.note ?? ''; renderPedido(); }
    else if (act === 'save-note') saveNote();
    else if (act === 'waiter') { renderMesero(); openLayer('mesero', b, '#meseroTitulo'); }
    else if (act === 'clear') { S.confirmClear = true; renderPedido(); }
    else if (act === 'clear-no') { S.confirmClear = false; renderPedido(); }
    else if (act === 'clear-yes') {
      const ids = S.c.order.slice();
      S.c = { items: {}, order: [] };
      S.confirmClear = false;
      S.editing = null;
      save();
      ids.forEach((x) => updateCtl(x));
      renderBar();
      renderPedido();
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
    if (it) { it.note = el.value.slice(0, MAX_NOTA); save(); }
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
      // agregar desde la ficha la cierra: la hoja baja, la miniatura vuela a «Mi pedido» y ves el botón ya en azul;
      // el aviso para el lector de pantalla sale cuando la ficha ya cerró (dentro de ella se perdería)
      dialogo('ficha').dataset['salida'] = 'agregar';
      anuncioPendiente = sumar(id, S.ficha.n, $opt('#fichaMedia .ph'), false);
      requestClose();
    }
  });

  let raf = 0;
  window.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; spy(); });
  }, { passive: true });
  window.addEventListener('resize', () => { measure(); ponerOla(true); });
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    load();
    updateAllCtl();
    renderBar();
    if (isOpen('pedido')) renderPedido();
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
    if (isOpen('pedido')) renderPedido();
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
  if (isOpen('pedido')) renderPedido();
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
  // Se quita ?mesa= de la dirección: si el teléfono recarga la pestaña horas después, no revive una mesa vieja
  // (la mesa queda guardada 3 horas en el teléfono). Tampoco se vuelve a una capa o al buscador que estaban abiertos.
  const u = new URL(location.href);
  const habiaMesa = u.searchParams.has('mesa');
  u.searchParams.delete('mesa');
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
// el primer formateador de precios carga los datos del idioma y las cuentas de las capas se compilan la primera vez
// (lento en un teléfono lento): que no le toque al primer toque, sino a un momento libre después de abrir la carta
{
  const listo = () => { formatoPrecio(1); formatoPrecio(1.5); calentar(); };
  const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(listo, { timeout: 2000 });
  else setTimeout(listo, 600);
}
