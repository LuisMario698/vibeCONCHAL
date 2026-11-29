/**
 * Movimiento de la carta (adaptado de la carta de Makizen a la fachada de Conchal). app.ts solo llama estas
 * funciones: las animaciones se cambian aquí sin tocar la lógica.
 *
 * - Capas: el pedido sube desde abajo; la ficha del platillo abre con elemento compartido (FLIP): la foto que se
 *   tocó vuela y crece hasta arriba de la ficha, el velo café cae, un aro azul se dibuja alrededor de la foto, el
 *   nombre sube, el precio entra rodando y lo demás aparece escalonado. Al cerrar, la foto regresa a su lugar.
 * - Agregar: una miniatura redonda de la foto vuela en arco hasta «Mi pedido»; al llegar, el contador rueda como
 *   odómetro y la barra late. El total rueda cuando cambia.
 * - La ola bajo la categoría activa y deslizar para cerrar las hojas.
 * La intro «La fachada» es solo CSS (intro.css) y la decide el <head> (Base.astro).
 *
 * Reglas: solo transform, opacity y clip-path (el aro y la ola de la intro usan stroke-dashoffset, un trazo
 * chico); nada mueve el diseño; ninguna animación retrasa poder leer un precio o tocar un botón: el texto real
 * (el que leen el lector de pantalla y las pruebas) cambia al instante y lo que rueda son pseudo-elementos encima.
 * Con «reducir movimiento» todo es instantáneo; en modo `ligero` (poca memoria o ahorro de datos) no hay aro.
 */

const root = document.documentElement;
const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** ¿El teléfono pide reducir el movimiento? (se consulta cada vez: la persona puede cambiarlo con la carta abierta) */
export function reducido(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Teléfonos con poca memoria o con ahorro de datos (el <head> pone html.ligero): sin efectos caros. */
export const ligero = root.classList.contains('ligero') ||
  (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || nav.connection?.saveData === true;

/* curvas: salida suave (expo) y la de las capas (la del vuelo de la foto está en curvaVuelo) */
const SALIDA = 'cubic-bezier(.16,1,.3,1)';
const EASE = 'cubic-bezier(.2,.8,.2,1)';
/** Lo que tardan en entrar y salir las hojas deslizándose (capas.css usa el mismo valor). */
const DURACION = 220;
/**
 * ¿El navegador deja una capa ya cerrada pintada mientras termina de irse? (capas.css: overlay y display con
 * allow-discrete). Si sí, la hoja deja de ser modal en cuanto empieza a cerrarse: la carta ya responde a los toques.
 */
const SUELTA = typeof CSS !== 'undefined' && !!CSS.supports?.('overlay', 'auto');

const animable = (el: Element): el is HTMLElement => !reducido() && typeof (el as HTMLElement).animate === 'function';

/** Vuelve a correr una animación de CSS que ya corrió (por ejemplo el pulso del platillo de la promo). */
export function latir(el: Element, clase: string): void {
  el.classList.remove(clase);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(clase);
}

/* ================= cajas y fotos ================= */
interface Caja { x: number; y: number; w: number; h: number }
type Radios = [number, number, number, number];

function caja(el: Element): Caja {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
function aLaVista(c: Caja): boolean {
  return c.w > 4 && c.h > 4 && c.y + c.h > 24 && c.y < innerHeight - 24 && c.x + c.w > 0 && c.x < innerWidth;
}
/**
 * Para el vuelo de la foto a la ficha (y de regreso): la foto completa a la vista y sin pasar debajo de las barras
 * fijas (la de categorías, cuando está pegada arriba; «Mi pedido» y la cinta de la demo, abajo). La copia que vuela
 * va en la capa de arriba: si la foto estuviera medio tapada, saldría encima de ellas. Si no, la ficha abre como hoja.
 */
function despejada(c: Caja): boolean {
  if (!aLaVista(c)) return false;
  const nav = document.getElementById('catnav')?.getBoundingClientRect();
  const tope = nav && nav.top <= 1 ? nav.bottom : 0;
  let fondo = innerHeight;
  for (const el of [document.getElementById('bar'), document.getElementById('ribbon')]) {
    if (el && !el.classList.contains('off') && el.getClientRects().length) fondo = Math.min(fondo, el.getBoundingClientRect().top);
  }
  return c.y >= tope - 1 && c.y + c.h <= fondo + 1;
}
function cargada(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0 && !!(img.currentSrc || img.src);
}
/** Las esquinas redondas de una foto (la de la portada no las tiene: las recorta su tarjeta). */
function radios(ph: Element): Radios {
  const cs = getComputedStyle(ph);
  const r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Number.parseFloat(v) || 0) as Radios;
  if (r.every((v) => !v)) {
    const tarjeta = ph.closest('.hero');
    if (tarjeta) { const t = Number.parseFloat(getComputedStyle(tarjeta).borderTopLeftRadius) || 0; return [t, t, 0, 0]; }
  }
  return r;
}
function enfoque(img: HTMLImageElement): [number, number] {
  const m = /(-?[\d.]+)%\s+(-?[\d.]+)%/.exec(getComputedStyle(img).objectPosition);
  return m ? [Number(m[1]) / 100, Number(m[2]) / 100] : [0.5, 0.5];
}
/** Cómo dibuja object-fit: cover la imagen en una caja: escala y desplazamiento. */
function cubrir(c: Caja, iw: number, ih: number, [px, py]: [number, number]) {
  const s = Math.max(c.w / iw, c.h / ih);
  return { s, ox: (c.w - iw * s) * px, oy: (c.h - ih * s) * py };
}

/**
 * Una copia de una foto que ya se ve, dibujada desde el primer cuadro: un <img> nuevo, aunque la foto ya esté
 * bajada, sale un par de cuadros después (y mientras, se vería un hueco blanco). `max`: lado más largo del dibujo.
 */
function copiaDe(img: HTMLImageElement, max = Infinity): HTMLElement {
  try {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(img.naturalWidth * k));
    lienzo.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = lienzo.getContext('2d');
    if (g) { g.drawImage(img, 0, 0, lienzo.width, lienzo.height); return lienzo; }
  } catch { /* sin canvas: un <img> */ }
  const copia = document.createElement('img');
  copia.alt = '';
  copia.decoding = 'sync';
  copia.src = img.currentSrc || img.src;
  return copia;
}

/** Una curva cubic-bezier como función (para calcular los cuadros del FLIP a mano). */
function curva(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const b = (u: number, a: number, c: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * c + u * u * u;
  return (t) => {
    let lo = 0, hi = 1, u = t;
    for (let i = 0; i < 24; i++) {
      const x = b(u, x1, x2);
      if (Math.abs(x - t) < 1e-4) break;
      if (x < t) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return b(u, y1, y2);
  };
}
const curvaVuelo = curva(0.32, 0.72, 0, 1);
const curvaRegreso = curva(0.4, 0, 0.1, 1);
const entre = (a: number, b: number, e: number) => a + (b - a) * e;
const cajaEntre = (a: Caja, b: Caja, e: number): Caja => ({ x: entre(a.x, b.x, e), y: entre(a.y, b.y, e), w: entre(a.w, b.w, e), h: entre(a.h, b.h, e) });
const radiosEntre = (a: Radios, b: Radios, e: number) => a.map((v, i) => entre(v, b[i] ?? 0, e)) as Radios;
const PASOS = 16;

/**
 * La ficha crece desde lo que se tocó (elemento compartido, como en Makizen): la hoja empieza encima de la caja de
 * origen, recortada a ella (clip-path), y se abre hasta su tamaño; la foto vuela de la lista a lo alto de la ficha.
 * La foto es una copia de la imagen dibujada como en la ficha; viaja con transform (escala uniforme: nunca se
 * deforma) y clip-path recorta en cada cuadro lo que object-fit: cover dejaría ver, con sus esquinas. Los cuadros
 * se calculan aquí (con la misma curva para la hoja y la foto) para que las dos vayan juntas todo el camino.
 * La copia va dentro de `capa` (el <dialog>, que está en la capa de arriba): así no la tapa el velo.
 * `abriendo` false: el mismo camino de regreso.
 */
function crecer(opciones: {
  capa: HTMLElement; panel: HTMLElement; origen: Caja; rOrigen: Radios; abriendo: boolean; duracion: number;
  foto?: { img: HTMLImageElement; destino: Caja } | null;
}): { anims: Animation[]; copia: HTMLElement | null } {
  const { capa, panel, origen, rOrigen, abriendo, duracion, foto } = opciones;
  const P = caja(panel);
  const rPanel: Radios = [26, 26, 0, 0];
  const progreso = (i: number) => {
    const t = i / PASOS;
    return abriendo ? curvaVuelo(t) : 1 - curvaRegreso(t);
  };
  const cuadrosPanel: Keyframe[] = [];
  for (let i = 0; i <= PASOS; i++) {
    const e = progreso(i);
    const r = cajaEntre(origen, P, e);
    const rr = radiosEntre(rOrigen, rPanel, e);
    // la hoja sube con la ventana (su borde de arriba va siempre arriba de lo que se ve) y se recorta a lo ancho y alto
    cuadrosPanel.push({
      transform: `translateY(${r.y - P.y}px)`,
      clipPath: `inset(0px ${P.x + P.w - r.x - r.w}px ${P.h - r.h}px ${r.x - P.x}px round ${rr.map((v) => `${v}px`).join(' ')})`,
    });
  }
  const anims = [panel.animate(cuadrosPanel, { duration: duracion, easing: 'linear', fill: abriendo ? 'backwards' : 'forwards' })];
  if (!foto) return { anims, copia: null };

  const { img, destino } = foto;
  const iw = img.naturalWidth, ih = img.naturalHeight, foco = enfoque(img);
  const G = cubrir(destino, iw, ih, foco);
  const base = caja(capa);
  const cw = iw * G.s, ch = ih * G.s;
  const left = destino.x + G.ox - base.x, top = destino.y + G.oy - base.y;
  const cuadrosFoto: Keyframe[] = [];
  for (let i = 0; i <= PASOS; i++) {
    const e = progreso(i);
    const R = cajaEntre(origen, destino, e);
    const rr = radiosEntre(rOrigen, rPanel, e);
    const C = cubrir(R, iw, ih, foco);
    const k = C.s / G.s;
    // lo que se ve, en píxeles de la copia, y dónde queda en la pantalla
    const v = { x: -C.ox / k, y: -C.oy / k, w: R.w / k, h: R.h / k };
    const tx = R.x + C.ox - (base.x + left);
    const ty = R.y + C.oy - (base.y + top);
    cuadrosFoto.push({
      transform: `translate(${tx}px, ${ty}px) scale(${k})`,
      clipPath: `inset(${v.y}px ${cw - v.x - v.w}px ${ch - v.y - v.h}px ${v.x}px round ${rr.map((x) => `${x / k}px`).join(' ')})`,
    });
  }
  const copia = copiaDe(img);
  copia.classList.add('foto-vuela');
  copia.setAttribute('aria-hidden', 'true');
  Object.assign(copia.style, { left: `${left}px`, top: `${top}px`, width: `${cw}px`, height: `${ch}px` });
  capa.append(copia);
  anims.push(copia.animate(cuadrosFoto, { duration: duracion, easing: 'linear', fill: 'forwards' }));
  return { anims, copia };
}

/* ================= capas ================= */
/** Lo que hay que deshacer si una capa se vuelve a abrir o cerrar a medio movimiento. */
const pendientes = new WeakMap<HTMLDialogElement, () => void>();
function limpiar(dlg: HTMLDialogElement): void {
  pendientes.get(dlg)?.();
  pendientes.delete(dlg);
}
/** Las animaciones de la apertura de la ficha (la de la hoja primero): si se cierra a media apertura, se rebobinan. */
const apertura = new WeakMap<HTMLDialogElement, Animation[]>();
/** La foto de la lista que voló a la ficha: se esconde mientras vuela y regresa a su lugar cuando la copia aterriza. */
let fotoFuera: Element | null = null;
function devolverFoto(): void {
  fotoFuera?.classList.remove('oculta');
  fotoFuera = null;
}

/**
 * Abre un <dialog> modal. El pedido sube desde abajo (capas.css); el mesero entra con un fundido; la ficha abre con
 * la foto compartida si `origen` (la foto que se tocó) está a la vista.
 */
export function abrirCapa(dlg: HTMLDialogElement, origen?: Element | null): void {
  limpiar(dlg);
  if (!dlg.open) dlg.showModal();
  if (dlg.id === 'ficha' && animable(dlg)) { abrirFicha(dlg, origen ?? null); return; }
  // dos cuadros: el navegador pinta la hoja abajo y luego la sube con la transición
  requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('open', 'velo')));
}

function abrirFicha(dlg: HTMLDialogElement, origen: Element | null): void {
  devolverFoto();
  // la hoja queda en su lugar desde el primer cuadro (sin su transición); lo que se mueve son sus partes
  dlg.style.transition = 'none';
  dlg.classList.add('open');
  void dlg.offsetWidth;
  dlg.style.transition = '';
  requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('velo')));
  const panel = dlg.querySelector<HTMLElement>('.hoja-in');
  const media = dlg.querySelector<HTMLElement>('#fichaMedia');
  if (!panel || !media) return;
  const ph = media.querySelector<HTMLElement>('.ph');
  const desde = origen ? caja(origen) : null;
  const img = origen?.querySelector('img');
  const conFoto = !!(origen?.classList.contains('ph') && ph && cargada(img));
  const animaciones: Animation[] = [];
  let copia: HTMLElement | null = null;
  let vueloFoto: Animation | null = null;

  if (origen && desde && despejada(desde) && !ligero) {
    // crece desde la foto (o desde el platillo, si no tiene foto); las medidas, con la hoja ya en su lugar
    const r = crecer({
      capa: dlg, panel, origen: desde, rOrigen: conFoto ? radios(origen) : [22, 22, 22, 22], abriendo: true, duracion: 500,
      foto: conFoto && img && ph ? { img, destino: caja(ph) } : null,
    });
    animaciones.push(...r.anims);
    copia = r.copia;
    vueloFoto = r.anims[1] ?? null;
    // sin foto que vuele (platillo sin foto, o la foto aún no llega): la hoja aparece con un fundido sobre el
    // platillo, el mismo con el que se va al cerrar (no un bloque de color de golpe)
    if (!copia) animaciones.push(panel.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }], { duration: 500, easing: 'linear', fill: 'backwards' }));
  } else {
    animaciones.push(panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 440, easing: SALIDA, fill: 'backwards' }));
  }
  animaciones.push(...escalonar(dlg));
  // mientras vuela, la copia va encima de la ✕ y de la agarradera (la hoja que crece las encierra en su capa):
  // aparecen con un fundido cuando aterriza, en vez de brincar encima
  if (copia) {
    dlg.querySelectorAll<HTMLElement>('.ficha-cerrar, .ficha-media .grab').forEach((el) => {
      animaciones.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 470, easing: 'ease-out', fill: 'backwards' }));
    });
  }

  if (copia && ph && origen) {
    ph.classList.add('oculta');
    origen.classList.add('oculta');
    fotoFuera = origen;
    const c = copia;
    const scroll = dlg.querySelector('.ficha-scroll');
    const soltar = () => {
      // la copia aterrizó: la foto de la lista vuelve a su lugar (detrás del velo no queda un hueco)
      devolverFoto();
      // la foto de la ficha ya está debajo de la copia; la copia se va cuando la de la ficha ya se ve completa
      ph.classList.remove('oculta');
      const real = ph.querySelector('img');
      const quitar = () => {
        if (!c.isConnected) return;
        c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' }).finished.then(() => c.remove(), () => c.remove());
      };
      // (la de la ficha es más grande que la de la lista: puede tardar; entra con un fundido de 200 ms)
      if (!real || real.classList.contains('ko')) quitar();
      else if (real.classList.contains('ok')) setTimeout(quitar, 240);
      else {
        real.addEventListener('load', () => setTimeout(quitar, 240), { once: true });
        real.addEventListener('error', quitar, { once: true });
        setTimeout(quitar, 2000);
      }
      scroll?.addEventListener('scroll', () => c.remove(), { once: true, passive: true });
    };
    vueloFoto?.finished.then(soltar, () => undefined);
  }
  if (!ligero) aro(media, copia ? 460 : 260);
  apertura.set(dlg, animaciones);
  pendientes.set(dlg, () => {
    animaciones.forEach((a) => a.cancel());
    copia?.remove();
    ph?.classList.remove('oculta');
    media.querySelector('.aro')?.remove();
  });
}

/**
 * Lo de adentro de la ficha entra escalonado: categoría y nombre suben, el precio rueda, las etiquetas aparecen,
 * luego la descripción y los avisos; la barra de abajo sube. Todo con `fill: backwards`: al terminar no queda nada.
 */
function escalonar(dlg: HTMLDialogElement): Animation[] {
  const anims: Animation[] = [];
  const sube = (el: Element | null, retraso: number, dist = 16, dur = 560) => {
    if (el instanceof HTMLElement) anims.push(el.animate([{ opacity: 0, transform: `translateY(${dist}px)` }, { opacity: 1, transform: 'none' }], { duration: dur, delay: retraso, easing: SALIDA, fill: 'backwards' }));
  };
  sube(dlg.querySelector('.ficha-k'), 130, 12);
  // el nombre sube desde una ranura (su caja recorta mientras sube)
  const h = dlg.querySelector<HTMLElement>('#fichaTitulo');
  const hIn = h?.querySelector<HTMLElement>('.ficha-h-in');
  if (h && hIn) {
    h.classList.add('ranura');
    const a = hIn.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 640, delay: 170, easing: SALIDA, fill: 'backwards' });
    a.finished.finally(() => h.classList.remove('ranura')).catch(() => undefined);
    anims.push(a);
  }
  sube(dlg.querySelector('.ficha-otro'), 240, 10);
  const precio = dlg.querySelector<HTMLElement>('#fichaPrecio');
  if (precio) { sube(precio, 220, 8, 420); precioRodando(precio, 240); }
  dlg.querySelectorAll('#fichaBody .tags li').forEach((li, i) => {
    if (li instanceof HTMLElement) anims.push(li.animate([{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 330 + i * 50, easing: 'cubic-bezier(.3,1.45,.55,1)', fill: 'backwards' }));
  });
  sube(dlg.querySelector('.ficha-desc'), 340, 12);
  dlg.querySelectorAll('#fichaBody .avisos li').forEach((li, i) => sube(li, 400 + i * 60, 12));
  const pie = dlg.querySelector<HTMLElement>('#fichaFoot');
  if (pie) anims.push(pie.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, delay: 120, easing: SALIDA, fill: 'backwards' }));
  return anims;
}

/**
 * El aro azul (el trazo de la ostra) que se dibuja por la orilla de la foto de la ficha, siguiendo las esquinas
 * redondas de la hoja, y luego se desvanece. Va debajo de la agarradera y de la ✕ (capas.css).
 */
function aro(media: HTMLElement, retraso: number): void {
  media.querySelector('.aro')?.remove();
  const { width: w, height: h } = media.getBoundingClientRect();
  if (w < 40 || h < 40) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'aro');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('aria-hidden', 'true');
  // pegado a la orilla (m) y con el radio de las esquinas de arriba de la hoja (26 px)
  const m = 2, r0 = 24;
  const d = `M${m} ${h - m}V${r0 + m}A${r0} ${r0} 0 0 1 ${r0 + m} ${m}H${w - r0 - m}A${r0} ${r0} 0 0 1 ${w - m} ${r0 + m}V${h - m}Z`;
  const trazos = ['aro-sombra', 'aro-linea'].map((clase) => {
    const t = document.createElementNS(ns, 'path');
    t.setAttribute('class', clase);
    t.setAttribute('d', d);
    t.setAttribute('pathLength', '1');
    svg.append(t);
    return t;
  });
  media.append(svg);
  trazos.forEach((t) => t.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay: retraso, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'both' }));
  svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: retraso + 950, easing: 'ease-in-out', fill: 'forwards' })
    .finished.then(() => svg.remove(), () => undefined);
}

/**
 * Cierra un <dialog> con su movimiento y llama `despues` en cuanto ya se puede devolver el foco.
 * La ficha regresa la foto a su lugar (`destino`, la foto de la lista) si está a la vista; si se cerró deslizándola,
 * o porque se agregó el platillo (`data-salida="agregar"`), baja como hoja. Si se cierra mientras todavía está
 * abriendo, rebobina la apertura desde donde va.
 * Donde el navegador lo permite (SUELTA), la hoja deja de ser modal al empezar a cerrarse: mientras termina de irse
 * ya no tapa la carta (no recibe toques) y el foco regresa de inmediato.
 */
export function cerrarCapa(dlg: HTMLDialogElement, despues: () => void, destino?: Element | null): void {
  let avisado = false;
  const avisar = () => { if (!avisado) { avisado = true; despues(); } };
  const soltarModal = () => { if (SUELTA && dlg.open && dlg.classList.contains('hoja')) { dlg.close(); avisar(); } };
  // ya cerrada pero todavía pintada (transición de overlay): que salga de la capa de arriba antes de soltar sus
  // cuadros, para que no destelle la ficha completa
  const sacar = () => { if (!dlg.open) { dlg.style.transition = 'none'; void getComputedStyle(dlg).display; } };

  // ¿a media apertura? (la animación de la hoja, la primera, sigue corriendo)
  const ap = apertura.get(dlg);
  apertura.delete(dlg);
  const enCurso = ap && ap[0]?.playState === 'running' ? ap.filter((a) => a.playState === 'running') : [];
  if (enCurso.length && animable(dlg)) {
    const deshacer = pendientes.get(dlg);
    pendientes.delete(dlg);
    delete dlg.dataset['salida'];
    dlg.classList.remove('velo');
    dlg.querySelector('#fichaMedia .aro')?.remove();
    soltarModal();
    let listo = false;
    const fin = () => {
      if (listo) return;
      listo = true;
      pendientes.delete(dlg);
      sacar();
      deshacer?.();
      if (dlg.open) dlg.close();
      dlg.classList.remove('open', 'velo');
      dlg.style.transform = '';
      dlg.style.transition = '';
      devolverFoto();
      avisar();
    };
    pendientes.set(dlg, fin);
    // el mismo camino hacia atrás, un poco más rápido, desde el cuadro en que va (sin saltar a la ficha completa)
    enCurso.forEach((a) => { a.effect?.updateTiming({ fill: 'both' }); a.updatePlaybackRate(-1.4); });
    Promise.all(enCurso.map((a) => a.finished)).then(fin, fin);
    setTimeout(fin, 900);
    return;
  }

  limpiar(dlg);
  const salida = dlg.dataset['salida'];
  delete dlg.dataset['salida'];
  let hecho = false;
  const extras: Animation[] = [];
  let copia: HTMLElement | null = null;
  const fin = () => {
    if (hecho) return;
    hecho = true;
    pendientes.delete(dlg);
    sacar();
    extras.forEach((a) => a.cancel());
    copia?.remove();
    dlg.querySelector('#fichaMedia .ph')?.classList.remove('oculta');
    dlg.querySelector('#fichaMedia .aro')?.remove();
    if (dlg.open) dlg.close();
    dlg.classList.remove('open', 'velo');
    dlg.style.transform = '';
    dlg.style.transition = '';
    if (dlg.id === 'ficha') devolverFoto();
    avisar();
  };
  if (!animable(dlg)) { fin(); return; }
  pendientes.set(dlg, fin);
  soltarModal();
  dlg.classList.remove('velo');

  const ph = dlg.querySelector<HTMLElement>('#fichaMedia .ph');
  const img = ph?.querySelector('img');
  const panel = dlg.querySelector<HTMLElement>('.hoja-in');
  const arrastrada = dlg.style.transform !== '';
  const scroll = dlg.querySelector('.ficha-scroll');
  const destCaja = destino ? caja(destino) : null;
  const regresa = dlg.id === 'ficha' && salida !== 'agregar' && !arrastrada && !ligero && panel && destino && destCaja &&
    despejada(destCaja) && (scroll?.scrollTop ?? 0) < 4;
  if (regresa && panel && destino && destCaja) {
    const conFoto = destino.classList.contains('ph') && !!ph && cargada(img);
    if (conFoto && fotoFuera !== destino) { devolverFoto(); destino.classList.add('oculta'); fotoFuera = destino; }
    // lo de adentro se va rápido y la hoja se encoge de regreso a la foto (o al platillo)
    const contenido = [...panel.querySelectorAll<HTMLElement>('#fichaBody, #fichaFoot, .ficha-cerrar, .ficha-media .grab, .ficha-sin .ficha-h')];
    contenido.forEach((el) => extras.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' })));
    const r = crecer({
      capa: dlg, panel, origen: destCaja, rOrigen: conFoto ? radios(destino) : [22, 22, 22, 22], abriendo: false, duracion: 420,
      foto: conFoto && img && ph ? { img, destino: caja(ph) } : null,
    });
    extras.push(...r.anims);
    copia = r.copia;
    if (copia) ph?.classList.add('oculta');
    // el «+ Agregar» montado en la orilla de la foto: la copia que regresa (en la capa de arriba) lo taparía a medias
    // y al final brincaría encima; se desvanece mientras la copia llega y aparece cuando ya aterrizó
    const ctl = copia ? destino.closest('.dish-media')?.querySelector<HTMLElement>('.ctl') : null;
    if (ctl) ctl.animate([{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }], { duration: 580, easing: 'ease-out' });
    // al final, la hoja (ya del tamaño de la foto) se desvanece justo encima de ella
    extras.push(panel.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: conFoto ? 1 : 0 }], { duration: 420, fill: 'forwards' }));
    r.anims[0]?.finished.then(fin, () => undefined);
    setTimeout(fin, 800);
    return;
  }
  // como hoja: baja desde donde esté (si se arrastró, desde ahí). Si la foto de la lista seguía escondida (la copia
  // no había aterrizado), regresa ya, con un fundido, en vez de aparecer de golpe al final
  if (dlg.id === 'ficha' && fotoFuera) {
    const f = fotoFuera;
    devolverFoto();
    if (animable(f)) f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }
  dlg.style.transform = '';
  dlg.classList.remove('open');
  // (con SUELTA ya no es modal: se espera también a que el velo termine de irse)
  setTimeout(fin, SUELTA && dlg.classList.contains('hoja') ? 360 : DURACION + 20);
}

/** El elemento que hace scroll dentro de una hoja (la ficha; el pedido solo en pantallas bajitas, capas.css). */
function desplazable(dlg: HTMLElement): HTMLElement | null {
  const ficha = dlg.querySelector<HTMLElement>('.ficha-scroll');
  if (ficha) return ficha;
  const hoja = dlg.querySelector<HTMLElement>('.hoja-in');
  return hoja && hoja.scrollHeight > hoja.clientHeight + 1 && getComputedStyle(hoja).overflowY !== 'hidden' ? hoja : null;
}

/**
 * Deslizar hacia abajo para cerrar (el gesto de las apps de comida). Solo desde las zonas con [data-arrastre]
 * (agarradera, encabezado, foto de la ficha): ahí el navegador no hace scroll solo (touch-action: none), así que
 * el gesto decide al primer movimiento: hacia arriba (o con la ficha ya bajada) hace scroll, con su inercia al
 * soltar; hacia abajo, con la ficha hasta arriba, arrastra la hoja y la cierra si baja lo suficiente.
 */
export function deslizarParaCerrar(dlg: HTMLDialogElement, alCerrar: () => void): void {
  let y0: number | null = null;
  let dy = 0;
  let puntero = -1;
  let modo: 'cerrar' | 'scroll' | null = null;
  let sc: HTMLElement | null = null;
  let st0 = 0;
  /** [tiempo, y] de los últimos movimientos: la velocidad al soltar */
  let huella: [number, number][] = [];
  /** después de arrastrar, el clic que manda el navegador al soltar no cuenta (no cierra la hoja por el velo) */
  let arrastro = false;
  dlg.addEventListener('pointerdown', (e) => {
    arrastro = false;
    const t = e.target instanceof Element ? e.target : null;
    if (!t?.closest('[data-arrastre]') || t.closest('button, a, input')) return;
    y0 = e.clientY;
    dy = 0;
    puntero = e.pointerId;
    modo = null;
    sc = desplazable(dlg);
    st0 = sc?.scrollTop ?? 0;
    huella = [[e.timeStamp, e.clientY]];
    dlg.style.transition = 'none';
    try { dlg.setPointerCapture(e.pointerId); } catch { /* sin captura: el gesto sigue mientras el dedo esté encima */ }
  });
  dlg.addEventListener('pointermove', (e) => {
    if (y0 === null || e.pointerId !== puntero) return;
    const d = e.clientY - y0;
    if (!modo && Math.abs(d) > 3) modo = sc && (d < 0 || st0 > 0) ? 'scroll' : 'cerrar';
    if (modo === 'scroll' && sc) {
      sc.scrollTop = st0 - d;
      huella.push([e.timeStamp, e.clientY]);
      if (huella.length > 8) huella.shift();
    } else if (modo === 'cerrar') {
      dy = Math.max(0, d);
      dlg.style.transform = dy ? `translateY(${dy}px)` : '';
    }
  });
  const fin = (e: PointerEvent) => {
    if (y0 === null || e.pointerId !== puntero) return;
    y0 = null;
    dlg.style.transition = '';
    arrastro = modo !== null;
    if (arrastro) setTimeout(() => { arrastro = false; }, 0);
    if (modo === 'scroll' && sc) { if (e.type === 'pointerup') inercia(sc, huella, e.timeStamp); }
    else if (dy > 90) alCerrar();
    else dlg.style.transform = '';
    dy = 0;
    modo = null;
  };
  dlg.addEventListener('pointerup', fin);
  dlg.addEventListener('pointercancel', fin);
  dlg.addEventListener('click', (e) => { if (arrastro) { arrastro = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

/** Al soltar un scroll hecho a mano, sigue un poco con la velocidad que llevaba el dedo (como el scroll del teléfono). */
function inercia(sc: HTMLElement, huella: [number, number][], ahora: number): void {
  if (reducido()) return;
  const recientes = huella.filter(([t]) => t >= ahora - 100);
  const a = recientes[0], b = recientes[recientes.length - 1];
  if (!a || !b || b[0] - a[0] < 16) return;
  const v = (b[1] - a[1]) / (b[0] - a[0]);
  if (Math.abs(v) < 0.25) return;
  sc.scrollBy({ top: -v * 260, behavior: 'smooth' });
}

/* ================= la ola de las categorías ================= */
const olas = new WeakMap<HTMLElement, Animation>();

/**
 * La ola azul bajo la categoría activa: se desliza a la siguiente con transform y clip-path (sin animar su ancho).
 * `instantaneo`: al cargar, al girar el teléfono o al cambiar de idioma, sin deslizarse.
 */
export function moverOla(ola: HTMLElement, chip: HTMLElement, instantaneo: boolean): void {
  const x = chip.offsetLeft + 17;
  const ancho = Math.max(16, chip.offsetWidth - 34);
  const antes = ola.classList.contains('on') ? { x: Number(ola.dataset['x']), w: Number(ola.dataset['w']) } : null;
  olas.get(ola)?.cancel();
  ola.style.width = `${ancho}px`;
  ola.style.transform = `translateX(${x}px)`;
  ola.dataset['x'] = String(x);
  ola.dataset['w'] = String(ancho);
  ola.classList.add('on');
  if (instantaneo || !antes || !animable(ola)) return;
  if (antes.x === x && antes.w === ancho) return;
  // empieza viéndose como la ola anterior y termina como la nueva
  const w = Math.max(antes.w, ancho);
  ola.style.width = `${w}px`;
  const a = ola.animate(
    [
      { transform: `translateX(${antes.x}px)`, clipPath: `inset(0 ${w - antes.w}px 0 0)` },
      { transform: `translateX(${x}px)`, clipPath: `inset(0 ${w - ancho}px 0 0)` },
    ],
    { duration: 240, easing: EASE },
  );
  olas.set(ola, a);
  const fin = () => { if (olas.get(ola) === a) { olas.delete(ola); ola.style.width = `${ancho}px`; } };
  a.addEventListener('finish', fin);
  a.addEventListener('cancel', fin);
}

/* ================= números que ruedan (odómetro) ================= */
/*
 * El texto real del elemento cambia al instante. Encima va un <span class="odo" aria-hidden> sin texto, del tamaño
 * y en el lugar exacto del texto real: cada columna mide lo que su carácter y lo dibuja con ::before/::after
 * (content: attr(...)), que no cuenta como texto. Al terminar se quita y queda solo el texto real, en el mismo lugar.
 */
interface Columna { a?: string; b?: string; v?: number; rueda?: boolean }
const ruedas = new WeakMap<HTMLElement, number>();
const valor = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0;

function quitarRueda(el: HTMLElement): void {
  const t = ruedas.get(el);
  if (t) clearTimeout(t);
  ruedas.delete(el);
  el.querySelector(':scope > .odo')?.remove();
  el.classList.remove('rodando');
}
/**
 * Pone el texto real y encima el odómetro. `cols`: una columna por carácter del texto, o una sola para todo.
 * `dura`: cuándo quitarlo (0 = se queda hasta el siguiente cambio).
 */
function ponerRueda(el: HTMLElement, texto: string, cols: Columna[], clases: string, dura: number, retraso = 0): void {
  quitarRueda(el);
  el.textContent = texto;
  const nodo = el.firstChild;
  if (!(nodo instanceof Text) || !texto) return;
  const color = getComputedStyle(el).color;
  const caja0 = el.getBoundingClientRect();
  const rango = document.createRange();
  rango.selectNodeContents(nodo);
  const t = rango.getBoundingClientRect();
  const anchos = cols.length === 1 ? [t.width] : [...texto].map((_, i) => {
    rango.setStart(nodo, i);
    rango.setEnd(nodo, i + 1);
    return rango.getBoundingClientRect().width;
  });
  const odo = document.createElement('span');
  odo.className = `odo ${clases}`;
  odo.setAttribute('aria-hidden', 'true');
  Object.assign(odo.style, {
    color, left: `${t.left - caja0.left - el.clientLeft}px`, top: `${t.top - caja0.top - el.clientTop}px`, width: `${t.width}px`, height: `${t.height}px`,
  });
  let k = 0;
  cols.forEach((c, i) => {
    const col = document.createElement('i');
    col.style.width = `${anchos[i] ?? 0}px`;
    if (c.v !== undefined) {
      col.className = 'rd';
      col.style.setProperty('--v', String(c.v));
      col.style.setProperty('--k', String(k++));
      col.style.setProperty('--r', `${retraso}ms`);
    } else {
      if (c.rueda) { col.className = 'c'; col.style.setProperty('--k', String(k++)); col.dataset['a'] = c.a ?? ''; }
      col.dataset['b'] = c.b ?? '';
    }
    odo.append(col);
  });
  el.classList.add('rodando');
  el.append(odo);
  if (dura) ruedas.set(el, window.setTimeout(() => quitarRueda(el), dura));
}
/** Columnas de «antes → ahora»: si miden lo mismo, rueda cada carácter que cambió; si no, el número entero. */
function columnas(antes: string, ahora: string): Columna[] {
  if (antes.length !== ahora.length) return [{ a: antes, b: ahora, rueda: true }];
  return [...ahora].map((c, i) => (antes[i] === c ? { b: c } : { a: antes[i] ?? '', b: c, rueda: true }));
}
/** Rueda de `antes` a `ahora` (hacia arriba si sube, hacia abajo si baja). */
function rodar(el: HTMLElement, ahora: string, antes: string): void {
  el.dataset['visto'] = ahora;
  if (!antes || !ahora || antes === ahora || !animable(el)) { quitarRueda(el); if (el.textContent !== ahora) el.textContent = ahora; return; }
  ponerRueda(el, ahora, columnas(antes, ahora), valor(ahora) < valor(antes) ? 'anda baja' : 'anda', 640);
}
/** Deja el texto real en `ahora` pero se sigue viendo `visto` (mientras la miniatura va volando). */
function esperarRueda(el: HTMLElement, ahora: string, visto: string): void {
  if (!animable(el) || !visto || visto === ahora) { rodar(el, ahora, visto); return; }
  ponerRueda(el, ahora, [{ b: visto }], '', 0);
}

/**
 * El contador de la barra «Mi pedido». Si `llegada` (la miniatura que vuela) existe, el número cambia cuando
 * llega; si no, rueda de una vez. Al aparecer la barra no rueda (sale ya con su número).
 */
export function contador(el: HTMLElement, n: number, antes: number, llegada?: Promise<void> | null): void {
  const ahora = String(n);
  const visto = el.dataset['visto'] ?? String(antes);
  // al quitar, las miniaturas que iban en camino ya no llegan (ni hacen latir la barra)
  if (n < antes) cancelarVuelos();
  if (antes === 0 || n === 0) { quitarRueda(el); el.textContent = ahora; el.dataset['visto'] = ahora; return; }
  // con una miniatura en camino, el número cambia cuando llega; si ya había otra esperando (toques seguidos en +),
  // rueda ya: nunca se queda viendo un número viejo
  if (llegada && !el.querySelector(':scope > .odo')) {
    esperarRueda(el, ahora, visto);
    void llegada.then(() => {
      const antesDe = el.dataset['visto'] ?? visto;
      rodar(el, el.textContent ?? ahora, antesDe);
      if (valor(el.textContent ?? '') > valor(antesDe)) salto(el);
    });
    return;
  }
  rodar(el, ahora, visto);
  if (n > antes) salto(el);
}

/** El total de la barra y del pedido: rueda cuando cambia (con la miniatura, al llegar). */
export function cifra(el: HTMLElement, texto: string, llegada?: Promise<void> | null, sinRueda = false): void {
  const visto = el.dataset['visto'] ?? (el.textContent ?? '');
  if (sinRueda || !visto || !texto) { quitarRueda(el); el.textContent = texto; el.dataset['visto'] = texto; return; }
  if (visto === texto && !el.querySelector(':scope > .odo')) { if (el.textContent !== texto) el.textContent = texto; return; }
  if (llegada && !el.querySelector(':scope > .odo')) {
    esperarRueda(el, texto, visto);
    void llegada.then(() => rodar(el, el.textContent ?? texto, el.dataset['visto'] ?? visto));
    return;
  }
  rodar(el, texto, visto);
}

/** Un número que rueda en el momento (el «n» de «− n +»). */
export function numero(el: HTMLElement, texto: string): void {
  const antes = el.dataset['visto'] ?? (el.textContent ?? '');
  if (antes === '0' || texto === '0') { quitarRueda(el); el.textContent = texto; el.dataset['visto'] = texto; return; }
  rodar(el, texto, antes);
}

/** El precio de la ficha entra rodando: cada cifra da una vuelta completa hasta su número, escalonadas. */
function precioRodando(el: HTMLElement, retraso: number): void {
  const texto = el.textContent ?? '';
  if (!texto || !animable(el)) return;
  const cols: Columna[] = [...texto].map((c) => (/\d/.test(c) ? { v: Number(c) } : { b: c }));
  const cifras = cols.filter((c) => c.v !== undefined).length;
  ponerRueda(el, texto, cols, 'entra', retraso + 900 + cifras * 70, retraso);
}

/** El contador salta un poco al cambiar. */
function salto(el: HTMLElement): void {
  if (!animable(el)) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' });
}

/* ================= agregar: la miniatura vuela a «Mi pedido» ================= */
/** Las miniaturas que van volando: si se quita un platillo mientras tanto, se cancelan. */
const vuelos = new Set<Animation>();
function cancelarVuelos(): void {
  vuelos.forEach((a) => a.cancel());
  vuelos.clear();
}
/**
 * Una miniatura redonda de `origen` (la foto del platillo) vuela en arco hasta `destino` (el contador de la barra)
 * y al llegar la barra late. Devuelve la promesa de la llegada (o null si no hay vuelo: foto fuera de la pantalla,
 * «reducir movimiento»…). Va en la capa de arriba (popover) para que se vea encima de la ficha que se cierra.
 */
export function alAgregar(origen: Element | null, destino: HTMLElement, barra: HTMLElement): Promise<void> | null {
  if (!origen || !animable(destino)) return null;
  const c = caja(origen);
  if (!aLaVista(c)) return null;
  const d = caja(destino);
  // si la barra viene subiendo (el primer platillo), se apunta a donde va a quedar
  let corrimiento = 0;
  try { corrimiento = new DOMMatrixReadOnly(getComputedStyle(barra).transform).m42; } catch { /* sin DOMMatrix */ }
  const img = origen.querySelector('img');
  const tam = Math.round(Math.max(44, Math.min(c.w, c.h, 84)));
  const x0 = c.x + c.w / 2, y0 = c.y + c.h / 2;
  const x1 = d.x + d.w / 2, y1 = d.y + d.h / 2 - corrimiento;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const dur = Math.round(Math.min(800, Math.max(560, 420 + dist * 0.4)));
  const final = 24 / tam;

  const vuelo = document.createElement('div');
  vuelo.className = 'vuelo';
  vuelo.setAttribute('aria-hidden', 'true');
  const bola = document.createElement('div');
  bola.className = cargada(img) ? 'vuelo-bola' : 'vuelo-bola vuelo-sin';
  if (cargada(img)) {
    const copia = copiaDe(img, 320);
    copia.style.objectPosition = getComputedStyle(img).objectPosition;
    bola.append(copia);
  }
  vuelo.append(bola);
  Object.assign(vuelo.style, { left: `${x0 - tam / 2}px`, top: `${y0 - tam / 2}px`, width: `${tam}px`, height: `${tam}px` });
  if ('showPopover' in vuelo) vuelo.setAttribute('popover', 'manual');
  document.body.append(vuelo);
  try { (vuelo as HTMLElement & { showPopover?: () => void }).showPopover?.(); } catch { /* sin popover: va encima de la carta */ }

  // en arco: los cuadros siguen una curva (bezier cuadrática con el punto de control arriba de la mitad del
  // camino); arranca con un pequeño salto, acelera, frena un poco al llegar y se funde en el contador
  const cx = dx / 2, cy = Math.min(0, dy) - Math.min(230, 90 + dist * 0.25);
  const ritmo = curva(0.45, 0, 0.4, 1);
  const cuadros: Keyframe[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, u = ritmo(t);
    const x = 2 * (1 - u) * u * cx + u * u * dx;
    const y = 2 * (1 - u) * u * cy + u * u * dy;
    const salto = t < 0.12 ? 0.6 + (t / 0.12) * 0.48 : t < 0.22 ? 1.08 - ((t - 0.12) / 0.1) * 0.08 : 1;
    const e = salto * (1 + (final - 1) * Math.pow(u, 2.2));
    cuadros.push({ transform: `translate(${x}px, ${y}px) scale(${e})`, opacity: t < 0.08 ? t / 0.08 : t > 0.9 ? (1 - t) / 0.1 : 1 });
  }
  const arco = vuelo.animate(cuadros, { duration: dur, easing: 'linear', fill: 'forwards' });
  vuelos.add(arco);
  return arco.finished.then(() => {
    vuelos.delete(arco);
    vuelo.remove();
    // late desde su centro: la barra ya está movida con translate(-50%) (carta.css), que se conserva
    if (animable(barra)) {
      barra.animate([
        { transform: 'translate(-50%, 0) scale(1)' }, { transform: 'translate(-50%, 0) scale(1.045)', offset: 0.4 }, { transform: 'translate(-50%, 0) scale(1)' },
      ], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    }
  }, () => { vuelos.delete(arco); vuelo.remove(); });
}
