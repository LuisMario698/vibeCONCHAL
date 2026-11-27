/**
 * Comportamiento de la carta: anotar, palitos, "Tu comanda", ficha, vista para el mesero,
 * WhatsApp (solo si negocio.json tiene número), buscador, secciones, idioma y "Letra grande".
 * Lo de app instalable (service worker, "Instalar la carta", aviso de copia guardada) está en pwa.ts.
 * La carta ya viene impresa en el HTML; aquí solo se pinta lo que depende del cliente
 * (su comanda, la hora en Hermosillo, la mesa del QR).
 */
import type { DatosCliente } from '../data/index.ts';
import type { ClaveTexto } from '../data/esquema.ts';
import { palitosSvg } from './logica/palitos.ts';
import { horaEnZona, estadoHorario, textoEstado, type Idioma } from './logica/tiempo.ts';
import { diaDePromo, promoDelDia } from './logica/promo.ts';
import { totalComanda, contarPlatillos, formatoPrecio, sanearComanda, MAX_CANTIDAD, MAX_NOTA, type Comanda } from './logica/comanda.ts';
import { mensajeWhatsApp, urlWhatsApp } from './logica/whatsapp.ts';
import { resolverMesa, CLAVE_MESA } from './logica/mesa.ts';
import { coincide } from './logica/busqueda.ts';
import { dibujoSvg } from './dibujos.ts';

type Platillo = DatosCliente['platillos'][number];
type Promo = DatosCliente['promos'][number];

/* ================= datos ================= */
const D = JSON.parse(document.getElementById('datos')?.textContent ?? '{}') as DatosCliente;
const PLAT = new Map<string, Platillo>(D.platillos.map((p) => [p.id, p]));
const KEY = 'conchal-comanda-v1';
const PREFS = 'conchal-prefs-v1'; // también lo lee el script del <head> en Base.astro
const root = document.documentElement;
const params = new URLSearchParams(location.search);
const diaForzado = params.get('dia');
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const S = {
  lang: (root.lang === 'en' ? 'en' : 'es') as Idioma,
  large: root.hasAttribute('data-large'),
  c: { items: {}, order: [] } as Comanda,
  q: '',
  editing: null as string | null,
  /** la nota como estaba antes de editarla: Escape la regresa (lo escrito se guarda mientras se escribe) */
  notaAntes: '',
  confirmClear: false,
  dia: diaDePromo(new Date(), D.zona, diaForzado),
  mesa: null as string | null,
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
/** Texto en los dos idiomas para partes del HTML que no se vuelven a pintar al cambiar de idioma. */
function bi(k: ClaveTexto): string {
  const es = D.textos.es[k];
  const en = D.textos.en[k];
  return es === en ? esc(es) : `<span data-l="es" lang="es">${esc(es)}</span><span data-l="en" lang="en">${esc(en)}</span>`;
}
function plat(id: string): Platillo {
  const p = PLAT.get(id);
  if (!p) throw new Error(`Platillo desconocido: ${id}`);
  return p;
}
function nombre(id: string, lang: Idioma = S.lang): string {
  return plat(id).nombre[lang];
}
function lineas() {
  return S.c.order.map((id) => ({ id, cantidad: S.c.items[id]?.q ?? 0, precio: plat(id).precio, nota: S.c.items[id]?.note ?? '' }));
}
function count(): number {
  return contarPlatillos(lineas());
}
function total(): number | null {
  return totalComanda(lineas());
}
function platos(n: number, lang: Idioma = S.lang): string {
  return `${n} ${n === 1 ? t('plato1', undefined, lang) : t('platoN', undefined, lang)}`;
}
function announce(msg: string): void {
  const l = $('#live');
  l.textContent = '';
  setTimeout(() => { l.textContent = msg; }, 30);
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
  try { localStorage.setItem(PREFS, JSON.stringify({ lang: S.lang, large: S.large })); } catch { /* sin almacenamiento */ }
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

/* ================= idioma (textos que no son spans dobles) ================= */
function renderAttrs(): void {
  root.lang = S.lang;
  document.title = t('metaTitle');
  $$('[data-i18n-attr]').forEach((el) => {
    const attr = el.getAttribute('data-i18n-attr');
    const v = el.getAttribute(`data-${S.lang}`);
    if (attr && v !== null) el.setAttribute(attr, v);
  });
  $('#largeBtn').setAttribute('aria-pressed', S.large ? 'true' : 'false');
  $$('.copy-status').forEach((el) => { el.textContent = ''; });
}

/* ================= franja de hoy ================= */
function renderToday(): void {
  const txt = textoEstado(estadoHorario(D.horario, horaEnZona(new Date(), D.zona)), S.lang);
  const row = $('#hoyHorario');
  row.hidden = txt === null;
  if (txt !== null) $('#hoyEstado').textContent = txt;
}

/* ================= promo del día ================= */
function applyPromo(): void {
  root.setAttribute('data-dia', String(S.dia));
  $$('.dish').forEach((row) => {
    if (!row.dataset['searchBase']) row.dataset['searchBase'] = row.dataset['search'] ?? '';
    const id = row.dataset['id'] ?? '';
    const extra = promo && promo.platillo === id ? ` ${promo.etiqueta.es} ${promo.etiqueta.en} 2x1` : '';
    row.dataset['search'] = (row.dataset['searchBase'] ?? '') + extra;
  });
}

/* ================= carta ================= */
function updateDish(id: string, animate: boolean): void {
  const q = S.c.items[id]?.q ?? 0;
  $$(`.dish[data-id="${id}"]`).forEach((row) => {
    const qty = $('.qty', row);
    const minus = $<HTMLButtonElement>('.minus', row);
    qty.innerHTML = q
      ? palitosSvg(q, animate && !reduced) + `<span class="sr">${esc(t('inOrder', { n: q }))}</span>`
      : `<span class="cue" aria-hidden="true">${bi('cue')}</span>`;
    if (!q && document.activeElement === minus) $('.dish-add', row).focus();
    minus.hidden = !q;
    minus.setAttribute('aria-label', t('minus') + nombre(id));
  });
}
function updateAllDishes(): void {
  PLAT.forEach((_p, id) => updateDish(id, false));
}

/* ================= búsqueda ================= */
function applySearch(): void {
  const raw = S.q.trim();
  const casa = $opt('#sec-casa');
  $('#qClear').hidden = !S.q;
  if (!raw) {
    $$('.dish').forEach((r) => { r.hidden = false; });
    $$('.sec').forEach((s) => { s.hidden = false; });
    $('#noRes').hidden = true;
    $('#qStatus').textContent = '';
    $$('.tab').forEach((b) => b.removeAttribute('aria-disabled'));
    spy(true);
    return;
  }
  let n = 0;
  if (casa) casa.hidden = true;
  $$('.sec').forEach((s) => {
    if (s === casa) return;
    let any = false;
    $$('.dish', s).forEach((r) => {
      const ok = coincide(r.dataset['search'] ?? '', raw);
      r.hidden = !ok;
      if (ok) { any = true; n++; }
    });
    s.hidden = !any;
  });
  $$('.tab').forEach((b) => {
    const sec = $opt(`#sec-${b.dataset['tab'] ?? ''}`);
    if (!sec || sec.hidden) b.setAttribute('aria-disabled', 'true');
    else b.removeAttribute('aria-disabled');
  });
  $('#noRes').hidden = n > 0;
  // el aviso va pegado al buscador: con el teclado abierto es lo único que se ve de la carta
  $('#qStatus').textContent = n ? t('results', { n: platos(n), q: raw }) : t('noResT', { q: raw });
  spy(true);
}
/** Al empezar a buscar, sube la carta para que los resultados queden justo debajo del buscador. */
function subirAlBuscador(): void {
  const caja = $('.search');
  const y = caja.getBoundingClientRect().top + window.scrollY;
  if (window.scrollY < y - 4) window.scrollTo({ top: y, behavior: 'auto' });
}

/* ================= comanda ================= */
function add(id: string): void {
  let it = S.c.items[id];
  if (!it) { it = S.c.items[id] = { q: 0, note: '' }; S.c.order.push(id); }
  if (it.q >= MAX_CANTIDAD) return;
  it.q++;
  save(); updateDish(id, true); renderPeek();
  if (isOpen('sheet')) renderSheet();
  if (isOpen('ficha') && fichaId === id) renderFicha(true);
  announce(t('added', { d: nombre(id), n: it.q }));
}
function removeOne(id: string): void {
  const it = S.c.items[id];
  if (!it) return;
  it.q--;
  if (it.q <= 0) {
    delete S.c.items[id];
    S.c.order = S.c.order.filter((x) => x !== id);
    if (S.editing === id) S.editing = null;
    announce(t('removedAll', { d: nombre(id) }));
  } else {
    announce(t('removed', { d: nombre(id), n: it.q }));
  }
  save(); updateDish(id, false); renderPeek();
  if (isOpen('sheet')) renderSheet();
  if (isOpen('ficha') && fichaId === id) renderFicha(false);
}

function renderPeek(): void {
  const n = count();
  const tot = total();
  $('#peekTitle').textContent = n ? t('peekTitle') : t('peekEmpty');
  const sub = $('#peekSub');
  sub.textContent = n ? platos(n) : t('peekEmptySub');
  sub.className = 'peek-sub' + (n ? '' : ' hand');
  $('#peekR').hidden = !n;
  const pt = $('#peekTotal');
  pt.hidden = tot === null;
  pt.textContent = tot === null ? '' : `${t('total')} ${formatoPrecio(tot)}`;
}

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

function renderSheet(): void {
  const body = $('#sheetBody');
  const n = count();
  const f = document.activeElement;
  const fAct = f instanceof HTMLElement && body.contains(f) ? f.getAttribute('data-act') : null;
  const focusId = fAct && f instanceof HTMLElement ? f.closest('[data-line]')?.getAttribute('data-line') ?? null : null;
  if (!n) {
    body.innerHTML = `<div class="empty"><p class="hand">${esc(t('emptyHand'))}</p><p>${esc(t('emptyD'))}</p>` +
      `<button class="btn btn-secondary" type="button" data-close>${esc(t('backMenu'))}</button></div>`;
    S.confirmClear = false;
    if (fAct) $('#sheetTitle').focus();
    return;
  }
  const tot = total();
  let h = S.mesa
    ? `<p class="mesa"><span class="mesa-n">${esc(t('mesa', { m: S.mesa }))}</span><small>${esc(t('mesaNote'))}</small></p>`
    : '';
  h += '<ol class="lines">';
  for (const id of S.c.order) {
    const it = S.c.items[id];
    if (!it) continue;
    const p = plat(id);
    const nm = nombre(id);
    h += `<li class="line" data-line="${id}"><div class="line-top"><span class="line-name"><span class="sr">${it.q} </span>${esc(nm)}</span>` +
      (p.precio !== null ? `<span class="lead" aria-hidden="true"></span><span class="price">${esc(formatoPrecio(p.precio * it.q))}</span>` : '') +
      '</div>';
    if (esPromo(id) && promo) h += `<p class="line-tag"><span class="tag tag-promo">${esc(promo.comanda[S.lang])}</span></p>`;
    for (const k of p.etiquetas) {
      const e = D.etiquetas[k];
      if (e?.comanda) h += `<p class="line-tag"><span class="tag">${esc(e.comanda[S.lang])}</span></p>`;
    }
    if (it.note && S.editing !== id) h += `<p class="line-note">${esc(it.note)}</p>`;
    if (S.editing === id) {
      h += `<div class="note-edit"><label for="noteIn">${esc(t('noteLabel'))}</label><div class="row">` +
        `<input id="noteIn" maxlength="${MAX_NOTA}" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('notePh'))}" value="${esc(it.note)}">` +
        `<button class="btn btn-ok" type="button" data-act="save-note">${esc(t('save'))}</button></div></div>`;
    }
    h += `<div class="line-ctrl"><div class="stepper" role="group" aria-label="${esc(t('qtyOf') + nm)}">` +
      `<button type="button" data-act="dec" aria-label="${esc(t('dec') + nm)}">−</button><output aria-live="polite">${it.q}</output>` +
      `<button type="button" data-act="inc" aria-label="${esc(t('inc') + nm)}">+</button></div>` +
      (S.editing === id ? '' : `<button class="btn-quiet" type="button" data-act="note">${esc(it.note ? t('editNote') : t('addNote'))}<span class="sr">: ${esc(nm)}</span></button>`) +
      '</div></li>';
  }
  h += '</ol>';
  if (tot !== null) {
    const nota = platos(n) + (S.c.order.some(esPromo) ? `. ${t('promoDiscount')}` : '');
    h += `<div class="total"><span>${esc(t('total'))}</span><span class="lead" aria-hidden="true"></span><span>${esc(formatoPrecio(tot))}</span></div>` +
      `<p class="total-note">${esc(nota)}</p>`;
  } else {
    h += `<div class="total"><span>${esc(platos(n))}</span></div>`;
  }
  h += `<div class="actions"><button class="btn btn-primary" type="button" data-act="waiter">${esc(t('waiterBtn'))}</button>` +
    // pedir por WhatsApp solo aparece cuando negocio.json tiene número
    (D.whatsapp ? `<a class="btn btn-secondary" id="waLink" target="_blank" rel="noopener" href="${esc(waHref())}">${esc(t('waBtn'))}</a>` : '') +
    '</div>' +
    `<p class="fine strong">${esc(t('notCharge'))}</p>`;
  if (S.confirmClear) {
    h += `<div class="confirm" role="group" aria-labelledby="clearQ"><p id="clearQ">${esc(t('clearQ', { n: platos(n) }))}</p><div class="two">` +
      `<button class="btn btn-primary" type="button" data-act="clear-yes">${esc(t('clearYes'))}</button>` +
      `<button class="btn btn-line" type="button" data-act="clear-no">${esc(t('clearNo'))}</button></div></div>`;
  } else {
    h += `<div><button class="btn-quiet danger" type="button" data-act="clear">${esc(t('clearBtn'))}</button></div>`;
  }
  body.innerHTML = h;
  // devolver el foco a donde estaba
  let target: HTMLElement | null = null;
  if (fAct === 'dec' || fAct === 'inc' || fAct === 'note' || fAct === 'save-note') {
    const li = focusId ? $opt(`[data-line="${focusId}"]`, body) : null;
    if (li) target = fAct === 'save-note' ? $opt('[data-act="note"]', li) : $opt(`[data-act="${fAct}"]`, li);
    if (!target && li) target = $opt('[data-act="inc"]', li);
    if (!target) target = $('#sheetTitle');
  } else if (fAct === 'clear') {
    target = $opt('[data-act="clear-no"]', body);
  } else if (fAct === 'clear-no') {
    target = $opt('[data-act="clear"]', body);
  }
  if (S.editing) {
    const inp = $opt<HTMLInputElement>('#noteIn');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); target = null; }
  }
  target?.focus();
}

function renderWaiter(): void {
  const n = count();
  const tot = total();
  const titulo = S.mesa ? `Mesa ${S.mesa}` : D.textos.es.waiterTitle;
  // sin mesa el título ya dice "Comanda": el subtítulo solo explica, en inglés, por qué va en español
  const sub = [S.mesa ? t('waiterSub') : '', t('waiterEn')].filter(Boolean).join('. ');
  let h = `<h2 class="w-mesa" id="waiterTitle" tabindex="-1" lang="es">${esc(titulo)}</h2>` +
    (sub ? `<p class="w-sub">${esc(sub)}</p>` : '') + '<ol class="w-lines" lang="es">';
  for (const id of S.c.order) {
    const it = S.c.items[id];
    if (!it) continue;
    h += `<li><span class="w-q">${it.q} ×</span> ${esc(nombre(id, 'es'))}` +
      (esPromo(id) && promo ? `<span class="w-promo">${esc(promo.mesero)}</span>` : '') +
      (it.note ? `<span class="w-note">${esc(it.note)}</span>` : '') + '</li>';
  }
  const cuenta = t('waiterCount', { n: platos(n, 'es') }, 'es') + (tot !== null ? ` ${t('total', undefined, 'es')}: ${formatoPrecio(tot)}` : '');
  h += `</ol><p class="w-total" lang="es">${esc(cuenta)}</p>`;
  $('#waiterBody').innerHTML = h;
}

/* ================= ficha ================= */
let fichaId: string | null = null;
function renderFicha(animate: boolean): void {
  if (!fichaId) return;
  const id = fichaId;
  const p = plat(id);
  const q = S.c.items[id]?.q ?? 0;
  const L = S.lang;
  const otro: Idioma = L === 'es' ? 'en' : 'es';
  $('#fichaTitle').textContent = p.nombre[L];
  let h = `<div class="art">${dibujoSvg(p.dibujo)}</div>`;
  if (p.nombre[otro] !== p.nombre[L]) {
    h += L === 'en'
      ? `<p class="f-en" lang="es">${esc(p.nombre.es)} <span class="sr" lang="en">${esc(t('inSpanish'))}</span></p>`
      : `<p class="f-en" lang="en">${esc(p.nombre.en)}</p>`;
  }
  h += `<p class="f-desc">${esc(p.descripcion[L])}</p>`;
  if (p.precio !== null) {
    h += `<p class="f-price"><span>${esc(t('price'))}</span><span class="lead" aria-hidden="true"></span><span>${esc(formatoPrecio(p.precio))}</span></p>`;
  }
  const avisos: string[] = [];
  if (esPromo(id) && promo) avisos.push(`<li class="promo-a"><b>${esc(promo.aviso.titulo[L])}</b>${esc(promo.aviso.texto[L])}</li>`);
  for (const k of p.etiquetas) {
    const e = D.etiquetas[k];
    if (e) avisos.push(`<li class="${e.alerta ? 'warn' : ''}"><b>${esc(e.aviso.titulo[L])}</b>${esc(e.aviso.texto[L])}</li>`);
  }
  if (avisos.length) h += `<ul class="avisos">${avisos.join('')}</ul>`;
  h += `<div class="f-qty"><span class="lbl">${esc(q ? t('fQty') : t('fNone'))}</span><span class="qty">${palitosSvg(q, animate && !reduced)}${q ? `<span class="sr">${q}</span>` : ''}</span></div>` +
    `<button class="btn btn-primary" type="button" data-act="f-add">${esc(q ? t('fAddMore') : t('fAdd'))}</button>`;
  const body = $('#fichaBody');
  const f = document.activeElement;
  const fAct = f instanceof HTMLElement && body.contains(f) ? f.getAttribute('data-act') : null;
  body.innerHTML = h;
  if (fAct) ($opt(`[data-act="${fAct}"]`, body) ?? $('[data-act="f-add"]', body)).focus();
}
function openFicha(id: string, opener: HTMLElement): void {
  fichaId = id;
  renderFicha(false);
  openLayer('ficha', opener, '#fichaTitle');
}

/* ================= capas ================= */
type Capa = 'sheet' | 'ficha' | 'waiter';
const LAYERS: Capa[] = ['sheet', 'ficha', 'waiter'];
const stack: { id: Capa; opener: Element | null }[] = [];
function isOpen(id: Capa): boolean {
  return stack.some((l) => l.id === id);
}
function applyInert(): void {
  const top = stack.length ? stack[stack.length - 1]?.id ?? null : null;
  (['app', 'peek', ...LAYERS] as const).forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const on = !!top && id !== top;
    el.inert = on;
    if (on) el.setAttribute('aria-hidden', 'true');
    else el.removeAttribute('aria-hidden');
  });
  $('#scrim').hidden = !top || top === 'waiter';
  root.classList.toggle('locked', !!top);
  $('#peekBtn').setAttribute('aria-expanded', isOpen('sheet') ? 'true' : 'false');
}
function openLayer(id: Capa, opener: Element | null, focusSel: string): void {
  const el = $(`#${id}`);
  stack.push({ id, opener: opener ?? document.activeElement });
  el.hidden = false;
  applyInert();
  void el.offsetHeight;
  el.classList.add('open');
  $opt(focusSel)?.focus({ preventScroll: true });
  // así el botón o gesto de Atrás (Android) cierra la capa en vez de salir de la carta
  try { history.pushState({ capa: id }, ''); } catch { /* sin historial: se cierra solo con los botones */ }
}
/** Cierra la capa de arriba pasando por el historial, para que Atrás y "Cerrar" hagan lo mismo. */
function requestClose(): void {
  const st = history.state as { capa?: string } | null;
  if (stack.length && st?.capa === stack[stack.length - 1]?.id) history.back();
  else closeTop();
}
function closeTop(): void {
  const L = stack.pop();
  if (!L) return;
  const el = $(`#${L.id}`);
  el.classList.remove('open');
  const done = () => { if (!isOpen(L.id)) el.hidden = true; };
  if (L.id === 'waiter' || reduced) done();
  else setTimeout(done, 280);
  if (L.id === 'sheet') { S.confirmClear = false; S.editing = null; S.notaAntes = ''; }
  applyInert();
  const o = L.opener;
  if (o instanceof HTMLElement && document.contains(o) && !o.closest('[hidden]')) {
    o.focus({ preventScroll: true });
  } else if (stack.length) {
    const top = stack[stack.length - 1];
    if (top) $opt('h2', $(`#${top.id}`))?.focus();
  }
}

/* ================= navegación ================= */
let spyRaf = 0;
let currentSec: string | null = null;
function barH(): number {
  const bar = $('#bar');
  return bar.classList.contains('suelta') ? 0 : bar.getBoundingClientRect().height;
}
/** Con 3 renglones de secciones o más, la barra fija taparía media pantalla: se queda en su lugar. */
function acomodarBarra(): void {
  const bar = $('#bar');
  const tab = $opt('.tab', bar);
  bar.classList.toggle('suelta', !!tab && bar.offsetHeight > tab.offsetHeight * 2.5);
}
function spy(force: boolean): void {
  const secs = $$('.sec').filter((s) => !s.hidden);
  if (!secs.length) {
    currentSec = null;
    $$('.tab').forEach((b) => b.removeAttribute('aria-current'));
    return;
  }
  const limit = barH() + 24;
  let cur = secs[0];
  for (const s of secs) if (s.getBoundingClientRect().top <= limit) cur = s;
  const doc = document.documentElement;
  if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4 && $('#visit').getBoundingClientRect().top > window.innerHeight) {
    cur = secs[secs.length - 1];
  }
  const id = cur?.dataset['sec'] ?? null;
  if (id === currentSec && !force) return;
  currentSec = id;
  $$('.tab').forEach((b) => {
    if (b.dataset['tab'] === id) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
}
function jumpTo(el: Element): void {
  el.scrollIntoView({ block: 'start', behavior: 'auto' });
}

/** Conserva lo que estabas leyendo al cambiar idioma o tamaño de letra. */
function keepPosition(fn: () => void): void {
  const lim = barH();
  let anchor: string | null = null;
  let off = 0;
  for (const c of $$('[data-key]')) {
    if (c.offsetParent === null) continue;
    const r = c.getBoundingClientRect();
    if (r.bottom > lim + 4) { anchor = c.dataset['key'] ?? null; off = r.top; break; }
  }
  const atTop = window.scrollY < 4;
  fn();
  if (atTop) { window.scrollTo(0, 0); return; }
  if (anchor) {
    const el = $opt(`[data-key="${anchor}"]`);
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - off);
  }
}

function measure(): void {
  acomodarBarra();
  const r = root.style;
  r.setProperty('--bar-h', `${barH()}px`);
  r.setProperty('--peek-h', `${$('#peek').getBoundingClientRect().height}px`);
}

/* ================= copiar ================= */
function copiar(btn: HTMLElement): void {
  const target = document.getElementById(btn.dataset['copiar'] ?? '');
  const st = btn.parentElement?.querySelector('.copy-status');
  if (!target || !st) return;
  const texto = (target.textContent ?? '').trim();
  const ok = () => { st.textContent = t('copied'); };
  // sin API de portapapeles (navegadores dentro de Instagram o Facebook, páginas sin HTTPS):
  // se selecciona el texto y se intenta el copiado clásico; si tampoco, la persona lo copia a mano
  const fallback = () => {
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
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(ok, fallback);
  else fallback();
}

/* ================= eventos ================= */
function saveNote(): void {
  const inp = $opt<HTMLInputElement>('#noteIn');
  const id = S.editing;
  const it = id ? S.c.items[id] : undefined;
  if (inp && it) { it.note = inp.value.trim().slice(0, MAX_NOTA); save(); }
  S.editing = null;
  renderSheet();
  if (id) $opt(`[data-line="${id}"] [data-act="note"]`)?.focus();
}
function clearSearch(): void {
  S.q = '';
  $<HTMLInputElement>('#q').value = '';
  applySearch();
}

function setup(): void {
  $('#menu').addEventListener('click', (e) => {
    const tgt = e.target instanceof Element ? e.target : null;
    const b = tgt?.closest('button');
    if (!b) {
      // tocar el espacio de abajo del platillo (o la palabra "Anotar") también lo anota
      const id = tgt?.closest('.dish-foot')?.closest<HTMLElement>('.dish')?.dataset['id'];
      if (id) add(id);
      return;
    }
    if (b.id === 'seeAll') {
      // al encabezado de la primera sección y no al buscador: en el teléfono abriría el teclado encima de la carta
      clearSearch();
      const sec = $('.sec');
      jumpTo(sec);
      $('.sec-title', sec).focus({ preventScroll: true });
      return;
    }
    const id = b.closest<HTMLElement>('.dish')?.dataset['id'];
    if (!id) return;
    if (b.classList.contains('dish-add')) add(id);
    else if (b.classList.contains('minus')) removeOne(id);
    else if (b.classList.contains('more')) openFicha(id, b);
  });
  $('#tabs').addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.tab') : null;
    if (!b) return;
    const sec = $opt(`#sec-${b.dataset['tab'] ?? ''}`);
    if (!sec || sec.hidden) return;
    jumpTo(sec);
    $$('.tab').forEach((x) => { if (x === b) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    currentSec = b.dataset['tab'] ?? null;
    $('.sec-title', sec).focus({ preventScroll: true });
  });
  $('#today').addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-goto]') : null;
    const id = b?.dataset['goto'];
    if (!id) return;
    if (S.q) clearSearch();
    const row = $opt(`.dish[data-key="${plat(id).seccion}-${id}"]`);
    if (row) { jumpTo(row); $('.dish-add', row).focus({ preventScroll: true }); }
  });
  const qIn = $<HTMLInputElement>('#q');
  qIn.addEventListener('input', () => {
    const empieza = !S.q.trim() && !!qIn.value.trim();
    S.q = qIn.value;
    applySearch();
    if (empieza) subirAlBuscador();
  });
  qIn.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && qIn.value) { e.preventDefault(); clearSearch(); }
    if (e.key === 'Enter') qIn.blur();
  });
  $('#qClear').addEventListener('click', () => { clearSearch(); qIn.focus(); });

  $('#langBtn').addEventListener('click', () => {
    keepPosition(() => {
      S.lang = S.lang === 'es' ? 'en' : 'es';
      savePrefs();
      renderLang();
    });
  });
  $('#largeBtn').addEventListener('click', () => {
    keepPosition(() => {
      S.large = !S.large;
      savePrefs();
      if (S.large) root.setAttribute('data-large', '');
      else root.removeAttribute('data-large');
      $('#largeBtn').setAttribute('aria-pressed', S.large ? 'true' : 'false');
    });
    measure();
  });
  $$('[data-copiar]').forEach((b) => b.addEventListener('click', () => copiar(b)));

  $('#peekBtn').addEventListener('click', () => { renderSheet(); openLayer('sheet', $('#peekBtn'), '#sheetTitle'); });
  $('#scrim').addEventListener('click', requestClose);
  LAYERS.forEach((id) => {
    $(`#${id}`).addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('[data-close]')) requestClose();
    });
  });
  window.addEventListener('popstate', () => { if (stack.length) closeTop(); });

  $('#sheetBody').addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    if (!b) return;
    const act = b.dataset['act'];
    const id = b.closest('[data-line]')?.getAttribute('data-line') ?? '';
    if (act === 'inc') add(id);
    else if (act === 'dec') removeOne(id);
    else if (act === 'note') { S.editing = id; S.notaAntes = S.c.items[id]?.note ?? ''; renderSheet(); }
    else if (act === 'save-note') saveNote();
    else if (act === 'waiter') { renderWaiter(); openLayer('waiter', b, '#waiterTitle'); }
    else if (act === 'clear') { S.confirmClear = true; renderSheet(); }
    else if (act === 'clear-no') { S.confirmClear = false; renderSheet(); }
    else if (act === 'clear-yes') {
      const ids = S.c.order.slice();
      S.c = { items: {}, order: [] };
      S.confirmClear = false;
      S.editing = null;
      save();
      ids.forEach((x) => updateDish(x, false));
      renderPeek(); renderSheet();
      $('#sheetTitle').focus();
      announce(t('cleared'));
    }
  });
  // la nota se guarda mientras se escribe: si el cliente toca "+", "Enseñar al mesero" o "Cerrar" sin "Guardar",
  // no se pierde y el mesero la ve
  $('#sheetBody').addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.id !== 'noteIn' || !S.editing) return;
    const it = S.c.items[S.editing];
    if (it) { it.note = el.value.slice(0, MAX_NOTA); save(); }
  });
  $('#sheetBody').addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLElement) || e.target.id !== 'noteIn') return;
    if (e.key === 'Enter') { e.preventDefault(); saveNote(); }
    if (e.key === 'Escape') {
      // Escape deshace: regresa la nota como estaba antes de editarla
      e.preventDefault();
      e.stopPropagation();
      const id = S.editing;
      const it = id ? S.c.items[id] : undefined;
      if (it) { it.note = S.notaAntes; save(); }
      S.editing = null;
      renderSheet();
      if (id) $opt(`[data-line="${id}"] [data-act="note"]`)?.focus();
    }
  });
  $('#fichaBody').addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    // anotar desde la ficha la cierra: regresas a la carta y ves los palitos en el platillo
    if (b?.dataset['act'] === 'f-add' && fichaId) { add(fichaId); requestClose(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length && !e.defaultPrevented) { e.preventDefault(); requestClose(); }
  });
  window.addEventListener('scroll', () => {
    if (spyRaf) return;
    spyRaf = requestAnimationFrame(() => { spyRaf = 0; spy(false); });
  }, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    load();
    updateAllDishes();
    renderPeek();
    if (isOpen('sheet')) renderSheet();
    if (isOpen('ficha')) renderFicha(false);
    if (isOpen('waiter')) renderWaiter();
  });
  // cada minuto: abierto/cerrado, cambio de día (promo) y caducidad de la mesa
  setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}

function tick(): void {
  renderToday();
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
    if (isOpen('sheet')) renderSheet();
    if (isOpen('ficha')) renderFicha(false);
    if (isOpen('waiter')) renderWaiter();
  }
}

function renderLang(): void {
  renderAttrs();
  renderToday();
  updateAllDishes();
  applySearch();
  renderPeek();
  if (isOpen('sheet')) renderSheet();
  if (isOpen('ficha')) renderFicha(false);
  if (isOpen('waiter')) renderWaiter();
  measure();
}

/* ================= arranque ================= */
load();
leerMesa(params.get('mesa'));
{
  // Se quita ?mesa= de la dirección: si el teléfono recarga la pestaña horas después, no revive una mesa vieja
  // (la mesa queda guardada 3 horas en el teléfono). Tampoco se vuelve a una capa que estaba abierta.
  const u = new URL(location.href);
  const habiaMesa = u.searchParams.has('mesa');
  u.searchParams.delete('mesa');
  const st = history.state as { capa?: string } | null;
  if (habiaMesa || st?.capa) {
    try { history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* sin historial */ }
  }
}
applyPromo();
setup();
renderAttrs();
renderToday();
updateAllDishes();
renderPeek();
spy(true);
measure();
if ('ResizeObserver' in window) {
  new ResizeObserver(measure).observe($('#peek'));
  new ResizeObserver(measure).observe($('#bar'));
}
document.fonts?.ready.then(() => { measure(); spy(true); });
