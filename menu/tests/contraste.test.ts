/**
 * Contraste (WCAG 2.1) de las parejas de colores que usa el azul claro, leídas de los tokens de global.css: si alguien
 * cambia un color y una pareja ya no llega, esto falla. Texto: 4.5:1 (AA). La regla del azul claro (global.css):
 * nunca es color de texto sobre blanco ni el único indicador; va de fondo con tinta u ostra encima.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const raiz = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));

function token(nombre: string): string {
  const m = new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(raiz);
  assert.ok(m?.[1], `no encontré --${nombre} en :root`);
  return m[1];
}
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}
const c = (a: string, b: string) => contraste(token(a), token(b));

test('texto sobre el azul claro y la bruma llega a AA', () => {
  assert.ok(c('tinta', 'azul') >= 7, `tinta/azul ${c('tinta', 'azul').toFixed(2)}`);
  assert.ok(c('ostra', 'azul-bruma') >= 4.5, `ostra/bruma ${c('ostra', 'azul-bruma').toFixed(2)}`);
  assert.ok(c('piel', 'azul-bruma') >= 4.5, `piel/bruma ${c('piel', 'azul-bruma').toFixed(2)}`);
  assert.ok(c('tinta', 'azul-bruma') >= 7, `tinta/bruma ${c('tinta', 'azul-bruma').toFixed(2)}`);
  // la etiqueta del folio, en ostra-2 sobre el azul claro
  assert.ok(c('ostra-2', 'azul') >= 4.5, `ostra-2/azul ${c('ostra-2', 'azul').toFixed(2)}`);
});

test('el azul claro sobre madera y ostra se ve (3:1 para lo gráfico)', () => {
  assert.ok(c('azul', 'madera') >= 3, `azul/madera ${c('azul', 'madera').toFixed(2)}`);
  assert.ok(c('azul', 'ostra') >= 3, `azul/ostra ${c('azul', 'ostra').toFixed(2)}`);
});

test('por qué el azul claro no va de texto sobre blanco, ni piel sobre el azul pleno', () => {
  assert.ok(c('azul', 'blanco') < 3, 'si el azul claro llegara a 3:1 sobre blanco, la regla de global.css se puede revisar');
  assert.ok(c('piel', 'azul') < 4.5, 'piel sobre el azul pleno no llega a AA (por eso solo sobre bruma)');
});

test('la vista del mesero: el renglón anotado (--azul-2) y lo que va sobre el azul claro', () => {
  assert.ok(c('tinta', 'azul-2') >= 7, `tinta/azul-2 ${c('tinta', 'azul-2').toFixed(2)}`);
  assert.ok(c('piel', 'azul-2') >= 4.5, `piel/azul-2 ${c('piel', 'azul-2').toFixed(2)}`);
  // la orilla ostra de la palomita sin marcar, también sobre el renglón anotado (3:1 para lo gráfico)
  assert.ok(c('ostra', 'azul-2') >= 4.5, `ostra/azul-2 ${c('ostra', 'azul-2').toFixed(2)}`);
  // «MESA» y «NOTA» en ostra sobre el azul claro; la cifra 2× en blanco sobre ostra
  assert.ok(c('ostra', 'azul') >= 4.5, `ostra/azul ${c('ostra', 'azul').toFixed(2)}`);
  assert.ok(c('blanco', 'ostra') >= 7, `blanco/ostra ${c('blanco', 'ostra').toFixed(2)}`);
});

test('la cantidad ya anotada (opacity .8 sobre --azul-2) se sigue leyendo; la ostra del foco sobre madera no', () => {
  const capas = readFileSync(new URL('../src/styles/capas.css', import.meta.url), 'utf8');
  const m = /\.mz-ren\[aria-pressed="true"\] \.mz-q \{ opacity: ([\d.]+)/.exec(capas);
  assert.ok(m?.[1], 'no encontré la opacidad de .mz-q anotado en capas.css');
  const op = Number(m[1]);
  /** El color `hex` con opacidad `op` encima de `fondo`. */
  const mezcla = (hex: string, fondo: string) => '#' + [1, 3, 5].map((i) => {
    const v = op * Number.parseInt(hex.slice(i, i + 2), 16) + (1 - op) * Number.parseInt(fondo.slice(i, i + 2), 16);
    return Math.round(v).toString(16).padStart(2, '0');
  }).join('');
  const fondo = token('azul-2');
  // 2× o más: blanco sobre ostra; 1×: tinta sobre azul (la cifra es de 24 px/800 y el «×» de 15 px: AA de texto chico)
  const mas = contraste(mezcla(token('blanco'), fondo), mezcla(token('ostra'), fondo));
  const uno = contraste(mezcla(token('tinta'), fondo), mezcla(token('azul'), fondo));
  assert.ok(mas >= 4.5, `blanco/ostra anotado ${mas.toFixed(2)}`);
  assert.ok(uno >= 4.5, `tinta/azul anotado ${uno.toFixed(2)}`);
  // por eso el foco de la cabecera del mesero va en azul claro (capas.css → .mz-cab :focus-visible)
  assert.ok(c('ostra', 'madera') < 3, 'si la ostra se viera sobre la madera, el foco de la cabecera podría ser el global');
  assert.match(capas, /\.mz-cab :focus-visible \{ outline-color: var\(--azul\)/);
});
