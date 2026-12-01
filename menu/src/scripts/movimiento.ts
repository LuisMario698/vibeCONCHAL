/**
 * Movimiento de la carta. app.ts solo llama estas funciones: las animaciones se cambian aquí sin tocar la lógica.
 *
 * - Capas («Mi pedido» y la ficha del platillo): la hoja sube desde abajo y el velo café cae. En la ficha, la foto
 *   que se tocó vuela de la lista a lo alto de la hoja (y de regreso al cerrar), como una tarjeta que se expande:
 *   un marco que se escala con la imagen en contraescala (logica/vuelo.ts), así que nunca se deforma; sus esquinas
 *   pasan de las de la lista a las de la ficha con un fundido entre dos capas (sin animar border-radius); lo blanco
 *   de la ficha va pegado al borde de abajo de la foto. Al regresar llega opaca y exacta a su lugar, y la foto de
 *   la lista toma su lugar en el mismo cuadro. El nombre sube y el precio entra rodando. Cuando la foto aterriza,
 *   el aro azul claro (el trazo de la ostra) se dibuja por su orilla y se queda mientras la ficha está abierta.
 * - Agregar: una miniatura redonda de la foto vuela en arco hasta «Mi pedido»; al llegar, el contador rueda como
 *   odómetro, la barra late y una ola azul claro sale del contador. El total rueda cuando cambia. «+ Agregar» ↔
 *   «− n +» y el fondo bruma del platillo que ya está en el pedido son CSS (global.css y carta.css).
 * - La ola bajo la categoría activa y deslizar para cerrar las hojas.
 * La intro «La fachada» es solo CSS (intro.css) y la decide el <head> (Base.astro).
 *
 * Reglas (para que en iPhone se vea fluido):
 * - Las capas, la foto que vuela, la miniatura y los botones solo animan transform y opacity, con keyframes
 *   precalculadas (20 pasos, easing 'linear') de UNA curva: el resorte de logica/vuelo.ts. Sin clip-path, tamaños ni
 *   sombras animadas: todo corre en el compositor también en Safari (y el hilo principal queda libre).
 *   Única excepción: el aro es un SVG chico; su trazo se dibuja con stroke-dashoffset, como la ola de la intro.
 * - Todo se puede interrumpir y revertir desde donde va: cada capa tiene un solo estado (cerrada, abriendo,
 *   abierta, cerrando) y un solo avance `s` (0 = cerrada, 1 = abierta); un tramo nuevo sale del valor y la velocidad
 *   actuales, con la misma curva y una duración proporcional a lo que falta. Nunca playbackRate negativo.
 * - El primer cuadro sale en el mismo cuadro del toque: las hojas son <dialog> abiertos con show() (aria-modal) y
 *   la página detrás se vuelve inerte un cuadro después de que arranca la animación (showModal recalcula los estilos
 *   de toda la página justo en el toque: en un teléfono lento eran ~30 ms antes del primer cuadro); con el teclado,
 *   de inmediato. Mientras sube, el velo recibe los toques (sin cerrarla: un doble toque no la cierra).
 *   Al cerrar, la hoja se vuelve inerte y deja pasar los toques al instante, y la página se suelta (y el foco
 *   regresa) en cuanto la animación arrancó. Un solo camino en todos los navegadores. El velo es un <div> propio
 *   (no ::backdrop), así se va con la hoja y no se corta.
 * - Nada mueve el diseño, y el texto real (el que leen el lector de pantalla y las pruebas) cambia al instante: lo
 *   que rueda son pseudo-elementos encima.
 * - Con «reducir movimiento» todo es instantáneo; en modo `ligero` (poca memoria o ahorro de datos) la ficha sube
 *   como hoja, sin vuelo de foto; en los dos, el aro aparece ya dibujado.
 */
import { cajaEntre, adentroBase, transformMarco, transformAdentro, enTramo, planear, pasos, type Caja } from './logica/vuelo.ts';

const root = document.documentElement;
const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** ¿El teléfono pide reducir el movimiento? (se consulta cada vez: la persona puede cambiarlo con la carta abierta) */
export function reducido(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Teléfonos con poca memoria o con ahorro de datos (el <head> pone html.ligero): sin efectos caros. */
export const ligero = root.classList.contains('ligero') ||
  (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || nav.connection?.saveData === true;

/** Curva de salida para lo chico (la ola, el salto del contador); las capas usan el resorte. */
const EASE = 'cubic-bezier(.2,.8,.2,1)';
/** Lo que tarda la hoja completa en subir y en bajar (el tramo completo de s; uno parcial dura proporcional). */
const ABRIR = 420;
const CERRAR = 320;

const animable = (el: Element): boolean => !reducido() && typeof (el as HTMLElement).animate === 'function';

/** Vuelve a correr una animación de CSS que ya corrió (por ejemplo el pulso del platillo de la promo). */
export function latir(el: Element, clase: string): void {
  el.classList.remove(clase);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(clase);
}

/* ================= cajas y fotos ================= */
function caja(el: Element): Caja {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
function aLaVista(c: Caja): boolean {
  return c.w > 4 && c.h > 4 && c.y + c.h > 24 && c.y < innerHeight - 24 && c.x + c.w > 0 && c.x < innerWidth;
}
/**
 * Para el vuelo de la foto a la ficha (y de regreso): la foto completa a la vista y sin pasar debajo de las barras
 * fijas (la de categorías, cuando está pegada arriba; «Mi pedido» y la cinta de la demo, abajo). La foto que vuela
 * va en la capa de arriba: si la de la lista estuviera medio tapada, saldría encima de ellas. Si no, sube como hoja.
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
function cargada(img: HTMLImageElement | null | undefined): boolean {
  return !!img && img.complete && img.naturalWidth > 0 && !!(img.currentSrc || img.src);
}
/** El object-position de una foto (--enfoque en el style de su .ph), sin leer estilos calculados. */
function foco(ph: Element): [number, number] {
  const m = /(-?[\d.]+)%\s+(-?[\d.]+)%/.exec((ph as HTMLElement).style?.getPropertyValue('--enfoque') ?? '');
  return m ? [Number(m[1]) / 100, Number(m[2]) / 100] : [0.5, 0.5];
}
/** Una imagen nueva con lo mismo que ya bajó otra (sale de la memoria: ya está decodificada). */
function copiaImg(de: HTMLImageElement): HTMLImageElement {
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  img.src = de.currentSrc || de.src;
  return img;
}
const n2 = (v: number) => Math.round(v * 100) / 100;
const n3 = (v: number) => Math.round(v * 1000) / 1000;
const entre01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Deja listas (compiladas) las cuentas de las capas y el motor de animaciones en un momento libre después de abrir
 * la carta: la primera vez que se toca una foto ya no paga ese arranque.
 */
export function calentar(): void {
  const D: Caja = { x: 0, y: 60, w: 390, h: 292 }, O: Caja = { x: 245, y: 300, w: 129, h: 129 };
  for (const e of pasos()) {
    const R = cajaEntre(O, D, e);
    transformMarco(D, R);
    transformAdentro(D, R, 1.5, [0.5, 0.5]);
  }
  planear(enTramo(0, 1, ABRIR, 0, 100).s, 0, 0.001, CERRAR);
  try {
    const el = document.createElement('div');
    el.animate([{ transform: 'translate(0px, 0px)', opacity: 0 }, { transform: 'translate(0px, 1px)', opacity: 1 }], { duration: 1 }).cancel();
  } catch { /* sin WAAPI */ }
}

/* ================= la página detrás de las hojas ================= */
/**
 * Corre `fn` cuando la animación `a` ya arrancó (en el compositor) y salió un cuadro más: así el trabajo pesado del
 * hilo principal (volver inerte la página, mover el foco) no retrasa el arranque.
 */
function trasArrancar(a: Animation | null | undefined, fn: () => void): void {
  let hecho = false;
  const una = () => { if (!hecho) { hecho = true; fn(); } };
  const luego = () => requestAnimationFrame(() => setTimeout(una, 0));
  if (a) a.ready.then(luego, luego);
  else luego();
  // (sin cuadros, como en una pestaña en segundo plano, no se queda esperando)
  setTimeout(una, 250);
}
/**
 * Lo que hace un <dialog> modal, pero sin el recálculo en el toque: mientras una hoja está abierta (y no se va), lo
 * de afuera queda inerte (ni toques, ni foco, ni lector de pantalla).
 */
function sincronizarInerte(): void {
  const abierta = [...document.querySelectorAll<HTMLDialogElement>('dialog.hoja')].some((d) => d.open && !d.classList.contains('saliendo'));
  for (const el of document.body.children) {
    if (!(el instanceof HTMLElement) || el instanceof HTMLDialogElement || el.tagName === 'SCRIPT' || el.id === 'live' || el.classList.contains('vuelo')) continue;
    if (el.inert !== abierta) el.inert = abierta;
  }
}

/* ================= capas: estado único por <dialog> ================= */
type Estado = 'cerrada' | 'abriendo' | 'abierta' | 'cerrando';
/**
 * La foto que vuela entre la lista y la ficha. Un marco (`el`) que solo se mueve y escala; adentro, dos capas
 * recortadas con la misma imagen en contraescala: `capaLista`, con las esquinas de la foto de la lista, y encima
 * `capaFicha`, con las de la ficha (26 px arriba, rectas abajo). Cerca de la lista se ve la primera; cerca de la
 * ficha, la segunda: las esquinas cambian con un fundido entre dos capas idénticas, sin animar border-radius.
 */
interface Marco {
  el: HTMLElement;
  capaLista: HTMLElement;
  capaFicha: HTMLElement;
  /** la imagen en contraescala de cada capa */
  adentro: HTMLElement[];
  /** la foto de la lista (escondida mientras su copia vuela) */
  lista: Element;
  /** el botón «+ Agregar» montado en la foto: sube encima de la hoja y se desvanece (o aparece) con la foto */
  alzar: HTMLElement[];
  animsBoton: Animation[];
  /** la insignia de la portada: se esconde con la foto y vuelve con un fundido cuando la foto aterriza */
  ocultar: HTMLElement[];
  b: HTMLImageElement | null;
  O: Caja; D: Caja; ar: number; foco: [number, number];
}
interface Tramo { s0: number; s1: number; dur: number; u: number; ref: Animation }
interface Capa {
  estado: Estado;
  /** avance en reposo (o el del dedo al arrastrar): 0 = cerrada, 1 = abierta */
  s: number;
  /** opacidad del velo en reposo o al arrastrar */
  velo: number;
  /** cuánto baja la hoja para salir de la pantalla (px) */
  delta: number;
  tramo: Tramo | null;
  anims: Animation[];
  marco: Marco | null;
  timers: number[];
  /** velocidad del dedo al soltar (px/ms hacia abajo) si se cerró deslizando */
  suelta: number | null;
  /** cuándo empezó a abrirse (performance.now): un toque en el velo justo después no la cierra */
  abrioEn: number;
}
const capas = new WeakMap<HTMLDialogElement, Capa>();
function capaDe(dlg: HTMLDialogElement): Capa {
  let c = capas.get(dlg);
  if (!c) {
    c = { estado: 'cerrada', s: 0, velo: 0, delta: 0, tramo: null, anims: [], marco: null, timers: [], suelta: null, abrioEn: 0 };
    capas.set(dlg, c);
  }
  return c;
}
/**
 * ¿La capa apenas se está abriendo? (sube, o abrió hace menos de 300 ms). Un segundo toque (doble toque en la foto)
 * cae en el velo: no debe cerrarla.
 */
export function recienAbierta(dlg: HTMLDialogElement): boolean {
  const c = capaDe(dlg);
  return c.estado === 'abriendo' || performance.now() - c.abrioEn < 300;
}
/** Las piezas de una hoja: lo que sube y baja (la hoja blanca y la ✕ de la ficha) y el velo. */
function piezas(dlg: HTMLDialogElement): { hoja: HTMLElement[]; velo: HTMLElement | null; media: HTMLElement | null } {
  return {
    hoja: [...dlg.querySelectorAll<HTMLElement>(':scope > .hoja-in, :scope > .ficha-cerrar')],
    velo: dlg.querySelector<HTMLElement>(':scope > .velo'),
    media: dlg.querySelector<HTMLElement>('#fichaMedia'),
  };
}
/** Dónde va la capa ahora: el avance y su velocidad (por ms). */
function ahora(c: Capa): { s: number; v: number } {
  const tr = c.tramo;
  if (!tr) return { s: c.s, v: 0 };
  const t = Number(tr.ref.currentTime ?? 0);
  return enTramo(tr.s0, tr.s1, tr.dur, tr.u, Number.isFinite(t) ? t : 0);
}
function opacidad(el: Element | null, siNo: number, c: Capa): number {
  if (!el || !c.tramo) return siNo;
  const v = Number.parseFloat(getComputedStyle(el).opacity);
  return Number.isFinite(v) ? v : siNo;
}
/** Traslado y opacidad de una pieza. */
interface Pose { x: number; y: number; o: number }
/** El traslado y la opacidad calculados de una pieza (lo que se ve en este cuadro). */
function leerPose(el: Element, siNo: Pose): Pose {
  const cs = getComputedStyle(el);
  const m = /matrix(3d)?\(([^)]+)\)/.exec(cs.transform);
  const v = m?.[2]?.split(',').map(Number) ?? [];
  const x = m ? Number(m[1] ? v[12] : v[4]) : 0;
  const y = m ? Number(m[1] ? v[13] : v[5]) : 0;
  const o = Number.parseFloat(cs.opacity);
  return { x: Number.isFinite(x) ? x : siNo.x, y: Number.isFinite(y) ? y : siNo.y, o: Number.isFinite(o) ? o : siNo.o };
}
/** Cómo se ve una pieza ahora mismo si hay un tramo corriendo; si no, `siNo` (donde está en reposo). */
function pose(el: Element | undefined, c: Capa, siNo: Pose): Pose {
  return el && c.tramo ? leerPose(el, siNo) : siNo;
}
function soltarTimers(c: Capa): void {
  c.timers.forEach((t) => clearTimeout(t));
  c.timers = [];
}
function cancelar(c: Capa): void {
  c.anims.forEach((a) => a.cancel());
  c.anims = [];
  c.tramo = null;
  soltarTimers(c);
}
function capaVa(lista: HTMLElement[], va: boolean): void {
  lista.forEach((el) => { el.style.willChange = va ? 'transform' : ''; });
}

/*
 * Las curvas de la foto compartida, todas en función del avance s (0 = en la lista, 1 = en la ficha): así abrir,
 * cerrar y cualquier interrupción pasan por los mismos valores, sin saltos.
 * - capaFicha aparece en la primera mitad del camino (encima de capaLista, que sigue opaca: nunca se transparenta
 *   el centro de la foto) y capaLista se va cuando capaFicha ya la tapa (solo se notan sus esquinas).
 * - La hoja blanca se pega al borde de abajo de la foto (como una tarjeta que se expande) y aparece con un fundido
 *   rápido.
 * - El botón «+ Agregar» se desvanece cuando la foto despega (y aparece cuando aterriza, encima de ella).
 * - La ✕ aparece cuando la foto ya creció.
 */
const opFicha = (s: number) => entre01(s / 0.5);
const opLista = (s: number) => entre01((0.9 - s) / 0.4);
/* (la hoja aparece apenas despega la foto y se va apenas empieza a regresar, en ~3 cuadros: lo blanco y la carta
   nunca se ven encimados más que eso; por eso es la única curva distinta al abrir y al cerrar) */
const opHojaAbre = (s: number) => entre01((s - 0.04) / 0.3);
const opHojaCierra = (s: number) => entre01((s - 0.55) / 0.4);
const opBoton = (s: number) => entre01(1 - s / 0.4);
const opCerrar = (s: number) => entre01((s - 0.3) / 0.45);

/**
 * Los pasos de una pieza que va de `p0` (como se ve ahora) a lo que dice `f` en cada avance. La diferencia del
 * principio (si la interrumpieron a medio camino de otra curva) se reparte con el mismo resorte: nunca brinca. La
 * de opacidad se reparte en el primer tercio (`resta`): una hoja a medio fundir no se queda encimada en la carta.
 */
const resta = (e: number) => Math.max(0, 1 - e / 0.35);
function cuadrosPose(f: (s: number) => Pose, p0: Pose, s: number, S: number[], es: number[], conOpacidad: boolean): Keyframe[] {
  const f0 = f(s);
  const dx = p0.x - f0.x, dy = p0.y - f0.y, d0 = p0.o - f0.o;
  return S.map((z, i) => {
    const r = 1 - (es[i] ?? 1);
    const p = f(z);
    const k: Keyframe = { transform: `translate(${n2(p.x + dx * r)}px, ${n2(p.y + dy * r)}px)` };
    if (conOpacidad) k.opacity = n3(entre01(p.o + d0 * resta(es[i] ?? 1)));
    return k;
  });
}
/** Lo mismo para una opacidad sola. */
function cuadrosOpacidad(f: (s: number) => number, o0: number, s: number, S: number[], es: number[]): Keyframe[] {
  const d0 = o0 - f(s);
  return S.map((z, i) => ({ opacity: n3(entre01(f(z) + d0 * resta(es[i] ?? 1))) }));
}

/**
 * Mueve la capa de donde va hasta `s1` (1 = abierta, 0 = cerrada) con el resorte. Todas las piezas usan los
 * mismos pasos: van exactamente juntas. `v`: velocidad inicial en unidades de s por ms (si no, la que llevaba).
 * Devuelve true cuando llega (false si otro tramo la interrumpió).
 */
function mover(dlg: HTMLDialogElement, c: Capa, s1: number, base: number, v?: number): Promise<boolean> {
  const actual = ahora(c);
  const s = actual.s;
  const { hoja, velo } = piezas(dlg);
  const mk = c.marco;
  // con la foto volando, la ✕ va montada en la esquina de la foto; si no, con la hoja
  const x = dlg.querySelector<HTMLElement>(':scope > .ficha-cerrar');
  const fondoD = mk ? mk.D.y + mk.D.h : 0;
  const opHoja = s1 < 0.5 ? opHojaCierra : opHojaAbre;
  const fHoja = (z: number): Pose => {
    if (!mk) return { x: 0, y: (1 - z) * c.delta, o: 1 };
    const R = cajaEntre(mk.O, mk.D, z);
    return { x: 0, y: Math.max(0, R.y + R.h - fondoD), o: opHoja(z) };
  };
  const fCerrar = (z: number): Pose => {
    if (!mk) return { x: 0, y: (1 - z) * c.delta, o: 1 };
    const R = cajaEntre(mk.O, mk.D, z);
    return { x: R.x + R.w - mk.D.x - mk.D.w, y: R.y - mk.D.y, o: opCerrar(z) };
  };
  // los valores actuales, antes de cancelar lo que corre
  const o0 = opacidad(velo, c.velo, c);
  const poses = hoja.map((el) => pose(el, c, (el === x ? fCerrar : fHoja)(s)));
  const a0 = mk ? opacidad(mk.capaLista, opLista(s), c) : 1;
  const b0 = mk ? opacidad(mk.capaFicha, opFicha(s), c) : 1;
  const k0 = mk?.alzar[0] && mk.animsBoton.length ? opacidad(mk.alzar[0], opBoton(s), c) : opBoton(s);
  cancelar(c);
  hoja.forEach((el) => { el.style.transform = ''; });
  if (velo) velo.style.opacity = '';
  const { dur, u } = planear(s, s1, v ?? actual.v, base);
  const es = pasos(u);
  const S = es.map((e) => entre01(s + (s1 - s) * e));
  const cerrando = s1 < 0.5;
  const op: KeyframeAnimationOptions = { duration: Math.max(1, dur), easing: 'linear', fill: 'both' };
  const anims: Animation[] = [];
  hoja.forEach((el, i) => {
    const f = el === x ? fCerrar : fHoja;
    const p0 = poses[i] ?? f(s);
    // (opacidad solo si cambia: «Mi pedido» y la hoja sin foto solo se trasladan)
    const conOpacidad = !!mk || Math.abs(p0.o - 1) > 0.001;
    anims.push(el.animate(cuadrosPose(f, p0, s, S, es, conOpacidad), op));
  });
  const oFin = cerrando ? 0 : 1;
  if (velo) anims.push(velo.animate(es.map((e) => ({ opacity: n3(o0 + (oFin - o0) * e) })), op));
  const capasVan = [...hoja];
  if (mk) {
    const kM: Keyframe[] = [], kA: Keyframe[] = [];
    S.forEach((z) => {
      const R = cajaEntre(mk.O, mk.D, z);
      kM.push({ transform: transformMarco(mk.D, R) });
      kA.push({ transform: transformAdentro(mk.D, R, mk.ar, mk.foco) });
    });
    anims.push(mk.el.animate(kM, op));
    mk.adentro.forEach((a) => { anims.push(a.animate(kA, op)); capasVan.push(a); });
    anims.push(mk.capaLista.animate(cuadrosOpacidad(opLista, a0, s, S, es), op));
    anims.push(mk.capaFicha.animate(cuadrosOpacidad(opFicha, b0, s, S, es), op));
    esconderLista(mk);
    const kK = cuadrosOpacidad(opBoton, k0, s, S, es);
    mk.animsBoton = mk.alzar.map((el) => el.animate(kK, op));
    anims.push(...mk.animsBoton);
    capasVan.push(mk.el);
  }
  capaVa(capasVan, true);
  c.anims = anims;
  const ref = anims[0];
  c.tramo = ref ? { s0: s, s1, dur: Math.max(1, dur), u, ref } : null;
  const tramo = c.tramo;
  return Promise.all(anims.map((a) => a.finished)).then(
    () => {
      if (c.tramo !== tramo) return false;
      capaVa(capasVan, false);
      return true;
    },
    () => { capaVa(capasVan, false); return false; },
  );
}

/** Mientras la copia vuela: la foto de la lista y su insignia se esconden y el botón sube encima de la hoja. */
function esconderLista(mk: Marco): void {
  mk.lista.classList.add('oculta');
  mk.ocultar.forEach((el) => el.classList.add('oculta'));
  mk.alzar.forEach((el) => el.classList.add('alza'));
}
/** La foto de la lista vuelve a su lugar (en el mismo cuadro en que se quita la copia); la insignia, con un fundido. */
function soltarLista(mk: Marco): void {
  mk.lista.classList.remove('oculta');
  mk.animsBoton.forEach((a) => a.cancel());
  mk.animsBoton = [];
  mk.alzar.forEach((el) => el.classList.remove('alza'));
  mk.ocultar.forEach((el) => {
    if (!el.classList.contains('oculta')) return;
    el.classList.remove('oculta');
    if (animable(el)) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  });
}

/**
 * Quita el marco que vuela y devuelve la foto de la lista a su lugar. `desvanecer` (cuando la hoja ya no va a la
 * lista sino que baja sola): la copia se queda donde iba, pasa debajo de la hoja y se funde en 90 ms.
 */
function quitarMarco(c: Capa, desvanecer: boolean): void {
  const mk = c.marco;
  if (!mk) return;
  c.marco = null;
  soltarLista(mk);
  if (desvanecer && animable(mk.el)) {
    // (cancelar sus animaciones la dejaría en su caja final: se fija donde va antes de fundirla)
    const fijar = [mk.el, mk.capaLista, mk.capaFicha, ...mk.adentro];
    const vistos = fijar.map((el) => { const cs = getComputedStyle(el); return { t: cs.transform, o: cs.opacity }; });
    fijar.forEach((el, i) => {
      el.getAnimations().forEach((a) => a.cancel());
      const visto = vistos[i];
      if (visto) { el.style.transform = visto.t === 'none' ? '' : visto.t; el.style.opacity = visto.o; }
    });
    mk.el.classList.add('sale');
    const quitar = () => mk.el.remove();
    mk.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'linear', fill: 'forwards' }).finished.then(quitar, quitar);
  } else {
    mk.el.remove();
  }
}

/** Las copias que terminan su regreso a la lista por su cuenta (se abrió otro platillo mientras regresaban). */
const siguen = new Map<Element, () => void>();
/**
 * Se tocó otro platillo mientras esta foto regresaba a la lista: la copia sigue sola su camino (es el mismo
 * resorte, ya casi llega), debajo de la hoja nueva, y al llegar se quita y la foto de la lista aparece en el mismo
 * cuadro. Nunca se ven dos fotos ni una copia encima de la ficha nueva.
 */
function dejarQueLlegue(c: Capa, mk: Marco): void {
  c.marco = null;
  const suyas = new Set<Animation>([mk.el, mk.capaLista, mk.capaFicha, ...mk.adentro].flatMap((el) => el.getAnimations()).concat(mk.animsBoton));
  c.anims = c.anims.filter((a) => !suyas.has(a));
  mk.el.classList.add('sale');
  const fin = () => {
    if (siguen.get(mk.lista) !== fin) return;
    siguen.delete(mk.lista);
    soltarLista(mk);
    mk.el.remove();
  };
  siguen.set(mk.lista, fin);
  const a = mk.el.getAnimations()[0];
  if (a) a.finished.then(fin, fin);
  else fin();
}

/**
 * Los radios de las esquinas de la foto de la lista, en px (arriba izq., arriba der., abajo der., abajo izq.). Si
 * la foto no los tiene pero su caja la recorta en esa esquina (la portada), los de la caja.
 */
function radios(lista: Element, O: Caja): number[] {
  const px = (v: string) => {
    const n = Number.parseFloat(v) || 0;
    return v.trim().endsWith('%') ? (n / 100) * Math.min(O.w, O.h) : n;
  };
  const de = (cs: CSSStyleDeclaration) => [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(px);
  const r = de(getComputedStyle(lista));
  const p = lista.parentElement;
  if (p && r.some((v) => v === 0)) {
    const pc = getComputedStyle(p);
    if (pc.overflow !== 'visible') {
      const P = caja(p);
      const pr = de(pc);
      const junto = (a: number, b: number) => Math.abs(a - b) < 1;
      const esq = [
        junto(O.x, P.x) && junto(O.y, P.y), junto(O.x + O.w, P.x + P.w) && junto(O.y, P.y),
        junto(O.x + O.w, P.x + P.w) && junto(O.y + O.h, P.y + P.h), junto(O.x, P.x) && junto(O.y + O.h, P.y + P.h),
      ];
      esq.forEach((si, i) => { if (si && r[i] === 0) r[i] = pr[i] ?? 0; });
    }
  }
  return r;
}

/** Lo que va encima de la foto de la lista: el botón montado en su borde y la insignia de la portada. */
function encimaDe(lista: Element): { alzar: HTMLElement[]; ocultar: HTMLElement[] } {
  const p = lista.parentElement;
  return {
    alzar: p ? [...p.querySelectorAll<HTMLElement>(':scope > .ctl')] : [],
    ocultar: p ? [...p.querySelectorAll<HTMLElement>(':scope > .badge')] : [],
  };
}

/** El marco que vuela entre la foto de la lista (`lista`, en `O`) y la de la ficha (en `D`). */
function crearMarco(dlg: HTMLDialogElement, lista: Element, imgA: HTMLImageElement, O: Caja, D: Caja): Marco {
  // (si su copia anterior seguía regresando sola, se termina ya)
  siguen.get(lista)?.();
  const ar = imgA.naturalWidth / imgA.naturalHeight || D.w / D.h;
  const f = foco(lista);
  const el = document.createElement('div');
  el.className = 'foto-vuela';
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { left: `${D.x}px`, top: `${D.y}px`, width: `${D.w}px`, height: `${D.h}px` });
  const base = adentroBase(D, ar, f);
  const capa = (clase: string): [HTMLElement, HTMLElement] => {
    const k = document.createElement('div');
    k.className = `fv-capa ${clase}`;
    const adentro = document.createElement('div');
    adentro.className = 'fv-in';
    Object.assign(adentro.style, { left: `${base.x}px`, top: `${base.y}px`, width: `${base.w}px`, height: `${base.h}px` });
    adentro.append(copiaImg(imgA));
    k.append(adentro);
    el.append(k);
    return [k, adentro];
  };
  const [capaLista, inLista] = capa('fv-lista');
  const [capaFicha, inFicha] = capa('fv-ficha');
  // las esquinas de la lista, en las unidades del marco (que en la lista va escalado a O): ahí se ven exactas
  const r = radios(lista, O);
  const kx = D.w / Math.max(1, O.w), ky = D.h / Math.max(1, O.h);
  capaLista.style.borderRadius = `${r.map((v) => `${n2(v * kx)}px`).join(' ')} / ${r.map((v) => `${n2(v * ky)}px`).join(' ')}`;
  dlg.append(el);
  return { el, capaLista, capaFicha, adentro: [inLista, inFicha], lista, ...encimaDe(lista), animsBoton: [], b: null, O, D, ar, foco: f };
}

/**
 * La foto grande de la ficha dentro del marco (en la capa de la ficha): si ya está lista, vuela ella (nítida)
 * desde el primer cuadro; si no, vuela la de la lista y la grande entra con un fundido en cuanto se decodifica
 * (aunque sea en pleno vuelo).
 */
function ponerGrande(c: Capa, mk: Marco, ph: HTMLElement): void {
  const big = ph.querySelector<HTMLImageElement>('picture img');
  const adentro = mk.adentro[1];
  if (!big || !adentro) return;
  const poner = (fundido: boolean) => {
    if (c.marco !== mk || mk.b) return;
    const b = copiaImg(big);
    mk.b = b;
    adentro.append(b);
    if (fundido && animable(b)) c.anims.push(b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' }));
  };
  if (cargada(big) && (big.dataset['decod'] === '1' || big.classList.contains('ok'))) { poner(false); return; }
  const decodificar = () => { copiaImg(big).decode().then(() => poner(true), () => undefined); };
  if (cargada(big)) decodificar();
  else big.addEventListener('load', decodificar, { once: true });
}


/** La foto de la lista va también debajo de la grande en la ficha: si la grande tarda, nunca se ve el borroso. */
function ponerRespaldo(ph: HTMLElement, img: HTMLImageElement): void {
  const src = img.currentSrc || img.src;
  let a = ph.querySelector<HTMLImageElement>(':scope > img.ph-a');
  if (a?.getAttribute('src') === src) return;
  if (!a) {
    a = document.createElement('img');
    a.className = 'ph-a';
    a.alt = '';
    a.draggable = false;
    a.setAttribute('aria-hidden', 'true');
    ph.prepend(a);
  }
  a.src = src;
}

/** La caja de la foto de la ficha con la hoja en reposo (la hoja puede venir a medio camino, trasladada). */
function cajaEnReposo(ph: Element, hojaIn: Element | undefined, c: Capa): Caja {
  const D = caja(ph);
  const y = hojaIn && (c.tramo || (hojaIn as HTMLElement).style.transform) ? leerPose(hojaIn, { x: 0, y: 0, o: 1 }).y : 0;
  return { ...D, y: D.y - y };
}

/**
 * Abre un <dialog> modal. Las hojas suben desde abajo con el velo; la ficha, con la foto compartida si `origen`
 * (la foto que se tocó) está a la vista. Si la capa se estaba cerrando, regresa desde donde va.
 */
export function abrirCapa(dlg: HTMLDialogElement, origen?: Element | null): void {
  const c = capaDe(dlg);
  if (!dlg.classList.contains('hoja')) {
    // la vista del mesero: pantalla completa con un fundido (capas.css)
    if (!dlg.open) dlg.showModal();
    if (!animable(dlg)) { dlg.classList.add('open'); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('open')));
    return;
  }
  const volviendo = c.estado === 'cerrando';
  const esFicha = dlg.id === 'ficha';
  // lecturas de la carta (antes de escribir nada)
  const img = origen?.querySelector<HTMLImageElement>('img:not(.ph-a)') ?? null;
  const conFoto = !!origen?.classList.contains('ph') && cargada(img);
  const O = origen && conFoto ? caja(origen) : null;
  const libre = !!O && despejada(O);
  // si se estaba cerrando hacia otra foto (se tocó otro platillo): esa copia termina sola su regreso, debajo de la
  // hoja, y la ficha nueva abre desde el principio con su propia foto (el velo sigue desde donde iba)
  const otro = !!c.marco && c.marco.lista !== origen;
  if (otro && c.marco) {
    const velo = dlg.querySelector(':scope > .velo');
    const ov = opacidad(velo, c.velo, c);
    dejarQueLlegue(c, c.marco);
    cancelar(c);
    Object.assign(c, { s: 0, velo: ov });
  }
  // (si se estaba yendo, vuelve a recibir toques)
  dlg.classList.remove('saliendo');
  dlg.inert = false;
  if (!dlg.open) dlg.show();
  dlg.classList.add('open');
  c.abrioEn = performance.now();
  const { hoja, media } = piezas(dlg);
  const ph = media?.querySelector<HTMLElement>(':scope > .ph') ?? null;
  if (esFicha && ph && conFoto && img) ponerRespaldo(ph, img);
  if (!animable(dlg) || !hoja[0]) {
    cancelar(c);
    quitarMarco(c, false);
    ph?.classList.remove('espera');
    Object.assign(c, { estado: 'abierta', s: 1, velo: 1 });
    sincronizarInerte();
    if (esFicha && media) aro(media, 0);
    return;
  }
  // (de la caja del <dialog>, que nunca se transforma: la hoja puede venir a medio camino)
  c.delta = Math.max(0, innerHeight - dlg.getBoundingClientRect().top);
  c.suelta = null;
  if (!volviendo) { c.s = 0; c.velo = 0; }
  // la foto vuela solo desde una foto despejada, y si se reabre a medio cierre, solo si es la misma que regresaba
  if (esFicha && ph && conFoto && img && origen && O && libre && !ligero && !c.marco && (!volviendo || c.s < 0.02)) {
    c.marco = crearMarco(dlg, origen, img, O, cajaEnReposo(ph, hoja[0], c));
    ponerGrande(c, c.marco, ph);
  }
  if (c.marco) ph?.classList.add('espera');
  else ph?.classList.remove('espera');
  c.estado = 'abriendo';
  if ((!volviendo || otro) && esFicha) entrarContenido(dlg);
  void mover(dlg, c, 1, ABRIR).then((ok) => { if (ok) aterrizar(dlg, c); });
  // lo de afuera queda inerte (ni foco ni lector de pantalla) en cuanto arrancó la animación, no al aterrizar; si se
  // abrió con el teclado (sin .por-toque, app.ts), de inmediato: el siguiente Tab ya no puede salir de la hoja
  if (dlg.classList.contains('por-toque')) trasArrancar(c.tramo?.ref, sincronizarInerte);
  else sincronizarInerte();
}

/** La ficha llegó: la foto de la ficha toma el lugar del marco en el mismo cuadro y la de la lista vuelve. */
function aterrizar(dlg: HTMLDialogElement, c: Capa): void {
  const { media } = piezas(dlg);
  const ph = media?.querySelector(':scope > .ph');
  const conMarco = !!c.marco;
  ph?.classList.remove('espera');
  quitarMarco(c, false);
  cancelar(c);
  Object.assign(c, { estado: 'abierta', s: 1, velo: 1 });
  sincronizarInerte();
  // (después de un vuelo, 40 ms tras quitar la foto que voló; si subió como hoja, 120 ms después de llegar)
  if (media && dlg.id === 'ficha') aro(media, conMarco ? 40 : 120);
}

/**
 * Lo de adentro de la ficha acompaña a la hoja (nunca una hoja vacía): el nombre y su traducción suben juntos un
 * poco (nunca se enciman), y el precio entra rodando cuando la hoja ya casi llegó (se arma en el cuadro siguiente,
 * fuera del toque).
 */
function entrarContenido(dlg: HTMLDialogElement): void {
  const es = pasos();
  const k = es.map((e) => ({ transform: `translate(0px, ${n2((1 - e) * 10)}px)`, opacity: n3(Math.min(1, e * 1.4)) }));
  for (const el of dlg.querySelectorAll<HTMLElement>('#fichaTitulo .ficha-h-in, .ficha-otro')) {
    el.animate(k, { duration: 440, delay: 60, easing: 'linear', fill: 'backwards' });
  }
  const precio = dlg.querySelector<HTMLElement>('#fichaPrecio');
  if (precio) precioRodando(precio, 160);
}

/* ================= el aro de la ficha ================= */
/**
 * El aro azul claro (el trazo de la ostra) por la orilla de la foto de la ficha (o del bloque de madera si no tiene
 * foto). Sale cuando la foto aterriza, `retraso` ms después: dos mitades que nacen juntas arriba al centro (bajo la
 * agarradera), bajan por las esquinas redondas de la hoja y se encuentran abajo al centro, en 760 ms. Luego se queda
 * (.fijo, sin animaciones vivas) mientras la ficha está abierta, esté o no en el pedido; es hijo de .ficha-media,
 * así que se mueve con el scroll y con la hoja. Si la pantalla cambia de tamaño, se vuelve a trazar sin animar.
 * El aro es un SVG chico; su trazo se dibuja con stroke-dashoffset, como la ola de la intro (única excepción a
 * transform/opacity). Con «reducir movimiento» y en modo ligero aparece ya dibujado.
 */
const NS = 'http://www.w3.org/2000/svg';
const ARO_DIBUJO = 760;
/** Lo que vigila el tamaño de la foto mientras el aro está puesto (se suelta al quitarlo). */
let aroVigia: { svg: SVGSVGElement; soltar: () => void } | null = null;
function soltarVigia(svg?: Element): void {
  if (!aroVigia || (svg && aroVigia.svg !== svg)) return;
  aroVigia.soltar();
  aroVigia = null;
}
/** La caja que rodea el aro: la foto de la ficha o, sin foto, el bloque de madera. */
function cajaAro(media: HTMLElement): HTMLElement | null {
  return media.querySelector<HTMLElement>(':scope > .ph, :scope > .ficha-sin');
}
/**
 * Las dos mitades del aro (izquierda y derecha) para una foto de w × h: a 4 px de la orilla, radio 22 (26 − 4).
 * `e`: cuánto pasa cada mitad del centro. Las líneas (opacas) se enciman 1.5 px en las costuras para que el suavizado
 * no deje una rendija; los filos (translúcidos) se tocan justo, sin encimarse (si no, quedaría un punto oscuro).
 */
function mitadesAro(w: number, h: number, e: number): string[] {
  const m = 4, r = 22, c = w / 2, H = n2(h - m), W = n2(w - m), izq = n2(c + e), der = n2(c - e);
  return [
    `M${izq} ${m}H${r + m}A${r} ${r} 0 0 0 ${m} ${r + m}V${H}H${izq}`,
    `M${der} ${m}H${n2(w - r - m)}A${r} ${r} 0 0 1 ${W} ${r + m}V${H}H${der}`,
  ];
}
/** Pone el tamaño del <svg> y el trazo de sus cuatro <path>. */
function trazarAro(svg: SVGSVGElement, w: number, h: number): void {
  svg.setAttribute('width', String(n2(w)));
  svg.setAttribute('height', String(n2(h)));
  svg.setAttribute('viewBox', `0 0 ${n2(w)} ${n2(h)}`);
  const filo = mitadesAro(w, h, 0), linea = mitadesAro(w, h, 0.75);
  svg.querySelectorAll('path').forEach((t, i) => t.setAttribute('d', (i < 2 ? filo : linea)[i % 2] ?? ''));
}
/** Quita el aro de la ficha de inmediato (sin desvanecer). */
function quitarAro(media: Element | null | undefined): void {
  media?.querySelectorAll(':scope > .aro').forEach((a) => { soltarVigia(a); a.remove(); });
}
function aro(media: HTMLElement, retraso: number): void {
  // (si ya está puesto, como al regresar la ficha a su lugar tras deslizarla un poco, se queda como está)
  if (media.querySelector(':scope > .aro:not(.apagando)')) return;
  quitarAro(media);
  const base = cajaAro(media);
  if (!base) return;
  const { width: w, height: h } = base.getBoundingClientRect();
  if (w < 40 || h < 40) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'aro');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  // primero los dos filos (debajo) y luego las dos líneas
  for (let i = 0; i < 4; i++) {
    const t = document.createElementNS(NS, 'path');
    t.setAttribute('class', i < 2 ? 'aro-filo' : 'aro-linea');
    t.setAttribute('pathLength', '1');
    svg.append(t);
  }
  trazarAro(svg, w, h);
  media.insertBefore(svg, media.querySelector(':scope > .grab'));
  // si cambia el tamaño de la foto (giro del teléfono, otra ventana): se vuelve a trazar, ya dibujado
  let tam = `${n2(w)}x${n2(h)}`;
  const ajustar = () => {
    const r = base.getBoundingClientRect();
    if (`${n2(r.width)}x${n2(r.height)}` === tam || r.width < 40 || r.height < 40) return;
    tam = `${n2(r.width)}x${n2(r.height)}`;
    fijarAro(svg);
    trazarAro(svg, r.width, r.height);
  };
  soltarVigia();
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(ajustar);
    ro.observe(base);
    aroVigia = { svg, soltar: () => ro.disconnect() };
  } else {
    addEventListener('resize', ajustar);
    aroVigia = { svg, soltar: () => removeEventListener('resize', ajustar) };
  }
  if (!animable(svg) || ligero) { svg.classList.add('fijo'); return; }
  const anims = [...svg.querySelectorAll('path')].map((t) =>
    t.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ARO_DIBUJO, delay: retraso, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both' }));
  // ya dibujado: queda estático, sin animaciones vivas
  anims[0]?.finished.then(() => { if (svg.isConnected && !svg.classList.contains('apagando')) fijarAro(svg); }, () => undefined);
}
/** El aro queda dibujado completo y sin animaciones. */
function fijarAro(svg: Element): void {
  svg.classList.add('fijo');
  svg.querySelectorAll('path').forEach((t) => t.getAnimations().forEach((a) => a.cancel()));
}
/**
 * Al cerrar (o interrumpir) la ficha, antes de que la foto salga: el trazo se queda donde iba y el aro se desvanece
 * en 120 ms. Nunca viaja con la foto que regresa.
 */
function apagarAro(dlg: HTMLDialogElement): void {
  const media = dlg.querySelector<HTMLElement>('#fichaMedia');
  const a = media?.querySelector<SVGSVGElement>(':scope > .aro:not(.apagando)');
  if (!media || !a) { quitarAro(media); return; }
  soltarVigia(a);
  const o = Number.parseFloat(getComputedStyle(a).opacity);
  a.querySelectorAll('path').forEach((t) => t.getAnimations().forEach((x) => {
    try { x.commitStyles(); } catch { /* sin estilos que fijar */ }
    x.cancel();
  }));
  a.getAnimations().forEach((x) => x.cancel());
  if (!(o > 0.02) || !animable(a)) { a.remove(); return; }
  a.classList.add('apagando');
  const quitar = () => a.remove();
  a.animate([{ opacity: n3(o) }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' }).finished.then(quitar, quitar);
}

/**
 * Cierra un <dialog> con su movimiento y llama `despues` en cuanto ya se puede devolver el foco (al empezar).
 * La ficha regresa la foto a su lugar (`destino`, la foto de la lista) si está a la vista y la ficha está hasta
 * arriba; si se cerró deslizándola, o porque se agregó el platillo (`data-salida="agregar"`), baja como hoja.
 * Si se cierra mientras todavía abre, regresa desde donde va. `instantaneo`: sin animación (el sistema ya animó,
 * como el gesto de Atrás de iOS).
 */
export function cerrarCapa(dlg: HTMLDialogElement, despues: () => void, destino?: Element | null, instantaneo = false): void {
  const c = capaDe(dlg);
  if (!dlg.classList.contains('hoja')) {
    // la vista del mesero: se desvanece (capas.css) y luego se cierra
    dlg.classList.remove('open');
    if (!animable(dlg) || instantaneo) { if (dlg.open) dlg.close(); despues(); return; }
    window.setTimeout(() => { if (!dlg.classList.contains('open') && dlg.open) dlg.close(); despues(); }, 220);
    return;
  }
  const salida = dlg.dataset['salida'];
  delete dlg.dataset['salida'];
  const esFicha = dlg.id === 'ficha';
  const anima = animable(dlg) && !instantaneo && c.estado !== 'cerrada';
  // lecturas primero
  const { media } = piezas(dlg);
  const ph = media?.querySelector<HTMLElement>(':scope > .ph') ?? null;
  const big = ph?.querySelector<HTMLImageElement>('picture img') ?? null;
  const lista = destino?.classList.contains('ph') ? destino : null;
  const imgLista = lista?.querySelector<HTMLImageElement>('img:not(.ph-a)') ?? null;
  const arrastrada = c.suelta !== null;
  const scroll = dlg.querySelector('.ficha-scroll');
  let regreso = false;
  let O: Caja | null = null, D: Caja | null = null;
  if (anima && esFicha && salida !== 'agregar' && !arrastrada && !ligero && lista && cargada(imgLista) && ph) {
    if (c.marco && c.marco.lista === lista) regreso = true;
    else if (!c.marco && c.estado === 'abierta' && (scroll?.scrollTop ?? 0) < 4) {
      O = caja(lista);
      D = caja(ph);
      regreso = despejada(O) && aLaVista(D);
    }
  }
  if (!anima) { terminar(dlg, c); despues(); return; }
  // la hoja ya no recibe toques ni foco mientras termina de irse; la página se suelta (y el foco regresa) en cuanto
  // sale el primer cuadro del cierre
  dlg.classList.remove('open');
  dlg.classList.add('saliendo');
  dlg.inert = true;
  const soltar = () => {
    if (c.estado !== 'cerrando' && c.estado !== 'cerrada') return;
    sincronizarInerte();
    despues();
  };
  // el aro nunca viaja con la foto: si la foto regresa volando, se quita en el mismo cuadro en que aparece la copia
  // (que lo tapa); desvanecido, se vería un anillo vacío en el aire mientras la copia se encoge. Sin vuelo (la hoja
  // baja, se desliza o se agregó), se desvanece en 120 ms mientras baja con la hoja.
  if (regreso && lista && imgLista && ph) quitarAro(media);
  else apagarAro(dlg);
  if (regreso && lista && imgLista && ph) {
    if (!c.marco && O && D) {
      c.marco = crearMarco(dlg, lista, imgLista, O, D);
      // (la grande ya se ve en la ficha: vuela ella, nítida, y la de la lista aparece debajo al acercarse)
      if (big?.classList.contains('ok')) ponerGrande(c, c.marco, ph);
    }
    ph.classList.add('espera');
  } else if (c.marco) {
    // la hoja baja sola: la copia (si seguía volando) se funde y la foto de la lista ya está en su lugar
    quitarMarco(c, true);
    ph?.classList.remove('espera');
  }
  const v = c.suelta !== null && c.delta > 0 ? -c.suelta / c.delta : undefined;
  c.estado = 'cerrando';
  void mover(dlg, c, 0, CERRAR, v).then((ok) => { if (ok) terminar(dlg, c); });
  trasArrancar(c.tramo?.ref, soltar);
}

/**
 * La capa terminó de irse: se cierra de verdad y no queda nada (copias, fotos escondidas, estilos en línea). Si la
 * foto regresó a la lista, la copia llegó opaca y exacta a su caja: se quita y la de la lista aparece en el mismo
 * cuadro (nunca se ven dos).
 */
function terminar(dlg: HTMLDialogElement, c: Capa): void {
  quitarMarco(c, false);
  cancelar(c);
  const { hoja, velo, media } = piezas(dlg);
  hoja.forEach((el) => { el.style.transform = ''; el.style.willChange = ''; });
  if (velo) velo.style.opacity = '';
  media?.querySelector(':scope > .ph')?.classList.remove('espera');
  quitarAro(media);
  dlg.classList.remove('open', 'saliendo');
  if (dlg.open) dlg.close();
  dlg.inert = false;
  Object.assign(c, { estado: 'cerrada', s: 0, velo: 0, suelta: null });
  sincronizarInerte();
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
 * soltar; hacia abajo, con la ficha hasta arriba, arrastra la hoja (el velo se aclara con ella) y la cierra si baja
 * lo suficiente o se suelta con impulso; si no, regresa con el resorte desde donde quedó.
 */
export function deslizarParaCerrar(dlg: HTMLDialogElement, alCerrar: () => void): void {
  let y0: number | null = null;
  let base = 0;
  let dy = 0;
  let puntero = -1;
  let modo: 'cerrar' | 'scroll' | null = null;
  let sc: HTMLElement | null = null;
  let st0 = 0;
  /** [tiempo, y] de los últimos movimientos: la velocidad al soltar */
  let huella: [number, number][] = [];
  /** después de arrastrar, el clic que manda el navegador al soltar no cuenta (no cierra la hoja por el velo) */
  let arrastro = false;
  const c = capaDe(dlg);
  /** la hoja venía subiendo: se detiene donde va (la foto aterriza ya) y devuelve cuánto le faltaba */
  let esperaMover = false;
  const atrapar = (): number => {
    if (!c.tramo) return 0;
    const hojaIn = piezas(dlg).hoja[0];
    const falta = (1 - ahora(c).s) * c.delta;
    const desde = Math.max(0, hojaIn ? leerPose(hojaIn, { x: 0, y: falta, o: 1 }).y : falta);
    piezas(dlg).media?.querySelector(':scope > .ph')?.classList.remove('espera');
    quitarMarco(c, false);
    cancelar(c);
    c.estado = 'abierta';
    sincronizarInerte();
    return desde;
  };
  const poner = (d: number) => {
    const { hoja, velo } = piezas(dlg);
    const t = d ? `translate(0px, ${n2(d)}px)` : '';
    hoja.forEach((el) => { el.style.transform = t; });
    c.s = c.delta > 0 ? 1 - d / c.delta : 1;
    c.velo = c.delta > 0 ? Math.max(0, 1 - (d / c.delta) * 0.6) : 1;
    if (velo) velo.style.opacity = d ? String(n3(c.velo)) : '';
  };
  dlg.addEventListener('pointerdown', (e) => {
    arrastro = false;
    const t = e.target instanceof Element ? e.target : null;
    if (!t?.closest('[data-arrastre]') || t.closest('button, a, input') || c.estado === 'cerrando' || c.estado === 'cerrada') return;
    // si todavía estaba abriendo: la hoja se queda donde va y de ahí sigue el dedo. Con la foto volando, solo cuando
    // el dedo de verdad se mueve (un segundo toque, el del doble toque, no la detiene ni la cierra)
    esperaMover = !!c.marco && c.estado === 'abriendo';
    const desde = esperaMover ? 0 : atrapar();
    y0 = e.clientY;
    base = desde;
    dy = desde;
    if (!esperaMover) poner(desde);
    puntero = e.pointerId;
    modo = null;
    sc = desplazable(dlg);
    st0 = sc?.scrollTop ?? 0;
    huella = [[e.timeStamp, e.clientY]];
    try { dlg.setPointerCapture(e.pointerId); } catch { /* sin captura: el gesto sigue mientras el dedo esté encima */ }
  });
  dlg.addEventListener('pointermove', (e) => {
    if (y0 === null || e.pointerId !== puntero) return;
    const d = e.clientY - y0;
    if (!modo && Math.abs(d) > 3) {
      if (esperaMover) {
        esperaMover = false;
        if (c.estado !== 'abriendo') { y0 = null; return; }
        base = atrapar();
        dy = base;
        poner(base);
      }
      modo = sc && (d < 0 || st0 > 0) && base === 0 ? 'scroll' : 'cerrar';
    }
    huella.push([e.timeStamp, e.clientY]);
    if (huella.length > 8) huella.shift();
    if (modo === 'scroll' && sc) {
      sc.scrollTop = st0 - d;
    } else if (modo === 'cerrar') {
      dy = Math.max(0, base + d);
      poner(dy);
    }
  });
  const fin = (e: PointerEvent) => {
    if (y0 === null || e.pointerId !== puntero) return;
    y0 = null;
    // (un toque sin mover mientras la foto volaba: no se tocó nada)
    if (esperaMover) { esperaMover = false; return; }
    arrastro = modo !== null;
    if (arrastro) setTimeout(() => { arrastro = false; }, 0);
    const v = velocidad(huella, e.timeStamp);
    if (modo === 'scroll' && sc) { if (e.type === 'pointerup') inercia(sc, v); }
    // se cierra solo si el dedo de verdad la bajó (no por soltar sin moverse una hoja atrapada a medio subir)
    else if (modo === 'cerrar' && (dy - base > 90 || (dy - base > 24 && v > 0.5))) { c.suelta = Math.max(0, v); alCerrar(); }
    else if (dy > 0 && animable(dlg)) {
      // de regreso arriba con el resorte, desde donde quedó y con la velocidad del dedo
      c.estado = 'abriendo';
      void mover(dlg, c, 1, ABRIR, c.delta > 0 ? -v / c.delta : 0).then((ok) => { if (ok) aterrizar(dlg, c); });
    } else poner(0);
    dy = 0;
    modo = null;
  };
  dlg.addEventListener('pointerup', fin);
  dlg.addEventListener('pointercancel', fin);
  dlg.addEventListener('click', (e) => { if (arrastro) { arrastro = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

/** Velocidad del dedo (px/ms, positiva hacia abajo) en los últimos 100 ms. */
function velocidad(huella: [number, number][], ahora: number): number {
  const recientes = huella.filter(([t]) => t >= ahora - 100);
  const a = recientes[0], b = recientes[recientes.length - 1];
  if (!a || !b || b[0] - a[0] < 16) return 0;
  return (b[1] - a[1]) / (b[0] - a[0]);
}
/** Al soltar un scroll hecho a mano, sigue un poco con la velocidad que llevaba el dedo (como el scroll del teléfono). */
function inercia(sc: HTMLElement, v: number): void {
  if (reducido() || Math.abs(v) < 0.25) return;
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
 * Las medidas se toman en el cuadro siguiente (requestAnimationFrame, antes de pintar): el toque no espera a que se
 * calcule el diseño, y nunca se pinta un cuadro con el número nuevo sin su odómetro.
 */
interface Columna { a?: string; b?: string; v?: number; rueda?: boolean }
const ruedas = new WeakMap<HTMLElement, number>();
const armando = new WeakMap<HTMLElement, number>();
const valor = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0;

function quitarRueda(el: HTMLElement): void {
  const t = ruedas.get(el);
  if (t) clearTimeout(t);
  ruedas.delete(el);
  const r = armando.get(el);
  if (r) cancelAnimationFrame(r);
  armando.delete(el);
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
  if (!texto) return;
  // (el cuadro siguiente se pinta ya con el odómetro: requestAnimationFrame corre antes de pintar)
  armando.set(el, requestAnimationFrame(() => {
    armando.delete(el);
    const nodo = el.firstChild;
    if (!(nodo instanceof Text)) return;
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
        col.style.setProperty('--retraso', `${retraso}ms`);
      } else {
        if (c.rueda) { col.className = 'c'; col.style.setProperty('--k', String(k++)); col.dataset['a'] = c.a ?? ''; }
        col.dataset['b'] = c.b ?? '';
      }
      odo.append(col);
    });
    el.classList.add('rodando');
    el.append(odo);
    if (dura) ruedas.set(el, window.setTimeout(() => quitarRueda(el), dura));
  }));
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
 * llega; si no, rueda de una vez. Con el primer platillo, la barra sube mientras la miniatura vuela y el contador
 * dice 0 hasta que llega (y entonces rueda a 1).
 */
export function contador(el: HTMLElement, n: number, antes: number, llegada?: Promise<void> | null): void {
  const ahora = String(n);
  const visto = antes === 0 ? '0' : el.dataset['visto'] ?? String(antes);
  // al quitar, las miniaturas que iban en camino ya no llegan (ni hacen latir la barra)
  if (n < antes) cancelarVuelos();
  if (n === 0 || (antes === 0 && !llegada)) { quitarRueda(el); el.textContent = ahora; el.dataset['visto'] = ahora; return; }
  // con una miniatura en camino, el número cambia cuando llega; si ya había otra esperando (toques seguidos en +),
  // rueda ya: nunca se queda viendo un número viejo
  if (llegada && (antes === 0 || !el.querySelector(':scope > .odo'))) {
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

/**
 * El «n» de «− n +»: rueda en el momento. Al quitar el último, el texto real pasa a «0» (para el lector de
 * pantalla) pero se sigue viendo el número que había mientras «− n +» se desvanece: nunca se ve un «− 0 +».
 */
export function numero(el: HTMLElement, texto: string): void {
  const antes = el.dataset['visto'] ?? (el.textContent ?? '');
  delete el.dataset['queda'];
  if (texto === '0') {
    quitarRueda(el);
    el.textContent = '0';
    el.dataset['visto'] = '0';
    if (antes && antes !== '0' && animable(el)) el.dataset['queda'] = antes;
    return;
  }
  if (antes === '0') { quitarRueda(el); el.textContent = texto; el.dataset['visto'] = texto; return; }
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

/** El contador salta un poco al cambiar, y del de la barra sale una ola azul claro. */
function salto(el: HTMLElement): void {
  if (!animable(el)) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' });
  if (el.id === 'barN' && !ligero) ola(el);
}
/** Un aro azul claro sale del contador de la barra, crece y se desvanece (520 ms; transform y opacity). */
function ola(n: HTMLElement): void {
  const bar = n.parentElement;
  if (!bar) return;
  bar.querySelector(':scope > .bar-ola')?.remove();
  const o = document.createElement('span');
  o.className = 'bar-ola';
  o.setAttribute('aria-hidden', 'true');
  o.style.left = `${n2(n.offsetLeft + n.offsetWidth / 2 - 17)}px`;
  bar.append(o);
  const quitar = () => o.remove();
  o.animate([{ transform: 'scale(1)', opacity: 0.95 }, { transform: 'scale(1.85)', opacity: 0 }], { duration: 520, easing: EASE })
    .finished.then(quitar, quitar);
}

/** «+ Agregar» se vuelve «− n +»: un pequeño pop del botón (los colores y textos los cruza el CSS). */
export function brotar(ctl: HTMLElement): void {
  if (!animable(ctl)) return;
  const es = pasos();
  // sube a 1.04 y regresa con el mismo resorte (una campana)
  ctl.animate(es.map((e) => ({ transform: `scale(${n3(1 + 0.04 * Math.sin(Math.PI * e))})` })), { duration: 220, easing: 'linear' });
}

/* ================= burbuja de WhatsApp ================= */
/**
 * La burbuja entra cuando se va la intro: sube un poco y crece con un rebote suave; luego el glifo saluda una vez
 * (`hola`, una vez por sesión). Solo transform y opacity; en modo ligero o con «reducir movimiento», aparece ya.
 */
export function entrarBurbuja(cara: HTMLElement, glifo: Element | null, hola: boolean): void {
  if (!animable(cara) || ligero) return;
  const a = cara.animate([
    { opacity: 0, transform: 'translate(0px, 12px) scale(0.6)' },
    { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
  ], { duration: 380, delay: 250, easing: 'cubic-bezier(.34,1.3,.5,1)', fill: 'backwards' });
  if (hola && glifo) {
    a.finished.then(() => {
      glifo.animate([{ transform: 'rotate(-12deg)' }, { transform: 'rotate(0deg)' }], { duration: 300, easing: EASE });
    }, () => undefined);
  }
}
/** El contador de la burbuja da un saltito al agregar. */
export function saltito(el: HTMLElement): void {
  if (!animable(el) || ligero) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 220, easing: EASE });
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
 * «reducir movimiento»…). Va en la capa de arriba (popover; si no hay, encima de todo con z-index) para que se vea
 * encima de la ficha que se cierra. Es una sola capa (transform y opacity): la sombra y la foto no se redibujan.
 */
export function alAgregar(origen: Element | null, destino: HTMLElement, barra: HTMLElement): Promise<void> | null {
  if (!origen || !animable(destino)) return null;
  const c = caja(origen);
  if (!aLaVista(c)) return null;
  const d = caja(destino);
  // si la barra viene subiendo (el primer platillo), se apunta a donde va a quedar
  let corrimiento = 0;
  try { corrimiento = new DOMMatrixReadOnly(getComputedStyle(barra).transform).m42; } catch { /* sin DOMMatrix */ }
  // la más nítida que ya se ve (en la ficha, la grande; si no ha llegado, la de respaldo)
  const img = [...origen.querySelectorAll<HTMLImageElement>('img')].reverse().find((i) => cargada(i)) ?? null;
  const tam = Math.round(Math.max(44, Math.min(c.w, c.h, 84)));
  const x0 = c.x + c.w / 2, y0 = c.y + c.h / 2;
  const x1 = d.x + d.w / 2, y1 = d.y + d.h / 2 - corrimiento;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const dur = Math.round(Math.min(720, Math.max(520, 400 + dist * 0.4)));
  const final = 24 / tam;

  const vuelo = document.createElement('div');
  vuelo.className = 'vuelo';
  vuelo.setAttribute('aria-hidden', 'true');
  const bola = document.createElement('div');
  const copia = img ? copiaImg(img) : null;
  // (una imagen que ya bajó sale completa al instante; si no, la bola va sin foto)
  const conFoto = !!copia && copia.complete;
  bola.className = conFoto ? 'vuelo-bola' : 'vuelo-bola vuelo-sin';
  if (conFoto && copia) {
    const [fx, fy] = foco(origen);
    copia.style.objectPosition = `${fx * 100}% ${fy * 100}%`;
    bola.append(copia);
  }
  vuelo.append(bola);
  Object.assign(vuelo.style, { left: `${x0 - tam / 2}px`, top: `${y0 - tam / 2}px`, width: `${tam}px`, height: `${tam}px` });
  if ('showPopover' in vuelo) vuelo.setAttribute('popover', 'manual');
  document.body.append(vuelo);
  try { (vuelo as HTMLElement & { showPopover?: () => void }).showPopover?.(); } catch { /* sin popover: z-index encima de todo */ }

  // en arco: los cuadros siguen una curva (bezier cuadrática con el punto de control arriba de la mitad del
  // camino); arranca con un pequeño salto, acelera, frena un poco al llegar y se funde en el contador
  const cx = dx / 2, cy = Math.min(0, dy) - Math.min(230, 90 + dist * 0.25);
  const N = 18;
  const cuadros: Keyframe[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // avance suave de punta a punta (seno): sale y llega frenando, sin tirones
    const u = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const x = 2 * (1 - u) * u * cx + u * u * dx;
    const y = 2 * (1 - u) * u * cy + u * u * dy;
    const brinco = t < 0.12 ? 0.6 + (t / 0.12) * 0.48 : t < 0.22 ? 1.08 - ((t - 0.12) / 0.1) * 0.08 : 1;
    const e = brinco * (1 + (final - 1) * Math.pow(u, 2.2));
    cuadros.push({ transform: `translate(${n2(x)}px, ${n2(y)}px) scale(${n3(e)})`, opacity: n3(t < 0.08 ? t / 0.08 : t > 0.9 ? (1 - t) / 0.1 : 1) });
  }
  const arco = vuelo.animate(cuadros, { duration: dur, easing: 'linear', fill: 'forwards' });
  vuelos.add(arco);
  return arco.finished.then(() => {
    vuelos.delete(arco);
    vuelo.remove();
    // late desde su centro: su lugar va en la propiedad «translate» (carta.css), así que aquí solo se escala
    if (animable(barra)) {
      barra.animate([
        { transform: 'scale(1)' }, { transform: 'scale(1.045)', offset: 0.4 }, { transform: 'scale(1)' },
      ], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    }
  }, () => { vuelos.delete(arco); vuelo.remove(); });
}
