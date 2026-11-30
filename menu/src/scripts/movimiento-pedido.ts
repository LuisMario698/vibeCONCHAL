/**
 * El movimiento del paso 2 de «Mi pedido» (lo usa pedido-ui.ts y viaja con él, fuera de la primera carga).
 * Las mismas reglas que movimiento.ts: solo transform y opacity (nada de alto, colores ni sombras), cada animación
 * se guarda para cancelarla antes de la siguiente (se puede interrumpir) y el estado final lo dan los estilos.
 * Con «reducir movimiento», el cambio de vista es un fundido de 120 ms sin desplazamiento y lo demás es instantáneo;
 * en modo ligero, todo instantáneo.
 */
import { reducido, ligero } from './movimiento.ts';

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const REBOTE = 'cubic-bezier(.34,1.56,.64,1)';
const puede = (el: Element | null | undefined): el is HTMLElement => !!el && typeof (el as HTMLElement).animate === 'function';
const quieto = () => ligero || reducido();

let vista: Animation[] = [];
let corriendo = 0;
/**
 * Cambia la vista de la hoja: lo viejo sale hacia un lado (160 ms) y, ya transparente, se pinta lo nuevo (el alto de
 * la hoja cambia en ese momento, sin animarse) y entra desde el otro lado (280 ms). `dir` 1: hacia adelante.
 * `entrar`: una entrada propia para lo nuevo (la de «listo»; true si la hizo). `listo`: al terminar (el foco al título).
 */
export function cambioDeVista(piezas: () => HTMLElement[], dir: 1 | -1, pintar: () => void, listo: () => void, entrar?: () => boolean): void {
  vista.forEach((a) => a.cancel());
  vista = [];
  const turno = ++corriendo;
  const viejas = piezas().filter(puede);
  if (ligero || !viejas.length) { pintar(); listo(); return; }
  const red = reducido();
  const sale = viejas.map((el) => el.animate(
    red ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translate(0px, 0px)' }, { opacity: 0, transform: `translate(${-24 * dir}px, 0px)` }],
    { duration: red ? 120 : 160, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
  ));
  vista = sale;
  void Promise.all(sale.map((a) => a.finished)).then(() => {
    if (turno !== corriendo) return;
    sale.forEach((a) => a.cancel());
    pintar();
    if (!(entrar && !red && entrar())) {
      vista = piezas().filter(puede).map((el) => el.animate(
        red ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translate(${28 * dir}px, 0px)` }, { opacity: 1, transform: 'translate(0px, 0px)' }],
        { duration: red ? 120 : 280, easing: EASE, fill: 'backwards' },
      ));
    }
    listo();
  }, () => undefined);
}

/**
 * La hoja cambia de alto al cambiar de vista (el paso 1 mide lo que su lista; el 2 y «listo», casi toda la pantalla):
 * en vez de que su borde brinque en un cuadro, sale desde donde estaba (`antes`: el top de la hoja antes de pintar) y
 * se desliza a su lugar con transform (FLIP). Mientras, .flip pinta blanco debajo de la hoja (sombras fijas, no
 * animadas): al bajar no se ve un hueco entre la hoja y la orilla de la pantalla.
 */
let alto: Animation | null = null;
export function seguirAlto(hoja: HTMLElement | null, antes: number): void {
  alto?.cancel();
  alto = null;
  if (quieto() || !puede(hoja)) return;
  const d = antes - hoja.getBoundingClientRect().top;
  if (Math.abs(d) < 4) return;
  hoja.classList.add('flip');
  const a = hoja.animate([{ transform: `translate(0px, ${Math.round(d)}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 280, easing: EASE });
  alto = a;
  const fin = () => { if (alto === a || !alto) hoja.classList.remove('flip'); };
  a.finished.then(fin, fin);
}

/** «Abrimos WhatsApp…»: el disco crece con un rebote y los textos suben escalonados. */
export function entrarListo(disco: Element | null, textos: Element[]): void {
  if (quieto()) return;
  if (puede(disco)) {
    vista.push(disco.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: REBOTE, fill: 'backwards' }));
  }
  textos.filter(puede).forEach((el, i) => {
    vista.push(el.animate([{ opacity: 0, transform: 'translate(0px, 8px)' }, { opacity: 1, transform: 'translate(0px, 0px)' }], { duration: 220, delay: 80 + i * 40, easing: EASE, fill: 'backwards' }));
  });
}

/** Los datos del tipo recién elegido entran desde un poco más abajo (lo viejo ya se quitó, sin animar). */
let panel: Animation | null = null;
export function entrarPanel(el: Element | null): void {
  panel?.cancel();
  if (quieto() || !puede(el)) return;
  panel = el.animate([{ opacity: 0, transform: 'translate(0px, 8px)' }, { opacity: 1, transform: 'translate(0px, 0px)' }], { duration: 180, easing: EASE });
}

/** El primer campo con error tiembla una vez (no con «reducir movimiento» ni en modo ligero). */
export function temblar(el: Element | null): void {
  if (quieto() || !puede(el)) return;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(['0px', '-6px', '6px', '-4px', '4px', '0px'].map((x) => ({ transform: `translate(${x}, 0px)` })), { duration: 300, easing: 'ease-in-out' });
}

/** Un mensaje que aparece (el de error de un campo): un fundido corto. */
export function aparecer(el: Element | null): void {
  if (quieto() || !puede(el)) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
}

/** El renglón de contexto del pie cambia: el texto viejo sube y se va (90 ms) y el nuevo entra desde abajo (160 ms). */
const renglones = new WeakMap<HTMLElement, Animation>();
export function cambiarRenglon(el: HTMLElement, poner: () => void): void {
  renglones.get(el)?.cancel();
  if (quieto() || !puede(el)) { poner(); return; }
  const sale = el.animate([{ opacity: 1, transform: 'translate(0px, 0px)' }, { opacity: 0, transform: 'translate(0px, -6px)' }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
  renglones.set(el, sale);
  sale.finished.then(() => {
    poner();
    sale.cancel();
    renglones.set(el, el.animate([{ opacity: 0, transform: 'translate(0px, 6px)' }, { opacity: 1, transform: 'translate(0px, 0px)' }], { duration: 160, easing: EASE }));
  }, () => undefined);
}
