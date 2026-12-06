/**
 * Prueba de la carta en teléfonos, en Chromium de verdad, sobre el sitio ya generado (dist/).
 *
 *   npm run build && npm run e2e
 *
 * Cubre:
 *  1. Agregar desde la lista: el botón se vuelve «− n +», aparece la barra «Mi pedido» con el total de ejemplo
 *     y el foco no se pierde.
 *  2. La ficha del platillo abre al tocar la foto o el nombre, agrega la cantidad elegida y se cierra con Escape,
 *     con Atrás y deslizándola hacia abajo; el foco regresa a donde estaba. Con foto de ejemplo dice «Foto
 *     ilustrativa»; sin foto (un platillo nuevo) sale el bloque de madera con el nombre. Al pie, los créditos.
 *  3. Una nota para la cocina escrita sin tocar «Guardar» no se pierde y el mesero la ve; Escape la deshace.
 *  4. El buscador (detrás de la lupa) encuentra plurales y palabras de sección; «no encontramos» se ve junto al
 *     buscador; «Ver toda la carta» no abre el teclado.
 *  5. Atrás (Android) cierra la capa de arriba en vez de salir de la carta; «Cerrar» no deja pasos de más.
 *  6. ?mesa= sale de la dirección y la mesa queda en el pedido y en la vista del mesero.
 *  7. Inglés al instante, se recuerda al volver y la vista del mesero sigue en español.
 *  8. Con «reducir movimiento», las capas abren y cierran sin transición.
 *  9. En 320 px, teléfonos comunes, horizontal y escritorio: nada se sale de lo ancho y las barras fijas no tapan
 *     media pantalla.
 * 10. La intro «La fachada»: aparece con ?intro=1 y se va sola (sin tareas largas mientras corre), una vez por
 *     sesión; el logo va en línea (cada letra es su propio vector y no se baja ningún archivo del logo); un toque
 *     la salta sin que ese toque llegue a la carta; con «reducir movimiento» no aparece.
 * 11. La ficha con la foto compartida (FLIP): al cerrarla con el botón, Escape o Atrás el foco y la foto regresan
 *     y no queda nada de la animación.
 * 12. Agregar cambia el contador y el total al instante (lo que rueda es dibujo) y la miniatura vuela a la barra.
 * 13. La primera carga solo baja las fuentes que se precargan (las que cuenta npm run size).
 * 14. Mientras una capa se cierra, la carta ya responde a los toques.
 * 15. Atrás (Android) con el buscador abierto lo cierra y no sale de la carta.
 * 16. Con el pedido o la ficha abiertos, los avisos para el lector de pantalla salen dentro de la capa (lo de afuera
 *     queda fuera del árbol de accesibilidad) y, al agregar desde la ficha, en la carta cuando ya cerró.
 * 17. En la ficha, deslizar hacia arriba sobre la foto hace scroll (y hacia abajo, con la ficha arriba, la cierra).
 * 18. Abrir y cerrar la ficha, agregar y quitar solo animan transform y opacity (lo que en el iPhone corre en el
 *     compositor): ni clip-path, ni tamaños, ni colores, ni sombras. Única excepción: el stroke-dashoffset de los
 *     cuatro trazos del aro de la ficha (#fichaMedia > svg.aro > path), un SVG chico, como la ola de la intro.
 *     El aro se dibuja al aterrizar, se queda quieto mientras la ficha está abierta, se va al cerrar sin restos (también
 *     al interrumpir y al reabrir otro platillo) y sale ya dibujado con «reducir movimiento» y en modo ligero. El
 *     platillo que ya está en el pedido se marca en bruma (y la ficha lo dice junto al precio).
 * 19. Abrir y cerrar la ficha 10 veces seguidas, rápido (cerrando a media apertura), no deja restos y la foto de la
 *     lista vuelve exacta a su caja.
 * 20. Al cerrar, la foto regresa opaca y nunca se ven dos (la de la lista aparece cuando se quita la copia); el precio
 *     de la ficha sí rueda; un doble toque no cierra la ficha; con teclado el foco no se sale de la ficha mientras
 *     sube; deslizar la carta desde una foto no baja su foto grande; con «reducir movimiento» el foco no se pierde
 *     al agregar y quitar.
 * 21. Pedidos por WhatsApp (iPhone 13, con wa.me interceptado: se lee el mensaje sin salir): comer aquí con ?mesa=
 *     desde la burbuja, para llevar (error en línea, foco, aria-invalid, aviso; a una hora), fuera de horario, a
 *     domicilio (ubicación concedida y negada, efectivo con cambio, datos recordados y «Olvidar mis datos»), Atrás
 *     entre los pasos, la burbuja (saludo, no se encima a 320 y 390 px, se esconde con las capas y en la intro),
 *     ?wa= solo en la demo, «reducir movimiento», solo transform y opacity, nada se sale de lo ancho, el teclado del
 *     iPhone (visualViewport falso), inglés con el mensaje en español y accesibilidad (radios, etiquetas, 44 px, 16 px).
 * 23. «Enseñar al mesero» (iPhone 13 y 320×568): palomear cada renglón (aria-pressed, «Anotados 1 de 3», el aviso
 *     para el lector y «Todo anotado»; si cambia la cantidad, ese renglón vuelve a «sin anotar»), 1× y 2× distintos,
 *     girar 180° (interrumpible, sin animaciones colgadas, vuelve derecha al cerrar), «reducir movimiento» sin
 *     animaciones, solo transform y opacity, la pantalla encendida (wake lock; sin él no pasa nada), el aviso de que ya
 *     se mandó por WhatsApp (y de que cambió después), 10 platillos a 320×568 sin perder la cabecera ni el pie y
 *     «Mejor mandarlo por WhatsApp» (en el paso 2 cierra y deja el foco en «Enviar»; sin señal en el paso 1 no sale).
 * 22. Lo que encontró la revisión: la burbuja nunca tapa el «+» de la carta (recorriéndola a 320 y 390 px), doble
 *     toque en «Continuar», la hoja se desliza a su alto y ‹ entra con lo demás, enviar → recargar → cambiar →
 *     «actualizado», copiar sin portapapeles en el paso 2, la mesa mal escrita («Revisa», error sobre blanco), cerca
 *     del cierre, antes de abrir a una hora (y «12 pm» sin partirse), la ubicación que nunca contesta, «listo» en
 *     pantallas bajitas, la pantalla que crece con la hoja abierta y el modo ligero sin transiciones de CSS.
 * En todas, ningún error en la consola.
 */
import { chromium, devices, type Browser, type Page } from 'playwright';
import { strict as assert } from 'node:assert';
import { servirDist, prueba, terminar } from './comun.ts';

const PUERTO = Number(process.env['PUERTO_CARTA'] ?? 4398);
const servidor = await servirDist(PUERTO);
const BASE = servidor.base;
const errores = new WeakMap<Page, string[]>();

async function telefono(b: Browser, opciones: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'es-MX', timezoneId: 'America/Hermosillo', serviceWorkers: 'block', ...opciones });
  const page = await ctx.newPage();
  const lista: string[] = [];
  page.on('console', (m) => {
    // (estas pruebas bloquean el service worker a propósito; lo prueba pwa.e2e.ts)
    if ((m.type() === 'error' || m.type() === 'warning') && !/Service Worker registration blocked/.test(m.text())) lista.push(m.text());
  });
  page.on('pageerror', (e) => lista.push(String(e)));
  errores.set(page, lista);
  return page;
}
/** Cierra el teléfono y revisa que la consola haya quedado limpia. */
async function cerrar(page: Page): Promise<void> {
  const lista = errores.get(page) ?? [];
  await page.context().close();
  assert.deepEqual(lista, [], 'errores en la consola');
}
const comandaGuardada = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('conchal-comanda-v1') ?? 'null') as { items: Record<string, { id: string; sel: string[]; q: number; note: string }> });
const abierta = (page: Page, id: string) => page.evaluate((i) => (document.getElementById(i) as HTMLDialogElement).open, id);
const enfocado = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  return a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''}[${a.dataset['act'] ?? a.dataset['open'] ?? ''}]` : '';
});
async function cerrada(page: Page, id: string): Promise<void> {
  await page.waitForFunction((i) => !(document.getElementById(i) as HTMLDialogElement).open, id, { timeout: 2000 });
}

/** Las alitas piden la salsa: «Agregar» abre la ficha; se elige BBQ y se agregan. */
async function agregarAlitas(page: Page): Promise<void> {
  await page.locator('#d-alitas .ctl-add').click();
  await page.locator('#ficha.open').waitFor();
  await page.locator('label.md:has(input[value="alitas-salsa:bbq"])').click();
  await page.locator('#fichaAdd').click();
  await cerrada(page, 'ficha');
}
/** Un iPhone 13 (Safari) con los enlaces a WhatsApp interceptados: se lee el mensaje sin salir a internet. */
async function iphone(b: Browser, opciones: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const page = await telefono(b, { ...devices['iPhone 13'], ...opciones });
  await page.context().route('https://wa.me/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>WhatsApp</title>' }));
  return page;
}
/** El texto del mensaje de un enlace de wa.me. */
const waTexto = (url: string) => decodeURIComponent(url.split('text=')[1] ?? '');
/** Toca «Enviar pedido por WhatsApp» y devuelve la URL que abrió y su mensaje. */
async function enviar(page: Page): Promise<{ url: string; texto: string }> {
  const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 5000 }), page.locator('#waEnviar').click()]);
  const url = pop.url();
  await pop.close();
  return { url, texto: waTexto(url) };
}
/** Abre «Mi pedido» con la barra y pasa al paso 2. */
async function alPaso2(page: Page): Promise<void> {
  await page.locator('#bar').click();
  await page.locator('#pedido.open').waitFor();
  await page.locator('[data-act="continuar"]').click();
  await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor();
}
/** Toca la burbuja (siempre está en el mismo lugar, en el renglón de la barra). */
async function tocarBurbuja(page: Page): Promise<void> {
  await page.locator('#waBurbuja').click();
}
/** Espera a que la burbuja termine de entrar. */
async function burbujaLista(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const a = document.getElementById('waBurbuja');
    return !!a && !a.classList.contains('espera') && getComputedStyle(a.querySelector('.wa-cara') as HTMLElement).opacity === '1';
  }, null, { timeout: 4000 });
}

const b = await chromium.launch();
try {
  await prueba('agregar desde la lista: el botón se vuelve − n + y aparece la barra con el total', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    assert.equal(await page.locator('#bar').isVisible(), false, 'la barra no debe verse con el pedido vacío');
    assert.ok(await page.locator('#ribbon').isVisible(), 'falta la cinta «Demo · precios de ejemplo»');
    const ctl = page.locator('#d-coctel .ctl');
    await ctl.locator('.ctl-add').click();
    assert.match((await ctl.getAttribute('class')) ?? '', /\bon\b/);
    assert.equal(await enfocado(page), 'button[inc]', 'el foco debió pasar al «+»');
    await ctl.locator('[data-act="inc"]').click();
    assert.equal(await ctl.locator('.ctl-n').innerText(), '2');
    await page.locator('#bar:not(.off)').waitFor();
    assert.equal(await page.locator('#barN').innerText(), '2');
    assert.equal(await page.locator('#barT').innerText(), '$378');
    assert.match((await page.locator('#bar').textContent()) ?? '', /Mi pedido: 2 artículos, \$378/);
    await page.waitForFunction(() => /Coctel de camarón: 2 en tu pedido/.test(document.getElementById('live')?.textContent ?? ''));
    await ctl.locator('[data-act="dec"]').click();
    await ctl.locator('[data-act="dec"]').click();
    assert.doesNotMatch((await ctl.getAttribute('class')) ?? '', /\bon\b/);
    assert.equal(await enfocado(page), 'button[add]', 'el foco debió volver a «Agregar»');
    await page.locator('#bar.off').waitFor({ state: 'attached' });
    assert.deepEqual((await comandaGuardada(page)).items, {});
    await cerrar(page);
  });

  await prueba('la ficha abre con la foto o el nombre, agrega n y se cierra con Escape, Atrás o deslizando', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    // con foto: tocar la foto
    await page.locator('#d-hamburguesa .dish-media .ph').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('#fichaTitulo').innerText(), 'Hamburguesa crujiente');
    assert.equal(await enfocado(page), 'h2#fichaTitulo[]');
    assert.ok(await page.locator('#fichaMedia picture img').count(), 'la ficha no trae la foto');
    assert.equal(await page.locator('#fichaAdd').innerText(), 'Agregar · $189');
    await page.locator('#ficha [data-act="f-inc"]').click();
    await page.locator('#ficha [data-act="f-inc"]').click();
    assert.equal(await page.locator('#fichaAdd').innerText(), 'Agregar · $567');
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    assert.equal(await page.locator('#d-hamburguesa .ctl-n').innerText(), '3');
    assert.equal(await page.locator('#barN').innerText(), '3');
    assert.equal(await enfocado(page), 'button[hamburguesa]', 'el foco debió volver al nombre del platillo');
    // foto de ejemplo: tocar el nombre; la ficha trae la foto y lo dice, discreta, en el renglón de la sección
    await page.locator('#n-atun .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('#fichaTitulo').innerText(), 'Tostada de atún');
    assert.ok(await page.locator('#fichaMedia picture img').count(), 'la ficha no trae la foto de ejemplo');
    assert.equal(await page.locator('#fichaBody .ficha-ilus').innerText(), 'Foto ilustrativa');
    assert.match(await page.locator('#fichaBody').innerText(), /Platillo crudo/);
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    assert.equal(await enfocado(page), 'button[atun]');
    // una foto del restaurante no lleva la nota
    await page.locator('#n-coctel .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('#fichaBody .ficha-ilus').count(), 0, 'la foto real no es «ilustrativa»');
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    // Atrás
    await page.locator('#n-gobernador .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.match(await page.locator('#fichaBody').innerText(), /Ya tienes|Taco gobernador/);
    await page.goBack();
    await cerrada(page, 'ficha');
    assert.equal(new URL(page.url()).pathname, '/');
    // deslizar hacia abajo desde la foto
    await page.locator('#d-coctel .dish-media .ph').click();
    await page.locator('#ficha.open').waitFor();
    await page.waitForTimeout(300);
    const caja = await page.locator('#fichaMedia').boundingBox();
    assert.ok(caja);
    await page.mouse.move(caja.x + caja.width / 2, caja.y + 40);
    await page.mouse.down();
    await page.mouse.move(caja.x + caja.width / 2, caja.y + 120, { steps: 4 });
    await page.mouse.move(caja.x + caja.width / 2, caja.y + 240, { steps: 4 });
    await page.mouse.up();
    await cerrada(page, 'ficha');
    // y el pedido también se cierra deslizando su encabezado
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.waitForTimeout(300);
    const cabeza = await page.locator('#pedido .sheet-head').boundingBox();
    assert.ok(cabeza);
    await page.mouse.move(cabeza.x + 60, cabeza.y + 20);
    await page.mouse.down();
    await page.mouse.move(cabeza.x + 60, cabeza.y + 200, { steps: 6 });
    await page.mouse.up();
    await cerrada(page, 'pedido');
    assert.equal(await enfocado(page), 'button#bar[]', 'el foco debió volver a la barra «Mi pedido»');
    await cerrar(page);
  });

  await prueba('modificadores: se eligen en la ficha, van en renglones aparte, se cambian y salen en WhatsApp y al mesero', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?mesa=7&dia=martes`);
    // coctel con opciones: grande + pulpo + sin cebolla
    await page.locator('#d-coctel button.abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.ok(await page.locator('#fichaOps .md-ej').isVisible(), 'falta «Opciones de ejemplo»');
    assert.ok(await page.locator('input[value="tamano:mediano"]').isChecked(), 'el tamaño por defecto debió venir elegido');
    await page.locator('label.md:has(input[value="tamano:grande"])').click();
    await page.locator('label.md:has(input[value="extras-coctel:pulpo"])').click();
    await page.locator('label.md:has(input[value="quitar:cebolla"])').click();
    assert.equal(await page.locator('#fichaAdd').innerText(), 'Agregar · $269');
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    // y otro con las opciones de siempre: va en otro renglón (la ficha vuelve a las de por defecto)
    await page.locator('#d-coctel button.abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('#fichaAdd').innerText(), 'Agregar · $189');
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    // alitas: la salsa es obligatoria, «Agregar» abre la ficha y no deja agregar sin elegir
    await page.locator('#d-alitas .ctl-add').click();
    await page.locator('#ficha.open').waitFor();
    await page.locator('#fichaAdd').click();
    await page.locator('.md-g[data-g="alitas-salsa"][data-falta]').waitFor();
    assert.ok(await page.locator('#ficha.open').isVisible(), 'la ficha no debió cerrarse sin salsa');
    await page.locator('label.md:has(input[value="alitas-salsa:bbq"])').click();
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    assert.equal(await page.locator('#pedido [data-line]').count(), 3);
    assert.match(await page.locator('#pedido [data-line] .ln-opc').first().innerText(), /Grande\s*Con pulpo\s*Sin cebolla/);
    // «Cambiar» el normal a grande sin extras… y queda igual que otro: se edita en su lugar
    await page.locator('#pedido [data-line="coctel~tamano:mediano"] [data-act="opc"]').click();
    await page.locator('#ficha.open').waitFor();
    assert.match(await page.locator('#fichaAdd').innerText(), /^Guardar/);
    await page.locator('label.md:has(input[value="extras-coctel:aguacate"])').click();
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    await page.locator('#pedido [data-line="coctel~tamano:mediano,extras-coctel:aguacate"]').waitFor();
    assert.equal(await page.locator('#barT').innerText(), '$643');
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor();
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.match(await page.locator('#mesero .mz-opc').first().innerText(), /Grande\s*Con pulpo\s*Sin cebolla/);
    await page.keyboard.press('Escape');
    await cerrada(page, 'mesero');
    const { url, texto } = await enviar(page);
    assert.match(texto, /• Grande · Con pulpo · Sin cebolla/, url);
    assert.match(texto, /• Mediano · Aguacate/);
    assert.match(texto, /• 10 piezas · BBQ · Ranch/);
    await cerrar(page);
  });

  await prueba('un platillo sin foto abre su ficha con el bloque de madera y el nombre grande', async () => {
    const page = await telefono(b);
    // hoy todos tienen foto; se le quita a uno en los datos de la página, como pasaría con un platillo nuevo
    await page.route(`${BASE}/`, async (route) => {
      const r = await route.fetch();
      const html = (await r.text()).replace(/("id":"atun","seccion":"mar","foto":)"[^"]+"/, '$1null');
      assert.ok(html.includes('"id":"atun","seccion":"mar","foto":null'), 'no pude quitarle la foto a la tostada');
      await route.fulfill({ response: r, body: html });
    });
    await page.goto(`${BASE}/`);
    await page.locator('#n-atun .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('.ficha-sin #fichaTitulo').innerText(), 'Tostada de atún');
    assert.equal(await page.locator('#fichaMedia picture').count(), 0, 'sin foto no debe haber <picture>');
    assert.equal(await page.locator('#fichaBody .ficha-ilus').count(), 0);
    assert.match(await page.locator('#fichaBody').innerText(), /Platillo crudo/);
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    assert.equal(await page.locator('#barN').innerText(), '1');
    await page.locator('#n-atun .abrir').click();
    await page.locator('#ficha.open').waitFor();
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    assert.equal(await enfocado(page), 'button[atun]');
    await cerrar(page);
  });

  await prueba('créditos de las fotos de ejemplo al pie: autor, licencia y enlace de cada una', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    const creditos = page.locator('#visit details.creditos');
    assert.equal(await creditos.getAttribute('open'), null, 'los créditos empiezan cerrados');
    await creditos.locator('summary').click();
    const items = creditos.locator('li');
    assert.ok((await items.count()) >= 9, 'faltan créditos de fotos de ejemplo');
    for (const li of await items.all()) {
      const enlaces = await li.locator('a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
      assert.ok(enlaces.some((h) => /^https:\/\/(commons\.wikimedia\.org|unsplash\.com)\//.test(h)), `crédito sin enlace a la foto: ${await li.innerText()}`);
    }
    assert.match(await creditos.innerText(), /Tostada de atún/);
    await cerrar(page);
  });

  await prueba('la nota escrita sin "Guardar" llega al mesero; Escape la deshace', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?mesa=6`);
    await page.locator('#d-gobernador .ctl-add').click();
    await page.locator('#d-atun .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.locator('[data-line^="gobernador~"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla');
    await page.locator('[data-line^="atun~"] [data-act="inc"]').click();
    assert.equal(Object.values((await comandaGuardada(page)).items).find((it) => it.id === 'gobernador')?.note, 'sin cebolla', 'la nota se perdió al tocar +');
    assert.equal(await page.locator('#noteIn').inputValue(), 'sin cebolla');
    // «Continuar» con la nota abierta tampoco la pierde: el mesero (paso 2, comer aquí con la mesa del QR) la ve
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"] [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    const mesero = await page.locator('#meseroIn').innerText();
    assert.match(mesero, /sin cebolla/, 'el mesero no ve la nota');
    assert.match(mesero, /Mesa 6/);
    // (el «Total» es un kicker en mayúsculas: innerText lo da como «TOTAL»)
    assert.match(mesero, /Total\s+\$335/i);
    await page.goBack();
    await cerrada(page, 'mesero');
    // Atrás regresa al paso 1; al volver a editar, Escape regresa la nota como estaba (y no cierra el pedido)
    await page.goBack();
    await page.locator('#pedido[data-paso="1"] [data-line^="gobernador~"]').waitFor();
    assert.match(await page.locator('[data-line^="gobernador~"]').innerText(), /sin cebolla/);
    await page.locator('[data-line^="gobernador~"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla y sin chile');
    await page.locator('#noteIn').press('Escape');
    assert.equal(Object.values((await comandaGuardada(page)).items).find((it) => it.id === 'gobernador')?.note, 'sin cebolla');
    assert.match(await page.locator('[data-line^="gobernador~"]').innerText(), /sin cebolla/);
    assert.ok(await abierta(page, 'pedido'), 'Escape en la nota no debe cerrar el pedido');
    await cerrar(page);
  });

  await prueba('buscar en plural y por sección; "no encontramos" junto al buscador', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click(); // con la barra a la vista
    await page.locator('#buscarBtn').click();
    assert.equal(await enfocado(page), 'input#q[]');
    const visibles = async (q: string) => {
      await page.locator('#q').fill(q);
      return page.locator('.list .sec:not([hidden]) .dish:not([hidden])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['id']));
    };
    assert.deepEqual(await visibles('tacos'), ['gobernador']);
    assert.deepEqual(await visibles('camarones'), ['gobernador', 'coctel', 'aguachile', 'ceviche', 'burrito']);
    assert.deepEqual(await visibles('margaritas'), ['margarita']);
    assert.deepEqual(await visibles('hamburguesas'), ['hamburguesa']);
    assert.deepEqual(await visibles('sushi'), ['rollo', 'sushi-aguachile']);
    assert.deepEqual(await visibles('bebidas'), ['cocteles', 'margarita', 'michelada', 'caguama', 'limonada']);
    assert.deepEqual(await visibles('drinks'), ['cocteles', 'margarita', 'michelada', 'caguama', 'limonada']);
    // las palabras cortas, desde el inicio de una palabra: «raw» (crudo) no encuentra «strawberry»
    assert.deepEqual(await visibles('raw'), ['atun', 'aguachile', 'ceviche']);
    // los resultados empiezan justo debajo del buscador, que queda arriba
    assert.ok(Math.abs((await page.locator('#catnav').boundingBox())?.y ?? 99) < 2, 'el buscador no quedó arriba');
    await page.locator('#q').fill('pulpo');
    const aviso = page.locator('#qStatus');
    assert.match(await aviso.innerText(), /No encontramos «pulpo»/);
    const caja = await aviso.boundingBox();
    const barra = await page.locator('#bar').boundingBox();
    assert.ok(caja && barra && caja.y + caja.height <= barra.y, 'el aviso queda tapado por la barra');
    // «Ver toda la carta» lleva a la carta sin volver a abrir el teclado
    await page.locator('#seeAll').click();
    assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'q');
    assert.equal(await page.locator('#q').inputValue(), '');
    assert.equal(await page.locator('#buscador').isVisible(), false);
    assert.equal(await page.locator('.list .dish:not([hidden])').count(), 17);
    await cerrar(page);
  });

  await prueba('Atrás cierra la capa de arriba y no sale de la carta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/manifest.webmanifest`); // la página anterior (Google, el lector de QR…)
    await page.goto(`${BASE}/`);
    await page.locator('.list .ctl-add').first().click();
    await page.locator('#bar').click();
    await page.locator('[data-act="continuar"]').click();
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    await page.goBack();
    await cerrada(page, 'mesero');
    assert.ok(await abierta(page, 'pedido'), 'debió quedar abierto el pedido');
    assert.equal(await enfocado(page), 'button[waiter]', 'el foco debió volver a «o enséñaselo al mesero»');
    // Atrás regresa del paso 2 al 1 sin cerrar; otro Atrás cierra
    await page.goBack();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    assert.ok(await abierta(page, 'pedido'), 'Atrás en el paso 2 no debe cerrar la hoja');
    await page.goBack();
    await cerrada(page, 'pedido');
    assert.equal(new URL(page.url()).pathname, '/', 'salió de la carta');
    // «Cerrar» no deja pasos sobrantes: después de cerrar, Atrás ya sale a la página anterior
    await page.locator('.list .abrir').first().click();
    await page.locator('#ficha.open').waitFor();
    await page.locator('#ficha [data-close]').click();
    await cerrada(page, 'ficha');
    await page.goBack();
    assert.match(page.url(), /manifest\.webmanifest$/);
    await cerrar(page);
  });

  await prueba('?mesa= sale de la dirección y la mesa queda en el pedido', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?mesa=12&dia=jueves`);
    assert.equal(new URL(page.url()).search, '?dia=jueves');
    assert.ok(await page.locator('.promo[data-goto="margarita"][data-dias="4"]').isVisible(), 'el jueves debe verse la promo de margaritas');
    assert.equal(await page.locator('.promo:visible').count(), 1, 'solo se ve una píldora de promo');
    await page.locator('.list .ctl-add').first().click();
    await page.locator('#bar').click();
    assert.match(await page.locator('#pedidoBody').innerText(), /Mesa 12/);
    await cerrar(page);
  });

  await prueba('inglés al instante, se recuerda y el mesero sigue en español', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?dia=lunes`);
    await page.locator('.lang [data-lang="en"]').click();
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
    assert.match(await page.locator('.chip[data-sec="mar"]').innerText(), /From the sea/);
    assert.match(await page.locator('#d-alitas').innerText(), /2-for-1 today/i);
    assert.equal(await page.locator('.lang [data-lang="en"]').getAttribute('aria-pressed'), 'true');
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'no recordó el idioma');
    assert.match(await page.locator('#d-alitas .ctl-add').innerText(), /Add/);
    await agregarAlitas(page);
    await page.locator('#bar').click();
    assert.match(await page.locator('#pedidoBody').innerText(), /Today 2-for-1 wings/);
    await page.locator('[data-act="continuar"]').click();
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.equal(await page.locator('#meseroTitulo').innerText(), 'Mi pedido');
    assert.equal(await page.locator('#meseroTitulo').getAttribute('lang'), 'es');
    const mesero = await page.locator('#meseroIn').innerText();
    assert.match(mesero, /Alitas/);
    assert.match(mesero, /Shown in Spanish/);
    assert.match(mesero, /Back to my order/);
    await cerrar(page);
  });

  await prueba('con «reducir movimiento», las capas abren y cierran sin transición', async () => {
    const page = await telefono(b, { reducedMotion: 'reduce' });
    await page.goto(`${BASE}/`);
    await page.locator('#n-pizza .abrir').click();
    assert.ok(await abierta(page, 'ficha'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(50);
    assert.equal(await abierta(page, 'ficha'), false, 'la ficha tardó en cerrar');
    await cerrar(page);
  });

  await prueba('nada se sale de lo ancho y las barras fijas no tapan media pantalla', async () => {
    const casos: { nombre: string; opciones: Parameters<Browser['newContext']>[0] }[] = [
      { nombre: '320 × 568, inglés', opciones: { viewport: { width: 320, height: 568 }, locale: 'en-US' } },
      { nombre: 'iPhone SE', opciones: { ...devices['iPhone SE'] } },
      { nombre: 'iPhone 13', opciones: { ...devices['iPhone 13'] } },
      { nombre: 'Pixel 7', opciones: {} },
      { nombre: '430 px', opciones: { viewport: { width: 430, height: 932 } } },
      { nombre: 'iPhone 13 en horizontal', opciones: { ...devices['iPhone 13 landscape'] } },
      { nombre: 'escritorio', opciones: { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 } },
    ];
    for (const c of casos) {
      const page = await telefono(b, c.opciones);
      await page.goto(`${BASE}/?dia=jueves`);
      await page.locator('.list .ctl-add').first().click();
      await page.locator('.chip').nth(2).click();
      await page.waitForTimeout(1000);
      const m = await page.evaluate(() => {
        const nav = (document.getElementById('catnav') as HTMLElement).getBoundingClientRect();
        const bar = (document.getElementById('bar') as HTMLElement).getBoundingClientRect();
        return { nav: nav.height, top: nav.top, bar: innerHeight - bar.top, alto: innerHeight, ancho: document.documentElement.scrollWidth - innerWidth };
      });
      assert.ok(Math.abs(m.top) < 2, `${c.nombre}: la barra de categorías no quedó fija arriba (${m.top})`);
      const tapado = (m.nav + m.bar) / m.alto;
      assert.ok(tapado < 0.5, `${c.nombre}: las barras tapan ${Math.round(tapado * 100)} % de la pantalla`);
      assert.ok(m.ancho <= 0, `${c.nombre}: la página se sale ${m.ancho} px de lo ancho`);
      // con la ficha y el pedido abiertos tampoco
      await page.locator('#bar').click();
      await page.locator('#pedido.open').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${c.nombre}: el pedido se sale de lo ancho`);
      await cerrar(page);
    }
  });

  await prueba('intro «La fachada»: aparece con ?intro=1, se va sola, sin tareas largas y una vez por sesión', async () => {
    const page = await telefono(b);
    // tareas largas (> 50 ms) mientras corre: se anotan desde antes de que cargue la página
    await page.addInitScript(() => {
      const w = window as unknown as { __largas: number[][] };
      w.__largas = [];
      try {
        new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__largas.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
      } catch { /* sin longtask */ }
    });
    // la foto de la portada (que entra con un zoom) nunca rebasa su tarjeta: se mide en cada cuadro de la intro
    await page.addInitScript(() => {
      const w = window as unknown as { __rebase: number };
      w.__rebase = 0;
      const loop = () => {
        const h = document.querySelector('.hero')?.getBoundingClientRect();
        const f = document.querySelector('.hero .ph')?.getBoundingClientRect();
        if (h && f) w.__rebase = Math.max(w.__rebase, h.left - f.left, f.right - h.right, h.top - f.top);
        if (document.documentElement.classList.contains('intro') || !h) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    const pedidos: string[] = [];
    page.on('request', (r) => pedidos.push(r.url()));
    await page.goto(`${BASE}/?intro=1`, { waitUntil: 'commit' });
    await page.locator('#intro').waitFor({ state: 'visible', timeout: 2000 });
    assert.ok(await page.evaluate(() => document.documentElement.classList.contains('intro')), 'falta html.intro');
    // el logo va en línea, en vectores: cada letra de CONCHAL y de la frase es su propia pieza
    assert.equal(await page.locator('#intro .intro-letras svg path').count(), 7);
    assert.equal(await page.locator('#intro .intro-frase svg path').count(), 14);
    assert.equal(await page.locator('#intro .intro-ostra svg path').count(), 1);
    // la carta ya está debajo, completa
    assert.ok((await page.locator('.list .dish').count()) > 5);
    const t0 = Date.now();
    await page.locator('#intro').waitFor({ state: 'detached', timeout: 6000 });
    const dura = Date.now() - t0;
    assert.ok(dura > 1500 && dura < 4500, `la intro duró ${dura} ms`);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('intro-espera')), false);
    const rebase = await page.evaluate(() => (window as unknown as { __rebase: number }).__rebase);
    assert.ok(rebase <= 0.5, `la foto de la portada se salió ${rebase.toFixed(1)} px de su tarjeta`);
    // durante la animación (después de cargar) el hilo principal no se traba
    const largas = await page.evaluate(() => (window as unknown as { __largas: number[][] }).__largas.filter(([t]) => (t ?? 0) > 600));
    assert.deepEqual(largas, [], `tareas largas durante la intro: ${JSON.stringify(largas)}`);
    assert.ok(!pedidos.some((u) => /\/logo[.-]/.test(new URL(u).pathname)), `se bajó un archivo del logo: ${pedidos.join(' ')}`);
    await cerrar(page);

    // una vez por sesión (sin el aviso de navegador automatizado, como un teléfono de verdad)
    const otra = await telefono(b);
    await otra.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    await otra.goto(`${BASE}/`, { waitUntil: 'commit' });
    await otra.locator('#intro').waitFor({ state: 'visible', timeout: 2000 });
    await otra.waitForTimeout(400);
    await otra.mouse.click(30, 300);
    await otra.locator('#intro').waitFor({ state: 'detached', timeout: 2000 });
    await otra.reload({ waitUntil: 'load' });
    assert.equal(await otra.evaluate(() => document.documentElement.classList.contains('intro')), false, 'la intro se repitió en la misma sesión');
    assert.equal(await otra.locator('#intro').count(), 0);
    await cerrar(otra);
  });

  await prueba('intro: un toque la salta y ese toque no llega como clic a la carta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?intro=1`, { waitUntil: 'load' });
    await page.locator('#intro').waitFor({ state: 'visible', timeout: 2000 });
    await page.waitForTimeout(500);
    // se toca justo donde está «+ Agregar» del platillo de la portada (debajo de la intro)
    const boton = await page.locator('.hero .ctl-add').boundingBox();
    assert.ok(boton);
    await page.mouse.click(boton.x + boton.width / 2, boton.y + boton.height / 2);
    await page.locator('#intro').waitFor({ state: 'detached', timeout: 1500 });
    assert.equal(await page.locator('#bar').isVisible(), false, 'el toque que salta la intro agregó un platillo');
    assert.equal(await comandaGuardada(page), null);
    // en cuanto se ve la carta ya se puede tocar normal (solo se traga el toque que saltó la intro)
    await page.waitForTimeout(450);
    await page.locator('.hero .ctl-add').click();
    await page.locator('#bar:not(.off)').waitFor();
    assert.equal(await page.locator('#barN').innerText(), '1');
    await cerrar(page);
  });

  await prueba('intro: con «reducir movimiento» no aparece (ni con ?intro=1)', async () => {
    const page = await telefono(b, { reducedMotion: 'reduce' });
    await page.goto(`${BASE}/?intro=1`);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('intro')), false);
    assert.equal(await page.locator('#intro').count(), 0);
    await page.locator('.hero .ctl-add').click();
    await page.locator('#bar:not(.off)').waitFor();
    assert.equal(await page.locator('#barN').textContent(), '1');
    assert.equal(await page.locator('.vuelo').count(), 0, 'con «reducir movimiento» no vuela nada');
    await cerrar(page);
  });

  await prueba('ficha con foto compartida: abrir y cerrar (botón, Escape, Atrás) devuelve el foco y la foto', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    const limpia = () => page.evaluate(() => ({
      copias: document.querySelectorAll('.foto-vuela').length,
      ocultas: document.querySelectorAll('.oculta').length,
      vuelos: document.querySelectorAll('.vuelo').length,
    }));
    for (const forma of ['botón', 'Escape', 'Atrás'] as const) {
      await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.locator('#d-coctel .dish-media .ph').click();
      await page.locator('#ficha.open').waitFor();
      assert.equal(await enfocado(page), 'h2#fichaTitulo[]', `${forma}: el foco no pasó al nombre`);
      // mientras está abierta, la foto de la lista se esconde (voló a la ficha); el precio ya se puede leer
      assert.equal(await page.locator('#d-coctel .dish-media .ph.oculta').count(), 1, `${forma}: la foto de la lista no voló`);
      assert.equal(await page.locator('#fichaPrecio').innerText(), '$189');
      await page.waitForTimeout(700);
      if (forma === 'botón') await page.locator('#ficha .ficha-cerrar').click();
      else if (forma === 'Escape') await page.keyboard.press('Escape');
      else await page.goBack();
      await cerrada(page, 'ficha');
      assert.equal(await enfocado(page), 'button[coctel]', `${forma}: el foco debió volver al nombre del platillo`);
      await page.waitForTimeout(600);
      assert.deepEqual(await limpia(), { copias: 0, ocultas: 0, vuelos: 0 }, `${forma}: quedó algo de la animación`);
    }
    // cerrar a media animación de apertura tampoco deja nada colgado
    await page.locator('#n-hamburguesa .abrir').click();
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(150);
    assert.deepEqual(await limpia(), { copias: 0, ocultas: 0, vuelos: 0 }, 'cerrar al vuelo dejó restos');
    await cerrar(page);
  });

  await prueba('agregar actualiza el contador al instante y la miniatura vuela a «Mi pedido»', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    await page.locator('#d-pizza .ctl-add').click();
    await page.locator('#bar:not(.off)').waitFor();
    assert.equal(await page.locator('#barN').innerText(), '1');
    assert.equal(await page.locator('#barT').innerText(), '$240');
    await page.waitForFunction(() => !document.querySelector('.vuelo'), null, { timeout: 3000 });
    // con la barra a la vista: la miniatura vuela y el número cambia de verdad al instante (lo que rueda es dibujo)
    await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.locator('#d-coctel .ctl-add').click();
    assert.equal(await page.locator('.vuelo').count(), 1, 'no voló la miniatura');
    assert.equal(await page.locator('#barN').innerText(), '2');
    assert.equal(await page.locator('#barT').innerText(), '$429');
    assert.match((await page.locator('#bar').textContent()) ?? '', /Mi pedido: 2 artículos, \$429/);
    await page.locator('#d-coctel [data-act="inc"]').click();
    assert.equal(await page.locator('#barN').innerText(), '3');
    assert.equal(await page.locator('#d-coctel .ctl-n').innerText(), '2');
    // al llegar se queda solo el texto real
    await page.waitForFunction(() => !document.querySelector('.vuelo') && !document.querySelector('#bar .odo'), null, { timeout: 3000 });
    assert.equal(await page.locator('#barN').textContent(), '3');
    assert.equal(await page.locator('#barT').textContent(), '$618');
    // quitar: el contador baja
    await page.locator('#d-coctel [data-act="dec"]').click();
    assert.equal(await page.locator('#barN').innerText(), '2');
    await page.waitForFunction(() => !document.querySelector('#bar .odo'), null, { timeout: 2000 });
    assert.equal(await page.locator('#barT').textContent(), '$429');
    await cerrar(page);
  });

  await prueba('mientras la ficha se cierra, la carta ya responde a un toque', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-hamburguesa').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const boton = await page.locator('#d-pizza .ctl-add').boundingBox();
    assert.ok(boton);
    await page.locator('#d-hamburguesa .dish-media .ph').click();
    await page.locator('#ficha.open').waitFor();
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    // un toque de verdad (en ese punto de la pantalla), no un clic que espera a que el botón se pueda tocar
    await page.mouse.click(boton.x + boton.width / 2, boton.y + boton.height / 2);
    await page.locator('#bar:not(.off)').waitFor({ timeout: 2000 });
    assert.equal(await page.locator('#barN').textContent(), '1');
    await page.waitForTimeout(700);
    await cerrar(page);
  });

  await prueba('Atrás con el buscador abierto lo cierra y no sale de la carta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/manifest.webmanifest`);
    await page.goto(`${BASE}/`);
    await page.locator('#buscarBtn').click();
    await page.locator('#q').fill('camaron');
    await page.goBack();
    await page.locator('#buscador').waitFor({ state: 'hidden' });
    assert.equal(new URL(page.url()).pathname, '/', 'salió de la carta');
    assert.equal(await page.locator('.list .dish:not([hidden])').count(), 17);
    // «Cerrar» no deja pasos sobrantes: después, Atrás ya sale a la página anterior
    await page.locator('#buscarBtn').click();
    await page.locator('#q').fill('pizza');
    await page.locator('#qClose').click();
    await page.waitForTimeout(200);
    await page.goBack();
    assert.match(page.url(), /manifest\.webmanifest$/);
    await cerrar(page);
  });

  await prueba('los avisos se oyen dentro de la capa abierta y, al agregar desde la ficha, en la carta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    await page.locator('#d-gobernador .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.locator('[data-line^="gobernador~"] [data-act="inc"]').click();
    await page.waitForFunction(() => /Taco gobernador: 2 en tu pedido/.test(document.querySelector('#pedido [data-live]')?.textContent ?? ''));
    await page.locator('[data-act="clear"]').click();
    await page.locator('[data-act="clear-yes"]').click();
    await page.waitForFunction(() => /Pedido vac/.test(document.querySelector('#pedido [data-live]')?.textContent ?? ''));
    await page.keyboard.press('Escape');
    await cerrada(page, 'pedido');
    await page.locator('#n-hamburguesa .abrir').click();
    await page.locator('#ficha.open').waitFor();
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    await page.waitForFunction(() => /Hamburguesa crujiente: 1 en tu pedido/.test(document.getElementById('live')?.textContent ?? ''));
    await cerrar(page);
  });

  await prueba('en la ficha, deslizar hacia arriba sobre la foto hace scroll y hacia abajo la cierra', async () => {
    const page = await telefono(b, { ...devices['iPhone SE'] });
    await page.goto(`${BASE}/`);
    await page.locator('#n-aguachile .abrir').click();
    await page.locator('#ficha.open').waitFor();
    await page.waitForTimeout(900);
    const caja = await page.locator('#fichaMedia').boundingBox();
    assert.ok(caja);
    const x = caja.x + caja.width / 2, y = caja.y + caja.height / 2;
    await page.mouse.move(x, y + 40);
    await page.mouse.down();
    await page.mouse.move(x, y - 20, { steps: 4 });
    await page.mouse.move(x, y - 80, { steps: 4 });
    await page.mouse.up();
    assert.ok(await page.evaluate(() => (document.querySelector('.ficha-scroll')?.scrollTop ?? 0) > 50), 'la foto no hizo scroll');
    assert.ok(await abierta(page, 'ficha'), 'deslizar hacia arriba no debe cerrar la ficha');
    await page.evaluate(() => document.querySelector('.ficha-scroll')?.scrollTo(0, 0));
    await page.waitForTimeout(300);
    const arriba = await page.locator('#fichaMedia').boundingBox();
    assert.ok(arriba);
    await page.mouse.move(x, arriba.y + 30);
    await page.mouse.down();
    await page.mouse.move(x, arriba.y + 230, { steps: 8 });
    await page.mouse.up();
    await cerrada(page, 'ficha');
    await cerrar(page);
  });

  await prueba('la ficha y agregar/quitar solo animan transform y opacity', async () => {
    const page = await telefono(b, { ...devices['iPhone 13'] });
    // cada cuadro se anota qué propiedades animan todas las animaciones de la página (WAAPI, transiciones y
    // animaciones de CSS, también las de pseudo-elementos)
    // (se anotan TODOS los destinos de cada propiedad, no solo el primero: el stroke-dashoffset solo se permite si
    // todos sus destinos son los trazos del aro, #fichaMedia > svg.aro > path)
    await page.addInitScript(() => {
      const w = window as unknown as { __props: Record<string, string[]>; __aro: Record<string, boolean> };
      w.__props = {};
      w.__aro = {};
      const describir = (a: Animation) => {
        const ef = a.effect as KeyframeEffect | null;
        const t = ef?.target as Element | null | undefined;
        return t ? `${t.tagName.toLowerCase()}${t.id ? `#${t.id}` : ''}.${String(t.getAttribute('class') ?? '').trim().split(/\s+/).join('.')}${ef?.pseudoElement ?? ''}` : '?';
      };
      const ver = () => {
        for (const a of document.getAnimations()) {
          const ef = a.effect as KeyframeEffect | null;
          const t = ef?.target as Element | null | undefined;
          // (la ola de las categorías y la sombra de su barra no son parte de esto)
          if (t?.closest('.catnav')) continue;
          const quien = describir(a);
          const esAro = !!t && !ef?.pseudoElement && t.matches('#fichaMedia > svg.aro > path');
          for (const k of ef?.getKeyframes() ?? []) {
            for (const prop of Object.keys(k)) {
              if (['offset', 'computedOffset', 'easing', 'composite'].includes(prop)) continue;
              const lista = (w.__props[prop] ??= []);
              if (!lista.includes(quien)) lista.push(quien);
              if (prop === 'strokeDashoffset') w.__aro[quien] = (w.__aro[quien] ?? true) && esAro;
            }
          }
        }
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
    await page.goto(`${BASE}/`);
    await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    // abrir desde la foto y cerrar con Escape; abrir desde el nombre y cerrar con la ✕; cerrar a media apertura
    await page.locator('#d-coctel .dish-media .ph').click();
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(300);
    await page.locator('#n-coctel .abrir').click();
    await page.waitForTimeout(700);
    await page.locator('#ficha .ficha-cerrar').click();
    await cerrada(page, 'ficha');
    await page.locator('#d-coctel .dish-media .ph').click();
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(300);
    // agregar → − n + → + → − → quitar el último
    const ctl = page.locator('#d-coctel .ctl');
    await ctl.locator('.ctl-add').click();
    await page.waitForTimeout(400);
    await ctl.locator('[data-act="inc"]').click();
    await page.waitForTimeout(300);
    await ctl.locator('[data-act="dec"]').click();
    await ctl.locator('[data-act="dec"]').click();
    await page.waitForTimeout(400);
    // agregar desde la ficha (la miniatura vuela mientras la hoja baja)
    await page.locator('#d-coctel .dish-media .ph').click();
    await page.waitForTimeout(700);
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    await page.waitForTimeout(900);
    const { props, aro } = await page.evaluate(() => {
      const w = window as unknown as { __props: Record<string, string[]>; __aro: Record<string, boolean> };
      return { props: w.__props, aro: w.__aro };
    });
    assert.ok(props['transform'] && props['opacity'], `no se registraron animaciones: ${JSON.stringify(props)}`);
    // el aro sí se dibujó (stroke-dashoffset), y solo en sus trazos
    assert.ok(props['strokeDashoffset']?.length, `el aro no se dibujó: ${JSON.stringify(props)}`);
    assert.deepEqual(Object.entries(aro).filter(([, ok]) => !ok).map(([k]) => k), [], 'stroke-dashoffset fuera de los trazos del aro');
    // (visibility es discreta: «− n +» se esconde del lector de pantalla y del foco al final de su fundido)
    const otras = Object.entries(props).filter(([k]) => !['transform', 'opacity', 'visibility', 'strokeDashoffset'].includes(k));
    assert.deepEqual(otras, [], 'animan propiedades que no son transform ni opacity');
    await cerrar(page);
  });

  await prueba('abrir y cerrar la ficha 10 veces seguidas no deja restos y la foto vuelve a su caja', async () => {
    const page = await telefono(b, { ...devices['iPhone 13'] });
    await page.goto(`${BASE}/`);
    await page.locator('#d-hamburguesa').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    const foto = page.locator('#d-hamburguesa .dish-media .ph');
    const antes = await foto.boundingBox();
    assert.ok(antes);
    const x = antes.x + antes.width / 2, y = antes.y + antes.height / 2;
    // toques de verdad en ese punto (sin esperar a que la foto se pueda tocar): a veces cae a media apertura, a
    // veces a medio cierre (y reabre desde donde va)
    const esperas = [60, 140, 90, 220, 40, 180, 110, 70, 260, 30];
    for (const [i, ms] of esperas.entries()) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(ms);
      if (i % 3 === 2) await page.locator('#ficha .ficha-cerrar').click({ timeout: 1000 }).catch(() => page.keyboard.press('Escape'));
      else await page.keyboard.press('Escape');
      await page.waitForTimeout(esperas[(i + 3) % esperas.length] ?? 50);
    }
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const ficha = document.getElementById('ficha') as HTMLDialogElement;
      const piezas = [...ficha.querySelectorAll<HTMLElement>(':scope > .hoja-in, :scope > .ficha-cerrar, :scope > .velo')];
      const ph = document.querySelector('#d-hamburguesa .dish-media .ph') as HTMLElement;
      const cs = getComputedStyle(ph);
      return {
        abierta: ficha.open,
        restos: ['.foto-vuela', '.oculta', '.vuelo', '.espera', '.saliendo', '.aro', '.odo'].filter((s) => document.querySelector(s)),
        enLinea: piezas.filter((el) => el.style.transform || el.style.opacity || el.style.willChange).map((el) => el.className),
        animando: document.getAnimations().filter((a) => a.playState !== 'finished' && ficha.contains((a.effect as KeyframeEffect | null)?.target as Node)).length,
        inerte: (document.getElementById('app') as HTMLElement).inert || ficha.inert,
        bloqueada: document.documentElement.classList.contains('locked'),
        foto: { t: cs.transform, v: cs.visibility, o: cs.opacity },
      };
    });
    assert.deepEqual(r, {
      abierta: false, restos: [], enLinea: [], animando: 0, inerte: false, bloqueada: false, foto: { t: 'none', v: 'visible', o: '1' },
    });
    const despues = await foto.boundingBox();
    assert.ok(despues);
    for (const k of ['x', 'y', 'width', 'height'] as const) assert.ok(Math.abs(despues[k] - antes[k]) < 0.5, `la foto no volvió a su caja: ${k} ${antes[k]} → ${despues[k]}`);
    // y la carta responde: la ficha vuelve a abrir y cerrar normal
    await foto.click();
    await page.locator('#ficha.open').waitFor();
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await cerrar(page);
  });

  /** El aro de la ficha: cuántos hay, sus trazos, si ya quedó fijo y cuántas animaciones vivas tiene. */
  const verAro = (page: Page) => page.evaluate(() => {
    const todos = document.querySelectorAll('.aro');
    const a = document.querySelector<SVGSVGElement>('#fichaMedia > svg.aro');
    const base = document.querySelector('#fichaMedia > .ph, #fichaMedia > .ficha-sin')?.getBoundingClientRect();
    const r = a?.getBoundingClientRect();
    return {
      n: todos.length,
      trazos: a ? [...a.querySelectorAll('path')].map((t) => t.getAttribute('class')) : [],
      fijo: !!a?.classList.contains('fijo'),
      vivas: a ? [a, ...a.querySelectorAll('path')].flatMap((e) => e.getAnimations()).length : 0,
      ajustado: !!(a && base && r && Math.abs(r.width - base.width) < 1 && Math.abs(r.height - base.height) < 1),
      antesDeAgarradera: !!a && a.nextElementSibling?.classList.contains('grab') === true,
    };
  });

  await prueba('el aro azul se dibuja al aterrizar, se queda quieto con la ficha abierta y se va al cerrar', async () => {
    const page = await telefono(b, { ...devices['iPhone 13'] });
    await page.goto(`${BASE}/`);
    await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.locator('#d-coctel .dish-media .ph').click();
    // al aterrizar ya está, con sus cuatro trazos (dos filos debajo y dos líneas), del tamaño de la foto
    await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro'), null, { timeout: 2000 });
    const recien = await verAro(page);
    assert.equal(recien.n, 1);
    assert.deepEqual(recien.trazos, ['aro-filo', 'aro-filo', 'aro-linea', 'aro-linea']);
    assert.ok(recien.ajustado, 'el aro no mide lo que la foto');
    assert.ok(recien.antesDeAgarradera, 'el aro debe ir debajo de la agarradera');
    // y se queda: dibujado completo, sin animaciones vivas
    await page.waitForTimeout(900);
    await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro.fijo'), null, { timeout: 1500 });
    assert.deepEqual(await verAro(page), { ...recien, fijo: true, vivas: 0 });
    // al cerrar se va sin restos
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(200);
    assert.equal((await verAro(page)).n, 0, 'quedó un aro después de cerrar');
    // otro platillo: exactamente un aro
    await page.locator('#d-atun').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await page.locator('#d-atun .dish-media .ph').click();
    await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro.fijo'), null, { timeout: 2500 });
    assert.equal((await verAro(page)).n, 1);
    // interrumpir: cerrar a media apertura y reabrir a medio cierre deja un solo aro, que termina fijo
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(250);
    const foto = page.locator('#d-atun .dish-media .ph');
    const caja = await foto.boundingBox();
    assert.ok(caja);
    for (const ms of [120, 520, 300]) {
      await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
      await page.waitForTimeout(ms);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(60);
    }
    await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro.fijo'), null, { timeout: 2500 });
    const tras = await verAro(page);
    assert.equal(tras.n, 1, 'quedó más de un aro');
    assert.equal(tras.vivas, 0);
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(200);
    assert.equal((await verAro(page)).n, 0);
    await cerrar(page);
  });

  await prueba('al cerrar con la foto volando, el aro se quita en el mismo cuadro: nunca se ve con la copia en el aire', async () => {
    const page = await telefono(b, { ...devices['iPhone 13'] });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.locator('#d-coctel .dish-media .ph').click();
    await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro.fijo') && !document.querySelector('.foto-vuela'), null, { timeout: 2500 });
    await page.evaluate(() => {
      const w = window as unknown as { __c: { copia: boolean; aro: boolean }[] };
      w.__c = [];
      const loop = () => {
        w.__c.push({ copia: !!document.querySelector('.foto-vuela'), aro: !!document.querySelector('#fichaMedia > svg.aro') });
        if (w.__c.length < 60) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    await page.waitForTimeout(300);
    const c = await page.evaluate(() => (window as unknown as { __c: { copia: boolean; aro: boolean }[] }).__c);
    assert.ok(c.some((x) => x.copia), 'la foto no regresó volando');
    assert.deepEqual(c.filter((x) => x.copia && x.aro), [], 'el aro se vio con la copia en el aire');
    await cerrar(page);
  });

  await prueba('el aro con «reducir movimiento» y en modo ligero: ya dibujado, sin animación', async () => {
    for (const modo of ['reducir', 'ligero'] as const) {
      const page = await telefono(b, { ...devices['iPhone 13'], ...(modo === 'reducir' ? { reducedMotion: 'reduce' as const } : {}) });
      if (modo === 'ligero') await page.addInitScript(() => { Object.defineProperty(navigator, 'deviceMemory', { value: 2, configurable: true }); });
      await page.goto(`${BASE}/`);
      await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(300);
      await page.locator('#d-coctel .dish-media .ph').click();
      await page.waitForFunction(() => !!document.querySelector('#fichaMedia > svg.aro'), null, { timeout: 2000 });
      const r = await verAro(page);
      assert.equal(r.n, 1, modo);
      assert.equal(r.fijo, true, `${modo}: el aro debe salir ya dibujado`);
      assert.equal(r.vivas, 0, `${modo}: el aro no debe animarse`);
      await page.keyboard.press('Escape');
      await cerrada(page, 'ficha');
      await page.waitForTimeout(200);
      assert.equal((await verAro(page)).n, 0, `${modo}: quedó un aro`);
      await cerrar(page);
    }
  });

  await prueba('el platillo en el pedido se marca en bruma y la ficha lo dice junto al precio', async () => {
    const page = await telefono(b, { ...devices['iPhone 13'] });
    await page.goto(`${BASE}/`);
    const capa = (sel: string, pseudo: string) => page.locator(sel).evaluate((el, ps) => getComputedStyle(el, ps).opacity, pseudo);
    await page.locator('#d-coctel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    assert.equal(await capa('#d-coctel', '::before'), '0');
    await page.locator('#d-coctel .ctl-add').click();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.dish:has(.ctl.on)').count(), 1);
    assert.equal(await capa('#d-coctel', '::before'), '1', 'falta el fondo bruma');
    assert.equal(await capa('#d-coctel .dish-media', '::before'), '1', 'falta el marco de la foto');
    // la ficha: «Ya tienes 1 en tu pedido» justo debajo del precio, visible, y #ficha[data-en-pedido]
    await page.locator('#n-coctel .abrir').click();
    await page.locator('#ficha.open').waitFor();
    const ya = await page.evaluate(() => {
      const el = document.getElementById('fichaYa') as HTMLElement;
      return {
        trasPrecio: el.previousElementSibling?.id === 'fichaPrecio',
        visible: el.getClientRects().length > 0,
        texto: el.textContent ?? '',
        palomita: !!el.querySelector('[aria-hidden="true"] svg'),
        marca: document.getElementById('ficha')?.hasAttribute('data-en-pedido'),
      };
    });
    assert.deepEqual({ ...ya, texto: /1/.test(ya.texto) }, { trasPrecio: true, visible: true, texto: true, palomita: true, marca: true });
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    // al quitarlo, todo vuelve
    await page.locator('#d-coctel [data-act="dec"]').click();
    await page.waitForTimeout(400);
    assert.equal(await capa('#d-coctel', '::before'), '0');
    assert.equal(await capa('#d-coctel .dish-media', '::before'), '0');
    await page.locator('#n-coctel .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.deepEqual(await page.evaluate(() => ({
      visible: (document.getElementById('fichaYa') as HTMLElement).getClientRects().length > 0,
      marca: document.getElementById('ficha')?.hasAttribute('data-en-pedido'),
    })), { visible: false, marca: false });
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    // la portada: el aro alrededor de la tarjeta
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(200);
    assert.equal(await capa('.hero', '::after'), '0');
    await page.locator('.hero .ctl-add').click();
    await page.waitForTimeout(400);
    assert.equal(await capa('.hero', '::after'), '1', 'falta el aro de la portada');
    await cerrar(page);
  });

  await prueba('al cerrar, la foto regresa opaca y la de la lista aparece en el mismo cuadro en que se quita la copia', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('#d-hamburguesa').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.locator('#d-hamburguesa .dish-media .ph').click();
    await page.locator('#ficha.open').waitFor();
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const w = window as unknown as { __cuadros: string[] };
      w.__cuadros = [];
      const lista = document.querySelector('#d-hamburguesa .dish-media .ph') as HTMLElement;
      const loop = () => {
        const fv = document.querySelector('.foto-vuela:not(.sale)');
        const vista = getComputedStyle(lista).opacity;
        w.__cuadros.push(fv ? `copia ${getComputedStyle(fv).opacity} lista ${vista}` : `sin copia lista ${vista}`);
        if (w.__cuadros.length < 50) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    await page.locator('#ficha .ficha-cerrar').click();
    await cerrada(page, 'ficha');
    await page.waitForTimeout(500);
    const cuadros = await page.evaluate(() => (window as unknown as { __cuadros: string[] }).__cuadros);
    const conCopia = cuadros.filter((c) => c.startsWith('copia'));
    assert.ok(conCopia.length > 3, 'la foto no regresó volando');
    // nunca se ven dos: con la copia en el aire, la de la lista está escondida y la copia no se funde
    assert.deepEqual(conCopia.filter((c) => c !== 'copia 1 lista 0'), [], 'la copia se fundió o la foto de la lista se vio a la vez');
    assert.ok(cuadros.slice(cuadros.lastIndexOf(conCopia.at(-1) ?? '') + 1).every((c) => c === 'sin copia lista 1'), 'la foto de la lista no volvió al quitar la copia');
    await cerrar(page);
  });

  await prueba('el precio de la ficha entra rodando (el odómetro sí anima)', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    await page.locator('#n-hamburguesa .abrir').click();
    await page.locator('#fichaPrecio .odo .rd').first().waitFor({ state: 'attached' });
    const animacion = await page.locator('#fichaPrecio .odo .rd').first().evaluate((el) => getComputedStyle(el, '::before').animationName);
    assert.equal(animacion, 'odo-vuelta');
    await cerrar(page);
  });

  await prueba('un doble toque en la foto o en el nombre deja la ficha abierta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    for (const sel of ['#d-coctel .dish-media .ph', '#n-atun .abrir', '#d-hamburguesa .dish-media .ph']) {
      await page.locator(sel).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(300);
      const c = await page.locator(sel).boundingBox();
      assert.ok(c);
      await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
      await page.waitForTimeout(120);
      await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
      await page.waitForTimeout(900);
      assert.equal(await abierta(page, 'ficha'), true, `${sel}: el segundo toque cerró la ficha`);
      await page.keyboard.press('Escape');
      await cerrada(page, 'ficha');
      await page.waitForTimeout(400);
    }
    await cerrar(page);
  });

  await prueba('con teclado, el foco no se sale de la ficha mientras sube', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('#n-hamburguesa .abrir').focus();
    // (cada elemento que recibe el foco desde que se abre: ninguno debe ser de la carta de atrás; antes de la ficha
    // solo queda la barra del navegador)
    await page.evaluate(() => {
      const w = window as unknown as { __foco: string[] };
      w.__foco = [];
      document.addEventListener('focusin', (e) => { const el = e.target as HTMLElement; if (!el.closest('#ficha')) w.__foco.push(el.outerHTML.slice(0, 80)); });
    });
    await page.keyboard.press('Enter');
    for (const tecla of ['Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) {
      await page.keyboard.press(tecla);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(600);
    const fuera = await page.evaluate(() => (window as unknown as { __foco: string[] }).__foco);
    // (el primer focusin es el del nombre antes de Enter: ya se registró antes de escuchar)
    assert.deepEqual(fuera, [], 'el foco pasó a la carta de atrás');
    await cerrar(page);
  });

  await prueba('recorrer la carta deslizando desde una foto no baja la foto grande de su ficha', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('#d-hamburguesa').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    const grandes = await page.locator('#d-hamburguesa .dish-media source[type="image/avif"]').evaluate((s) =>
      (s.getAttribute('srcset') ?? '').split(',').map((x) => x.trim().split(/\s+/)).filter(([, w]) => Number.parseInt(w ?? '0', 10) >= 720).map(([u]) => new URL(u ?? '', location.href).pathname));
    assert.ok(grandes.length > 0);
    const pedidas: string[] = [];
    page.on('request', (r) => pedidas.push(new URL(r.url()).pathname));
    const c = await page.locator('#d-hamburguesa .dish-media .ph').boundingBox();
    assert.ok(c);
    const cdp = await page.context().newCDPSession(page);
    const x = c.x + c.width / 2, y = c.y + c.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 30 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
    assert.equal(await abierta(page, 'ficha'), false);
    assert.deepEqual(pedidas.filter((p) => grandes.includes(p)), [], 'bajó la foto grande sin abrir la ficha');
    // un toque sí la prepara (y la ficha abre)
    await page.locator('#d-hamburguesa .dish-media .ph').tap();
    await page.locator('#ficha.open').waitFor();
    await cerrar(page);
  });

  await prueba('con «reducir movimiento» y teclado, el foco pasa a «+» al agregar y a «+ Agregar» al quitar el último', async () => {
    const page = await telefono(b, { reducedMotion: 'reduce' });
    await page.goto(`${BASE}/`);
    await page.locator('#d-coctel .ctl-add').focus();
    await page.keyboard.press('Enter');
    assert.equal(await enfocado(page), 'button[inc]');
    await page.locator('#d-coctel [data-act="dec"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await enfocado(page), 'button[add]');
    await cerrar(page);
  });

  await prueba('la primera carga solo baja las fuentes que se precargan', async () => {
    const page = await telefono(b);
    const pedidas: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('.woff2')) pedidas.push(new URL(r.url()).pathname); });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const precargadas = await page.locator('link[rel="preload"][as="font"]').evaluateAll((ls) => ls.map((l) => new URL((l as HTMLLinkElement).href).pathname));
    const extra = [...new Set(pedidas)].filter((f) => !precargadas.includes(f));
    assert.deepEqual(extra, [], 'fuentes que bajan al abrir sin precarga (no las cuenta npm run size)');
    // la foto de la portada se pide con prioridad y las de más abajo esperan a verse
    assert.equal(await page.locator('.hero img').getAttribute('fetchpriority'), 'high');
    assert.equal(await page.locator('#d-alitas img').getAttribute('loading'), 'lazy');
    await cerrar(page);
  });

  /* ================= pedidos por WhatsApp ================= */
  await prueba('comer aquí con ?mesa=7: la burbuja abre el paso 2, el mensaje lleva la mesa y «listo» no vacía', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?mesa=7&dia=martes`);
    await burbujaLista(page);
    await page.locator('#d-gobernador .ctl-add').click();
    await page.locator('#d-atun .ctl-add').click();
    await page.locator('#d-atun [data-act="inc"]').click();
    await page.waitForFunction(() => document.getElementById('waN')?.textContent === '3');
    assert.equal(await page.locator('#waBurbuja').getAttribute('aria-label'), 'Enviar mi pedido por WhatsApp: 3 artículos en tu pedido');
    await tocarBurbuja(page);
    await page.locator('#pedido.open[data-paso="2"]').waitFor();
    assert.equal(await page.locator('input[name="tipo"][value="aqui"]').isChecked(), true, 'con ?mesa= va «Comer aquí»');
    assert.equal(await page.locator('#pd-mesa').inputValue(), '7');
    assert.match(await page.locator('.tipo:has([value="aqui"]) small').innerText(), /Mesa 7/);
    // sin llenar nada: comer aquí no pide datos
    const { url, texto } = await enviar(page);
    assert.match(texto, /^\*Pedido Conchal · #[ACDEFHJKMNPRTUVWXY3479]{4}\*$/m);
    assert.match(texto, /^🍽️ \*Comer aquí · Mesa 7\*$/m);
    assert.match(texto, /^1 × Taco gobernador — \$95$/m);
    assert.match(texto, /^2 × Tostada de atún — \$240$/m);
    assert.match(texto, /^\*Total: \$335\*$/m);
    assert.match(texto, /^_Demo: precios de ejemplo\._$/m);
    await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
    const folio = /#([A-Z0-9]{4})/.exec(texto)?.[1];
    assert.match(await page.locator('.folio').innerText(), new RegExp(`${folio}.*Comer aquí.*\\$335`, 's'));
    assert.equal(await page.locator('#waOtraVez').getAttribute('href'), url, '«Intentar de nuevo» debe llevar la misma URL');
    // «Copiar el pedido»: el texto completo al portapapeles, y lo dice
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('#copiarBtn').click();
    await page.waitForFunction(() => document.querySelector('#pedido [data-live]')?.textContent === 'Copiado. Pégalo en WhatsApp.');
    assert.match(await page.locator('#copiarBtn').innerText(), /Copiado/);
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), texto);
    // «Seguir viendo la carta» cierra sin vaciar; la burbuja vuelve a «listo» (no cambió nada)
    await page.locator('#pedidoFoot .btn[data-close]').click();
    await cerrada(page, 'pedido');
    assert.equal(await page.locator('#barN').textContent(), '3');
    await page.locator('#waBurbuja:not(.fuera)').waitFor();
    await tocarBurbuja(page);
    await page.locator('#pedido.open[data-paso="listo"]').waitFor();
    // «Cambiar algo» regresa al paso 2; «o enséñaselo al mesero» abre la vista del mesero con la mesa
    await page.locator('[data-act="cambiar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.locator('#pd-nombre').fill('Ana');
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    const mesero = await page.locator('#meseroIn').innerText();
    assert.match(mesero, /Mesa 7/);
    assert.match(mesero, /Nombre: Ana/);
    await page.goBack();
    await cerrada(page, 'mesero');
    // con el nombre ya cambió: el mismo folio va «actualizado», también en «Intentar de nuevo», la vista previa y «Copiar»
    const otra = await enviar(page);
    assert.match(otra.texto, new RegExp(`^\\*Pedido Conchal · #${folio} · actualizado\\*$`, 'm'));
    await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
    assert.equal(await page.locator('#waOtraVez').getAttribute('href'), otra.url, '«Intentar de nuevo» perdió el «actualizado»');
    assert.match(await page.locator('.msj').textContent() ?? '', /· actualizado/);
    await page.locator('#copiarBtn').click();
    await page.waitForFunction(() => document.querySelector('#pedido [data-live]')?.textContent === 'Copiado. Pégalo en WhatsApp.');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), otra.texto);
    await cerrar(page);
  });

  await prueba('para llevar: el error lleva el foco al nombre y se borra al escribir; a una hora', async () => {
    const page = await iphone(b);
    // lunes 30 de noviembre de 2026, 14:00 en Hermosillo: abierto
    await page.clock.setFixedTime(new Date('2026-11-30T21:00:00Z'));
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Para llevar · lo antes posible');
    let salio = false;
    page.context().once('page', () => { salio = true; });
    await page.locator('#waEnviar').click();
    await page.waitForTimeout(300);
    assert.equal(salio, false, 'con errores no debe abrir WhatsApp');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'pd-nombre');
    const nombre = page.locator('#pd-nombre');
    assert.equal(await nombre.getAttribute('aria-invalid'), 'true');
    assert.match((await nombre.getAttribute('aria-describedby')) ?? '', /\bpd-nombre-err\b/);
    assert.equal(await page.locator('#pd-nombre-err').innerText(), 'Escribe tu nombre.');
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Falta un dato: tu nombre.');
    await page.waitForFunction(() => document.querySelector('#pedido [data-live]')?.textContent === 'Falta un dato: tu nombre.');
    await nombre.pressSequentially('Ana');
    assert.equal(await nombre.getAttribute('aria-invalid'), null);
    assert.equal(await page.locator('#pd-nombre-err').count(), 0);
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Para llevar · lo antes posible');
    await page.locator('input[name="cuando"][value="hora"]').check();
    const horas = await page.locator('#pd-hora option').allTextContents();
    assert.equal(horas[0], '14:30', 'la primera hora es ahora + 20 al cuarto siguiente');
    assert.equal(horas.at(-1), '21:30');
    await page.locator('#pd-hora').selectOption('15:00');
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Para llevar · 15:00');
    const { texto } = await enviar(page);
    assert.match(texto, /^🥡 \*Para llevar\*\nNombre: Ana\nHora: hoy a las 15:00$/m);
    assert.match(texto, /^¿Me confirman\? Gracias\.$/m);
    // en «listo», el aviso de antes («Falta un dato…») ya no está en la región que lee el lector de pantalla
    await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
    assert.doesNotMatch(await page.locator('#pedido [data-live]').textContent() ?? '', /Falta/);
    await cerrar(page);
  });

  await prueba('fuera de horario: aviso de cerrado, «cuando abran» y el envío no se bloquea', async () => {
    const page = await iphone(b);
    // lunes, 10:00 en Hermosillo: abre hoy a las 12:00
    await page.clock.setFixedTime(new Date('2026-11-30T17:00:00Z'));
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    assert.equal((await page.locator('.cerrado b').innerText()).trim(), 'Ahora está cerrado · abre hoy a las 12:00');
    await page.locator('input[name="tipo"][value="llevar"]').check();
    assert.match(await page.locator('.op:has([value="pronto"])').innerText(), /Cuando abran\s+Abre hoy a las 12:00 · listo ~20–30 min después/);
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Para llevar · cuando abran (12:00)');
    await page.locator('#pd-nombre').fill('Ana');
    const { texto } = await enviar(page);
    assert.match(texto, /^Hora: cuando abran \(12:00\)$/m);
    assert.match(texto, /^_Lo mando con el local cerrado: es para cuando abran \(12:00\)\._$/m);
    await cerrar(page);
  });

  await prueba('a domicilio: errores, ubicación, efectivo con cambio y datos recordados (y olvidados)', async () => {
    const page = await iphone(b, { permissions: ['geolocation'], geolocation: { latitude: 31.3172, longitude: -113.5374 } });
    await page.goto(`${BASE}/?dia=lunes`);
    await page.locator('#d-aguachile .ctl-add').click();
    await agregarAlitas(page);
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    await page.locator('#pd-nombre').fill('Ana Peña');
    await page.locator('#waEnviar').click();
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Faltan 3 datos: la calle, la colonia y cómo pagas.');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'pd-calle');
    assert.equal(await page.locator('#pd-colonia').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('input[name="pago"][aria-invalid="true"]').count(), 3);
    assert.equal(await page.locator('#pd-pago-err').innerText(), 'Elige cómo pagas.');
    await page.locator('#pd-calle').fill('Calle Sinaloa 123');
    await page.locator('#pd-colonia').fill('Centro');
    await page.locator('#pd-refs').fill('Casa azul,\nportón blanco');
    await page.locator('[data-act="ubic"]').click();
    await page.locator('.ubic-ok').waitFor();
    await page.locator('input[name="pago"][value="efectivo"]').check();
    await page.locator('#pd-cambio').fill('1000');
    assert.match(await page.locator('.res-t').innerText(), /\$405\s+\+ envío/);
    const { texto } = await enviar(page);
    assert.match(texto, /^Dirección: Calle Sinaloa 123, col\. Centro$/m);
    assert.match(texto, /^Referencias: Casa azul, · portón blanco$/m);
    assert.match(texto, /^Mapa: https:\/\/maps\.google\.com\/\?q=31\.31720,-113\.53740$/m);
    assert.match(texto, /^Pago: efectivo, paga con \$1,000$/m);
    assert.match(texto, /^☀️ El 2×1 de alitas es solo en el local: aquí va a precio normal\.$/m);
    assert.match(texto, /^\*Total: \$405 \+ envío\*$/m);
    // al volver: nombre, dirección, referencias y pago, sí; la ubicación y «con cuánto pagas», no
    await page.reload();
    await alPaso2(page);
    assert.equal(await page.locator('input[name="tipo"][value="domicilio"]').isChecked(), true);
    assert.equal(await page.locator('#pd-nombre').inputValue(), 'Ana Peña');
    assert.equal(await page.locator('#pd-calle').inputValue(), 'Calle Sinaloa 123');
    assert.equal(await page.locator('#pd-colonia').inputValue(), 'Centro');
    assert.equal(await page.locator('#pd-refs').inputValue(), 'Casa azul, portón blanco');
    assert.equal(await page.locator('input[name="pago"][value="efectivo"]').isChecked(), true);
    assert.equal(await page.locator('#pd-cambio').inputValue(), '');
    assert.equal(await page.locator('.ubic-ok').count(), 0);
    const guardado = await page.evaluate(() => localStorage.getItem('conchal-cliente-v1') ?? '');
    assert.doesNotMatch(guardado, /31\.3|1000|lat|cambio/);
    // «Olvidar mis datos»
    await page.locator('[data-act="olvidar"]').click();
    await page.waitForFunction(() => document.querySelector('#pedido [data-live]')?.textContent === 'Listo, olvidamos tus datos.');
    assert.equal(await page.locator('#pd-nombre').inputValue(), '');
    // entrar y salir de un campo (o elegir otra forma de pago) no vuelve a guardar lo que se pidió olvidar
    await page.locator('#pd-nombre').focus();
    await page.locator('#pd-calle').focus();
    await page.locator('input[name="pago"][value="tarjeta"]').check();
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => localStorage.getItem('conchal-cliente-v1')), null, '«Olvidar» se volvió a guardar');
    await page.reload();
    assert.equal(await page.evaluate(() => localStorage.getItem('conchal-cliente-v1')), null);
    await alPaso2(page);
    assert.equal(await page.locator('input[name="tipo"]:checked').count(), 0, 'sin datos guardados no hay tipo elegido');
    await cerrar(page);
  });

  await prueba('a domicilio sin permiso de ubicación: lo dice y se envía igual', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    await page.locator('[data-act="ubic"]').click();
    await page.locator('.ubic-fallo').waitFor();
    assert.equal(await page.locator('.ubic-fallo').innerText(), 'No pudimos usar tu ubicación; con la dirección basta.');
    assert.equal(await page.locator('[data-act="ubic"]').count(), 1, 'el botón se queda');
    await page.locator('#pd-nombre').fill('Ana');
    await page.locator('#pd-calle').fill('Calle 13 #45');
    await page.locator('#pd-colonia').fill('Centro');
    await page.locator('input[name="pago"][value="tarjeta"]').check();
    const { texto } = await enviar(page);
    assert.doesNotMatch(texto, /Mapa:/);
    assert.match(texto, /^Dirección: Calle 13 #45, col\. Centro$/m);
    assert.match(texto, /^Pago: tarjeta \(terminal\)$/m);
    await cerrar(page);
  });

  await prueba('paso 1 ↔ 2: Continuar, ‹ y Atrás regresan sin cerrar; otro Atrás cierra; ✕ no deja pasos', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/manifest.webmanifest`);
    await page.goto(`${BASE}/`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('#pedAtras').click();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    assert.ok(await abierta(page, 'pedido'));
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.goBack();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    assert.ok(await abierta(page, 'pedido'), 'Atrás en el paso 2 no debe cerrar');
    await page.goBack();
    await cerrada(page, 'pedido');
    assert.equal(new URL(page.url()).pathname, '/');
    // cerrar con la ✕ desde el paso 2 quita sus dos pasos del historial
    await alPaso2(page);
    await page.locator('#pedCerrar').click();
    await cerrada(page, 'pedido');
    await page.waitForTimeout(200);
    await page.goBack();
    assert.match(page.url(), /manifest\.webmanifest$/);
    await cerrar(page);
  });

  await prueba('la burbuja: sin pedido abre el chat con el saludo; va junto a la barra y se esconde con las capas', async () => {
    for (const ancho of [320, 390]) {
      const page = await iphone(b, { viewport: { width: ancho, height: ancho === 320 ? 568 : 664 } });
      await page.goto(`${BASE}/`);
      await burbujaLista(page);
      const href = (await page.locator('#waBurbuja').getAttribute('href')) ?? '';
      assert.ok(href.startsWith('https://wa.me/?text='), href);
      assert.equal(decodeURIComponent(href.split('text=')[1] ?? ''), 'Hola Conchal 👋 Tengo una pregunta:');
      assert.equal(await page.locator('#waBurbuja').getAttribute('aria-label'), 'Escríbenos por WhatsApp');
      const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#waBurbuja').click()]);
      assert.match(decodeURIComponent(pop.url()), /Hola Conchal/);
      await pop.close();
      // con la barra: a su derecha, en el mismo renglón, sin tocarla, dentro de la columna
      await page.locator('#d-pizza .ctl-add').click();
      await page.locator('#bar:not(.off)').waitFor();
      await page.waitForTimeout(500);
      const cajas = await page.evaluate(() => {
        const r = (sel: string) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
        return { burbuja: r('#waBurbuja .wa-cara'), bar: r('#bar'), ancho: innerWidth };
      });
      const { burbuja: w, bar } = cajas;
      assert.ok(w && bar);
      assert.ok(bar.x + bar.w + 6 <= w.x, `${ancho}: la burbuja toca la barra (${bar.x + bar.w} > ${w.x})`);
      assert.ok(Math.abs(bar.y + bar.h / 2 - (w.y + w.h / 2)) <= 1, `${ancho}: la burbuja no va en el renglón de la barra`);
      assert.ok(w.x >= 0 && w.x + w.w <= cajas.ancho - 12, `${ancho}: la burbuja se sale de la columna`);
      assert.ok(w.w >= 44 && w.h >= 44);
      // hasta abajo: ni «Instalar» ni lo último de la carta quedan debajo de la burbuja
      await page.evaluate(() => {
        (document.getElementById('instalar') as HTMLElement).hidden = false;
        (document.getElementById('instalarBtn') as HTMLElement).hidden = false;
        scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.waitForTimeout(300);
      const fin = await page.evaluate(() => {
        const w = (document.querySelector('#waBurbuja .wa-cara') as HTMLElement).getBoundingClientRect();
        const ins = (document.getElementById('instalarBtn') as HTMLElement).getBoundingClientRect();
        const ultimo = [...document.querySelectorAll('#visit .legal')].at(-1)?.getBoundingClientRect();
        const choca = (a: DOMRect, b: DOMRect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
        return { instalar: choca(w, ins), ultimo: ultimo ? ultimo.bottom <= w.top : false };
      });
      assert.deepEqual(fin, { instalar: false, ultimo: true }, `${ancho}: la burbuja tapa contenido al final`);
      // se esconde con la hoja, la ficha y el mesero
      const oculta = () => page.evaluate(() => {
        const a = document.getElementById('waBurbuja') as HTMLElement;
        return getComputedStyle(a.querySelector('.wa-cara') as HTMLElement).opacity === '0' && getComputedStyle(a).pointerEvents === 'none' && a.getAttribute('aria-hidden') === 'true';
      });
      await page.locator('#bar').click();
      await page.locator('#pedido.open').waitFor();
      await page.waitForTimeout(300);
      assert.equal(await oculta(), true, `${ancho}: se ve con la hoja abierta`);
      await page.locator('[data-act="continuar"]').click();
      await page.locator('input[name="tipo"][value="aqui"]').check();
      await page.locator('[data-act="waiter"]').click();
      await page.locator('#mesero.open').waitFor();
      assert.equal(await oculta(), true, `${ancho}: se ve con la vista del mesero`);
      await page.keyboard.press('Escape');
      await cerrada(page, 'mesero');
      await page.keyboard.press('Escape');
      await cerrada(page, 'pedido');
      await page.waitForTimeout(300);
      assert.equal(await oculta(), false, `${ancho}: no regresó al cerrar`);
      await page.locator('#n-pizza .abrir').click();
      await page.locator('#ficha.open').waitFor();
      await page.waitForTimeout(300);
      assert.equal(await oculta(), true, `${ancho}: se ve con la ficha`);
      await cerrar(page);
    }
  });

  await prueba('la burbuja espera a que termine la intro', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?intro=1`, { waitUntil: 'commit' });
    await page.locator('#intro').waitFor({ state: 'visible', timeout: 3000 });
    await page.waitForTimeout(400);
    const durante = await page.evaluate(() => {
      const a = document.getElementById('waBurbuja') as HTMLElement;
      return { espera: a.classList.contains('espera'), op: getComputedStyle(a.querySelector('.wa-cara') as HTMLElement).opacity, pe: getComputedStyle(a).pointerEvents };
    });
    assert.deepEqual(durante, { espera: true, op: '0', pe: 'none' }, 'se ve durante la intro');
    await page.locator('#intro').waitFor({ state: 'detached', timeout: 6000 });
    await page.waitForFunction(() => {
      const a = document.getElementById('waBurbuja') as HTMLElement;
      return !a.classList.contains('espera') && getComputedStyle(a.querySelector('.wa-cara') as HTMLElement).opacity === '1';
    }, null, { timeout: 3000 });
    await cerrar(page);
  });

  await prueba('?wa= fija un número de prueba solo en la demo, y sale de la dirección', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?wa=6381234567&dia=martes`);
    assert.equal(new URL(page.url()).search, '?dia=martes');
    assert.ok(((await page.locator('#waBurbuja').getAttribute('href')) ?? '').startsWith('https://wa.me/526381234567?text='));
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    assert.match(await page.locator('.demo-wa').innerText(), /Demo: se envía al número de prueba 638 123 4567\./);
    await page.locator('input[name="tipo"][value="aqui"]').check();
    assert.ok(((await page.locator('#waEnviar').getAttribute('href')) ?? '').startsWith('https://wa.me/526381234567?text='));
    // al recargar (sin ?wa=) sigue en esta pestaña
    await page.reload();
    assert.ok(((await page.locator('#waBurbuja').getAttribute('href')) ?? '').startsWith('https://wa.me/526381234567?text='));
    await cerrar(page);
    // sin demo se ignora (y también sale de la dirección)
    const sin = await iphone(b);
    await sin.route(`${BASE}/**`, async (route) => {
      if (!route.request().isNavigationRequest()) { await route.continue(); return; }
      const r = await route.fetch();
      const html = (await r.text()).replace('"demo":true', '"demo":false');
      await route.fulfill({ response: r, body: html });
    });
    await sin.goto(`${BASE}/?wa=6381234567`);
    assert.equal(new URL(sin.url()).search, '');
    assert.ok(((await sin.locator('#waBurbuja').getAttribute('href')) ?? '').startsWith('https://wa.me/?text='));
    assert.equal(await sin.evaluate(() => sessionStorage.getItem('conchal-wa-prueba-v1')), null);
    await cerrar(sin);
  });

  await prueba('pedido con «reducir movimiento»: ninguna animación pasa de 120 ms ni se desplaza; sin temblor', async () => {
    const page = await iphone(b, { reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      const w = window as unknown as { __anims: string[] };
      w.__anims = [];
      const ver = () => {
        for (const a of document.getAnimations()) {
          const ef = a.effect as KeyframeEffect | null;
          const dur = Number(ef?.getTiming().duration ?? 0);
          const mueve = (ef?.getKeyframes() ?? []).some((k) => typeof k['transform'] === 'string' && /translate\((?!0px, 0px)|scale\((?!1\))/.test(String(k['transform'])));
          const id = `${(ef?.target as Element | null)?.className ?? '?'}|${dur}|${mueve}`;
          if (!w.__anims.includes(id)) w.__anims.push(id);
        }
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    await page.locator('#waEnviar').click();
    await page.waitForTimeout(300);
    await page.locator('#pd-nombre').fill('Ana');
    await enviar(page);
    await page.locator('#pedido[data-paso="listo"]').waitFor();
    await page.waitForTimeout(300);
    const anims = await page.evaluate(() => (window as unknown as { __anims: string[] }).__anims);
    // (las transiciones de CSS quedan en 1 ms: global.css)
    const malas = anims.filter((a) => { const [, dur, mueve] = a.split('|'); return Number(dur) > 120 || (Number(dur) > 1 && mueve === 'true'); });
    assert.deepEqual(malas, [], 'animaciones largas o con desplazamiento');
    await cerrar(page);
  });

  await prueba('el pedido y la burbuja solo animan transform y opacity', async () => {
    const page = await iphone(b, { permissions: ['geolocation'], geolocation: { latitude: 31.3, longitude: -113.5 } });
    await page.addInitScript(() => {
      const w = window as unknown as { __props: Record<string, string> };
      w.__props = {};
      const ver = () => {
        for (const a of document.getAnimations()) {
          const ef = a.effect as KeyframeEffect | null;
          const t = ef?.target as Element | null | undefined;
          if (t?.closest('.catnav')) continue;
          for (const k of ef?.getKeyframes() ?? []) {
            for (const prop of Object.keys(k)) {
              if (['offset', 'computedOffset', 'easing', 'composite'].includes(prop)) continue;
              w.__props[prop] ??= `${t?.tagName}.${String(t?.className)}${ef?.pseudoElement ?? ''}`;
            }
          }
        }
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
      // la burbuja entra como en un teléfono (sin el aviso de navegador automatizado, con su «hola»)
    });
    await page.goto(`${BASE}/?dia=lunes`);
    await burbujaLista(page);
    for (const id of ['atun', 'aguachile']) await page.locator(`#d-${id} .ctl-add`).click();
    await agregarAlitas(page);
    await page.waitForTimeout(700);
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.waitForTimeout(400);
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.waitForTimeout(500);
    for (const tp of ['aqui', 'llevar', 'domicilio']) { await page.locator(`input[name="tipo"][value="${tp}"]`).check(); await page.waitForTimeout(260); }
    await page.locator('#waEnviar').click();
    await page.waitForTimeout(400);
    await page.locator('#pd-nombre').fill('Ana');
    await page.locator('#pd-calle').fill('Calle 13');
    await page.locator('#pd-colonia').fill('Centro');
    await page.locator('input[name="pago"][value="efectivo"]').check();
    await page.locator('[data-act="ubic"]').click();
    await page.locator('.ubic-ok').waitFor();
    await enviar(page);
    await page.locator('#pedido[data-paso="listo"]').waitFor();
    await page.waitForTimeout(700);
    await page.locator('#pedAtras').click();
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await cerrada(page, 'pedido');
    await page.waitForTimeout(500);
    const props = await page.evaluate(() => (window as unknown as { __props: Record<string, string> }).__props);
    assert.ok(props['transform'] && props['opacity'], `no se registraron animaciones: ${JSON.stringify(props)}`);
    const otras = Object.entries(props).filter(([k]) => !['transform', 'opacity', 'visibility'].includes(k));
    assert.deepEqual(otras, [], 'animan propiedades que no son transform ni opacity');
    await cerrar(page);
  });

  await prueba('nada se sale de lo ancho en el paso 1, los tres tipos, el error, cerrado y «listo» (320 y 390)', async () => {
    for (const ancho of [320, 390]) {
      const page = await iphone(b, { viewport: { width: ancho, height: ancho === 320 ? 568 : 664 } });
      await page.clock.setFixedTime(new Date('2026-11-30T17:00:00Z'));
      await page.goto(`${BASE}/?mesa=12&dia=lunes`);
      for (const id of ['atun', 'aguachile']) await page.locator(`#d-${id} .ctl-add`).click();
    await agregarAlitas(page);
      const revisar = async (pantalla: string) => {
        await page.waitForTimeout(450);
        const r = await page.evaluate(() => {
          const hoja = document.querySelector('#pedido .hoja-in') as HTMLElement;
          const borde = hoja.getBoundingClientRect().right + 0.5;
          const fuera = [...hoja.querySelectorAll<HTMLElement>('*')].filter((el) => {
            if (el.closest('.sr, [hidden], svg, .sheet-body > * > .ph *') || !el.getClientRects().length) return false;
            return el.getBoundingClientRect().right > borde;
          }).map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
          const checks = [...hoja.querySelectorAll<HTMLElement>('.tipo-ok')].filter((c) => c.getBoundingClientRect().right > (c.closest('.tipo') as HTMLElement).getBoundingClientRect().right + 0.5 || c.getBoundingClientRect().top < (c.closest('.tipo') as HTMLElement).getBoundingClientRect().top - 0.5).length;
          // el contenido de cada botón (texto e íconos) cabe dentro de su padding: scrollWidth no lo ve, porque el
          // contenido puede invadir el padding sin rebasar el borde («Intentar de nuevo» a 390 pisaba la orilla)
          const apretados = [...hoja.querySelectorAll<HTMLElement>('.btn')].filter((btn) => {
            if (!btn.getClientRects().length || btn.closest('[hidden]')) return false;
            const cs = getComputedStyle(btn);
            const caja = btn.getBoundingClientRect();
            const izq = caja.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) - 0.5;
            const der = caja.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight) + 0.5;
            const rects: DOMRect[] = [];
            const w = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
            for (let t = w.nextNode(); t; t = w.nextNode()) {
              if (!t.textContent?.trim() || t.parentElement?.closest('.sr')) continue;
              const rg = document.createRange();
              rg.selectNodeContents(t);
              rects.push(...rg.getClientRects());
            }
            btn.querySelectorAll('svg').forEach((s) => rects.push(...s.getClientRects()));
            return rects.some((x) => x.width > 0 && (x.left < izq || x.right > der));
          }).map((el) => `${el.id || el.className}: ${el.textContent?.trim()}`);
          return { ancho: document.documentElement.scrollWidth - innerWidth, fuera: fuera.slice(0, 5), checks, apretados };
        });
        assert.deepEqual(r, { ancho: 0, fuera: [], checks: 0, apretados: [] }, `${ancho} px, ${pantalla}`);
      };
      await page.locator('#bar').click();
      await page.locator('#pedido.open').waitFor();
      await revisar('paso 1');
      await page.locator('[data-act="continuar"]').click();
      await page.locator('#pedido[data-paso="2"]').waitFor();
      await revisar('paso 2 cerrado, comer aquí');
      for (const tp of ['llevar', 'domicilio']) { await page.locator(`input[name="tipo"][value="${tp}"]`).check(); await revisar(`paso 2, ${tp}`); }
      await page.locator('#waEnviar').click();
      await revisar('error');
      await page.locator('#pd-nombre').fill('Ana María de los Ángeles Peñaloza');
      await page.locator('#pd-calle').fill('Boulevard Benito Juárez García esquina con Calle Sinaloa 1234');
      await page.locator('#pd-colonia').fill('Fraccionamiento Las Conchas');
      await page.locator('input[name="pago"][value="efectivo"]').check();
      await enviar(page);
      await page.locator('#pedido[data-paso="listo"]').waitFor();
      await page.locator('.vista summary').click();
      await revisar('listo');
      await cerrar(page);
    }
  });

  await prueba('con el teclado (visualViewport): la hoja sube, el pie se compacta y el campo no queda tapado', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    // un visualViewport falso: en Chromium no hay teclado de iOS que lo cambie
    await page.evaluate(() => {
      const vv = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
      (window as unknown as { __vv: typeof vv }).__vv = vv;
    });
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    await page.locator('#pd-nombre').focus();
    await page.evaluate(() => {
      const vv = (window as unknown as { __vv: EventTarget & { height: number } }).__vv;
      vv.height = innerHeight - 320;
      vv.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => document.documentElement.classList.contains('teclado'));
    const r = await page.evaluate(() => {
      const dlg = document.getElementById('pedido') as HTMLElement;
      const campo = (document.getElementById('pd-nombre') as HTMLElement).getBoundingClientRect();
      const pie = (document.getElementById('pedidoFoot') as HTMLElement).getBoundingClientRect();
      const velo = (dlg.querySelector('.velo') as HTMLElement).getBoundingClientRect();
      return {
        sube: dlg.style.getPropertyValue('--teclado'),
        // lo que sube es la hoja blanca: el <dialog> no se transforma y el velo sigue tapando toda la carta
        dialogo: getComputedStyle(dlg).transform,
        velo: velo.top <= 0 && velo.bottom >= innerHeight,
        hojaAbajo: Math.round((dlg.querySelector('.hoja-in') as HTMLElement).getBoundingClientRect().bottom) - (innerHeight - 320),
        resumen: getComputedStyle(document.querySelector('#pedidoFoot .resumen') as HTMLElement).display,
        tapado: campo.bottom > pie.top,
        visible: pie.bottom <= innerHeight - 320 + 1,
        // (el teclado tapa la barra de inicio: el pie no deja su relleno)
        piePad: getComputedStyle(document.getElementById('pedidoFoot') as HTMLElement).paddingBottom,
        boton: (document.getElementById('waEnviar') as HTMLElement).getBoundingClientRect().height,
      };
    });
    assert.deepEqual(r, { sube: '-320px', dialogo: 'none', velo: true, hojaAbajo: 0, resumen: 'none', tapado: false, visible: true, piePad: '10px', boton: 50 });
    await page.evaluate(() => {
      const vv = (window as unknown as { __vv: EventTarget & { height: number } }).__vv;
      vv.height = innerHeight;
      vv.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => !document.documentElement.classList.contains('teclado') && !(document.getElementById('pedido') as HTMLElement).style.getPropertyValue('--teclado'));
    await cerrar(page);
  });

  await prueba('en inglés la interfaz va en inglés y el mensaje en español', async () => {
    const page = await iphone(b, { locale: 'en-US' });
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await page.locator('#bar').click();
    assert.equal(await page.locator('#pedidoTitulo').innerText(), 'Your order');
    assert.match(await page.locator('[data-act="continuar"]').innerText(), /Continue/);
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    assert.equal(await page.locator('#pedidoTitulo').innerText(), 'How do you want it?');
    assert.match(await page.locator('.tipos').innerText(), /Dine in[\s\S]*Pickup[\s\S]*Delivery/);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    assert.match(await page.locator('label[for="pd-nombre"]').innerText(), /Your name/);
    assert.match(await page.locator('#waEnviar').innerText(), /Send order on WhatsApp/);
    await page.locator('#pd-nombre').fill('Ann');
    const { texto } = await enviar(page);
    assert.match(texto, /^🥡 \*Para llevar\*\nNombre: Ann$/m);
    assert.match(texto, /^1 × Pizza/m);
    assert.equal(await page.locator('#listoTit').innerText(), 'We opened WhatsApp with your order');
    await cerrar(page);
  });

  await prueba('accesibilidad del pedido: radios con nombre, etiquetas, objetivos de 44 px y letra de 16 px o más', async () => {
    const page = await iphone(b, { viewport: { width: 320, height: 568 } });
    await page.goto(`${BASE}/?dia=martes`);
    await burbujaLista(page);
    for (const id of ['atun', 'pizza']) await page.locator(`#d-${id} .ctl-add`).click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    const chicos = (sel: string) => page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)]
      .filter((el) => el.getClientRects().length && !el.closest('[hidden]'))
      .map((el) => ({ el: `${el.tagName.toLowerCase()}.${el.className} «${(el.textContent ?? '').trim().slice(0, 20)}»`, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 - 0.5 || r.height < 44 - 0.5).map(({ el, r }) => `${el} ${Math.round(r.width)}×${Math.round(r.height)}`), sel);
    assert.deepEqual(await chicos('#pedido button, #pedido a, #pedido .ctl, #waBurbuja'), [], 'objetivos de menos de 44 px en el paso 1');
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    // «Ver»: su nombre accesible empieza con lo que se ve (Control por voz: «tocar Ver»)
    const ver = await page.locator('[data-act="ver"]').evaluate((el) => ({ visto: (el as HTMLElement).innerText.trim(), nombre: el.getAttribute('aria-label') ?? '' }));
    assert.ok(ver.nombre.startsWith(ver.visto), `«${ver.nombre}» no empieza con «${ver.visto}»`);
    for (const tp of ['aqui', 'llevar', 'domicilio']) {
      await page.locator(`input[name="tipo"][value="${tp}"]`).check();
      if (tp === 'llevar') await page.locator('input[name="cuando"][value="hora"]').check().catch(() => undefined);
      if (tp === 'domicilio') await page.locator('input[name="pago"][value="efectivo"]').check();
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const dlg = document.getElementById('pedido') as HTMLElement;
        const radios = [...dlg.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
        const campos = [...dlg.querySelectorAll<HTMLElement>('input:not([type="radio"]), select, textarea')];
        return {
          radiosSinNombre: radios.filter((x) => !x.name || !x.closest('label')).length,
          sinEtiqueta: campos.filter((x) => !(x as HTMLInputElement).labels?.length && !x.getAttribute('aria-label')).map((x) => x.id),
          letraChica: campos.filter((x) => Number.parseFloat(getComputedStyle(x).fontSize) < 16).map((x) => x.id),
        };
      });
      assert.deepEqual(r, { radiosSinNombre: 0, sinEtiqueta: [], letraChica: [] }, tp);
      assert.deepEqual(await chicos('#pedido button, #pedido a, #pedido .tipo, #pedido .op'), [], `objetivos de menos de 44 px (${tp})`);
    }
    await cerrar(page);
  });

  await prueba('la burbuja va en el renglón de la barra: sin encimarse, siempre a la vista y sin moverse (320 y 390)', async () => {
    for (const [ancho, alto] of [[320, 568], [390, 664], [390, 844]] as const) {
      const page = await iphone(b, { viewport: { width: ancho, height: alto } });
      await page.goto(`${BASE}/?dia=martes`);
      await burbujaLista(page);
      const caja = () => page.evaluate(() => {
        const w = (document.getElementById('waBurbuja') as HTMLElement).getBoundingClientRect();
        const bar = document.getElementById('bar') as HTMLElement;
        const r = bar.getBoundingClientRect();
        const cara = getComputedStyle(document.querySelector('#waBurbuja .wa-cara') as HTMLElement);
        const desborda = [...bar.children].filter((c) => {
          const k = (c as HTMLElement).getBoundingClientRect();
          return k.width && (k.right > r.right + 0.5 || k.left < r.left - 0.5);
        }).length + (bar.scrollWidth > bar.clientWidth + 1 ? 1 : 0);
        return { w: { x: w.left, y: w.top, r: w.right, b: w.bottom }, bar: { x: r.left, y: r.top, r: r.right, b: r.bottom }, opacidad: cara.opacity, desborda, vw: innerWidth, vh: innerHeight };
      });
      const vacio = await caja();
      assert.equal(vacio.opacidad, '1', `${ancho}: la burbuja se ve`);
      assert.ok(vacio.w.r <= vacio.vw - 11 && vacio.w.b <= vacio.vh, `${ancho}: dentro de la pantalla`);
      // un platillo caro para el total más largo
      await page.locator('#d-atun .ctl-add').click();
      for (let i = 0; i < 9; i++) await page.locator('#d-atun [data-act="inc"]').click();
      await page.locator('#bar:not(.off)').waitFor();
      // (con la barra quieta: sin el latido de cuando aterriza la miniatura)
      await page.waitForFunction(() => !document.getAnimations().some((a) => (a.effect as KeyframeEffect | null)?.target === document.getElementById('bar') || (a.effect as KeyframeEffect | null)?.target?.classList?.contains('vuela')));
      await page.waitForTimeout(300);
      await page.waitForFunction(() => !(document.getElementById('bar') as HTMLElement).getAnimations().length);
      const lleno = await caja();
      assert.deepEqual(lleno.w, vacio.w, `${ancho}: la burbuja no se mueve cuando entra la barra`);
      assert.ok(lleno.bar.r + 6 <= lleno.w.x, `${ancho}: la barra termina antes de la burbuja (${lleno.bar.r} / ${lleno.w.x})`);
      assert.ok(Math.abs((lleno.bar.y + lleno.bar.b) / 2 - (lleno.w.y + lleno.w.b) / 2) <= 1, `${ancho}: centradas en el mismo renglón`);
      assert.equal(lleno.desborda, 0, `${ancho}: el contenido de la barra cabe`);
      // al recorrer la carta la burbuja sigue a la vista y en su lugar
      for (const y of [400, 1200, 2400, 99999]) {
        await page.evaluate((yy) => scrollTo(0, yy), y);
        await page.waitForTimeout(120);
        const k = await caja();
        assert.equal(k.opacidad, '1', `${ancho} @${y}: la burbuja se ve`);
        assert.deepEqual(k.w, vacio.w, `${ancho} @${y}: la burbuja no se mueve`);
      }
      // hasta abajo, lo último de la carta queda arriba del renglón de la barra
      const libre = await page.evaluate(() => {
        const bar = (document.getElementById('bar') as HTMLElement).getBoundingClientRect();
        const ult = [...document.querySelectorAll<HTMLElement>('main > *, .app > *')].filter((e) => e.getBoundingClientRect().height && getComputedStyle(e).position !== 'fixed').pop();
        return ult ? ult.getBoundingClientRect().bottom <= bar.top + 1 : true;
      });
      assert.ok(libre, `${ancho}: el final de la carta no queda debajo de la barra`);
      await cerrar(page);
    }
  });

  await prueba('un doble toque en «Continuar» no deja un paso de más: el primer ‹ regresa', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.waitForTimeout(400);
    const btn = await page.locator('[data-act="continuar"]').boundingBox();
    assert.ok(btn);
    await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
    await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor();
    await page.waitForTimeout(500);
    const pasos = await page.evaluate(() => (history.state as { paso?: unknown } | null)?.paso);
    assert.equal(pasos, 2);
    await page.locator('#pedAtras').click();
    await page.locator('#pedido[data-paso="1"]').waitFor({ timeout: 2000 });
    // y otro Atrás cierra (no queda un paso 2 escondido en el historial)
    await page.goBack();
    await cerrada(page, 'pedido');
    await cerrar(page);
  });

  await prueba('cambio de vista: la hoja se desliza a su nuevo alto y ‹ entra con lo demás (solo transform y opacity)', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.waitForTimeout(500);
    const antes = await page.evaluate(() => (document.querySelector('#pedido .hoja-in') as HTMLElement).getBoundingClientRect().top);
    await page.locator('[data-act="continuar"]').click();
    // en el cuadro en que se pinta el paso 2: la hoja todavía está donde estaba y ‹ está transparente
    const visto = await page.evaluate(() => new Promise<{ top: number; atras: number; props: string[] }>((listo) => {
      const hoja = document.querySelector('#pedido .hoja-in') as HTMLElement;
      const atras = document.getElementById('pedAtras') as HTMLElement;
      const mirar = () => {
        if (atras.hidden) { requestAnimationFrame(mirar); return; }
        const props = [...hoja.getAnimations(), ...atras.getAnimations()].flatMap((a) => ((a.effect as KeyframeEffect).getKeyframes()).flatMap((k) => Object.keys(k).filter((x) => !['offset', 'easing', 'composite', 'computedOffset'].includes(x))));
        listo({ top: hoja.getBoundingClientRect().top, atras: Number(getComputedStyle(atras).opacity), props: [...new Set(props)].sort() });
      };
      mirar();
    }));
    assert.ok(Math.abs(visto.top - antes) < 30, `la hoja brincó de ${antes} a ${visto.top} en un cuadro`);
    assert.ok(visto.atras < 0.5, `‹ apareció de golpe (opacidad ${visto.atras})`);
    assert.deepEqual(visto.props, ['opacity', 'transform']);
    await page.waitForTimeout(600);
    const despues = await page.evaluate(() => ({
      top: (document.querySelector('#pedido .hoja-in') as HTMLElement).getBoundingClientRect().top,
      flip: (document.querySelector('#pedido .hoja-in') as HTMLElement).classList.contains('flip'),
    }));
    assert.ok(despues.top < antes - 50, 'la hoja no llegó a su alto del paso 2');
    assert.equal(despues.flip, false);
    await cerrar(page);
  });

  await prueba('enviar, recargar (el iPhone al volver de WhatsApp), cambiar y reenviar: mismo folio «actualizado»', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-atun .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    await page.locator('#pd-nombre').fill('Ana Peña');
    const uno = await enviar(page);
    const folio = /#([A-Z0-9]{4})/.exec(uno.texto)?.[1];
    assert.ok(folio);
    await page.reload();
    await burbujaLista(page);
    // sin cambios, la burbuja abre «listo» (ya se mandó tal cual)
    await tocarBurbuja(page);
    await page.locator('#pedido.open[data-paso="listo"]').waitFor();
    assert.match(await page.locator('.folio').innerText(), new RegExp(folio));
    await page.locator('[data-act="cambiar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.locator('[data-act="ver"]').click();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    await page.locator('#pedidoBody [data-line^="atun~"] [data-act="inc"]').click();
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor();
    const dos = await enviar(page);
    assert.match(dos.texto, new RegExp(`^\\*Pedido Conchal · #${folio} · actualizado\\*$`, 'm'));
    assert.match(dos.texto, /^2 × Tostada de atún/m);
    await cerrar(page);
  });

  await prueba('copiar sin portapapeles en el paso 2 (enlace recortado): el texto completo a la vista y seleccionado', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    // todos los platillos de la carta, ×99, con notas largas llenas de acentos: el enlace no cabe y va recortado
    await page.evaluate(() => {
      const ids = [...document.querySelectorAll<HTMLElement>('.dish[id^="d-"]')].map((d) => d.id.slice(2));
      const items: Record<string, { q: number; note: string }> = {};
      for (const id of ids) items[id] = { q: 99, note: 'sin cebolla, con mucho limón y salsa aparte por favor, gracias ñandú á é í ó ú' };
      localStorage.setItem('conchal-comanda-v1', JSON.stringify({ items, order: ids }));
    });
    await page.reload();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true });
      (document as unknown as { execCommand: () => boolean }).execCommand = () => false;
    });
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    await page.locator('#pd-refs').fill('Casa azul con portón blanco, enfrente del parque, junto a la tienda de la esquina; tocar fuerte, el timbre no sirve ni de día ni de noche.');
    await page.waitForTimeout(300);
    const copiar = page.locator('#pedidoFoot [data-act="copiar"]');
    if (!(await copiar.count())) throw new Error('el enlace no salió recortado: la prueba no prueba nada');
    await copiar.click();
    const ta = page.locator('#pedidoBody .copia-a-mano textarea');
    await ta.waitFor();
    const r = await ta.evaluate((el) => ({
      foco: document.activeElement === el,
      sel: (el as HTMLTextAreaElement).selectionEnd - (el as HTMLTextAreaElement).selectionStart,
      largo: (el as HTMLTextAreaElement).value.length,
      letra: getComputedStyle(el).fontSize,
      notas: ((el as HTMLTextAreaElement).value.match(/sin cebolla, con mucho limón y salsa aparte por favor, gracias ñandú á é í ó ú/g) ?? []).length,
      platillos: document.querySelectorAll('.dish[id^="d-"]').length,
    }));
    assert.equal(r.foco, true);
    assert.equal(r.sel, r.largo, 'el texto no quedó seleccionado');
    assert.equal(r.letra, '16px');
    assert.equal(r.notas, r.platillos, 'el texto a la vista debe ir completo, con las notas enteras');
    await page.waitForFunction(() => document.querySelector('#pedido [data-live]')?.textContent === 'Selecciona el texto para copiarlo.');
    await cerrar(page);
  });

  await prueba('comer aquí con la mesa mal escrita: el error va sobre blanco y el pie dice «Revisa», no «Falta»', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('#pd-mesa').fill('7a');
    await page.locator('#waEnviar').click();
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Revisa la mesa.');
    const r = await page.evaluate(() => {
      const err = document.getElementById('pd-mesa-err') as HTMLElement;
      let el: HTMLElement | null = err;
      let fondo = 'rgba(0, 0, 0, 0)';
      while (el && fondo === 'rgba(0, 0, 0, 0)') { fondo = getComputedStyle(el).backgroundColor; el = el.parentElement; }
      return { dentro: !!err.closest('.mesa-bloque'), fondo, describe: document.getElementById('pd-mesa')?.getAttribute('aria-describedby') };
    });
    assert.deepEqual(r, { dentro: false, fondo: 'rgb(255, 255, 255)', describe: 'pd-mesa-ayuda pd-mesa-err' });
    // con un dato que falta y otro mal escrito: «Revisa 2 datos»
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    await page.locator('#pd-nombre').fill('Ana');
    await page.locator('#pd-calle').fill('Calle 13');
    await page.locator('#pd-colonia').fill('Centro');
    await page.locator('input[name="pago"][value="efectivo"]').check();
    await page.locator('#pd-cambio').fill('50');
    await page.locator('#waEnviar').click();
    await page.waitForFunction(() => document.querySelector('#pedidoFoot .contexto')?.textContent === 'Revisa con cuánto pagas.');
    await cerrar(page);
  });

  await prueba('cerca del cierre (21:40, cierra 22:00): aviso en la hoja y en el mensaje', async () => {
    const page = await iphone(b);
    // lunes 30 de noviembre, 21:40 en Hermosillo
    await page.clock.setFixedTime(new Date('2026-12-01T04:40:00Z'));
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    assert.equal(await page.locator('#pd-cierre').count(), 0, 'comer aquí no lleva el aviso');
    await page.locator('input[name="tipo"][value="llevar"]').check();
    assert.match(await page.locator('#pd-cierre').innerText(), /Cierra a las 22:00\s+Tu pedido quedaría listo cerca del cierre: confírmalo por WhatsApp\./);
    await page.locator('#pd-nombre').fill('Ana');
    const { texto } = await enviar(page);
    assert.match(texto, /^Hora: lo antes posible \(~20–30 min\)$/m);
    assert.match(texto, /^_Lo mando cerca del cierre \(22:00\): ¿todavía alcanzo\?_$/m);
    await cerrar(page);
  });

  await prueba('antes de abrir, para llevar a una hora: una sola hora en el mensaje; en inglés «12 pm» no se parte', async () => {
    const page = await iphone(b, { viewport: { width: 320, height: 568 } });
    // lunes, 9:00 en Hermosillo: abre hoy a las 12:00
    await page.clock.setFixedTime(new Date('2026-11-30T16:00:00Z'));
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="llevar"]').check();
    await page.locator('#pd-nombre').fill('Ana');
    await page.locator('input[name="cuando"][value="hora"]').check();
    await page.locator('#pd-hora').selectOption('12:30');
    const { texto } = await enviar(page);
    assert.match(texto, /^Hora: hoy a las 12:30$/m);
    assert.doesNotMatch(texto, /para cuando abran/);
    assert.match(texto, /^_Lo mando con el local cerrado \(abren a las 12:00\)\._$/m);
    await cerrar(page);
    const en = await iphone(b, { viewport: { width: 320, height: 568 }, locale: 'en-US' });
    await en.clock.setFixedTime(new Date('2026-11-30T16:00:00Z'));
    await en.goto(`${BASE}/?dia=martes`);
    await en.locator('#d-pizza .ctl-add').click();
    await alPaso2(en);
    const aviso = en.locator('.cerrado b');
    assert.match(await aviso.innerText(), /12 pm/);
    // «pm» nunca queda solo en el renglón de abajo
    const partido = await aviso.evaluate((el) => {
      const r = document.createRange();
      const txt = el.firstChild as Text;
      const i = (txt.textContent ?? '').indexOf('12 pm');
      r.setStart(txt, i); r.setEnd(txt, i + 5);
      const cajas = [...r.getClientRects()];
      return new Set(cajas.map((c) => Math.round(c.top))).size;
    });
    assert.equal(partido, 1, '«12 pm» se partió en dos renglones');
    // el título del paso 2 en inglés cabe en un renglón a 320 px
    const lineas = await en.locator('#pedidoTitulo').evaluate((el) => Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)));
    assert.equal(lineas, 1, 'el título del paso 2 se partió');
    await cerrar(en);
  });

  await prueba('«Usar mi ubicación» que nunca contesta: a los 15 s se rinde y se puede reintentar', async () => {
    const page = await iphone(b);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: () => undefined }, configurable: true });
    });
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    await page.clock.install();
    await page.locator('[data-act="ubic"]').click();
    assert.equal(await page.locator('[data-act="ubic"]').innerText(), 'Buscando…');
    await page.clock.runFor(15_500);
    await page.locator('.ubic-fallo').waitFor();
    assert.equal(await page.locator('[data-act="ubic"]').isDisabled(), false);
    assert.equal(await page.locator('[data-act="ubic"]').innerText(), 'Usar mi ubicación');
    await cerrar(page);
  });

  await prueba('«listo» en pantallas bajitas: el halo del disco entero e «Intentar» y «Copiar» sin hacer scroll', async () => {
    for (const [ancho, alto] of [[320, 568], [390, 664]] as const) {
      const page = await iphone(b, { viewport: { width: ancho, height: alto } });
      await page.goto(`${BASE}/?mesa=7&dia=martes`);
      await page.locator('#d-atun .ctl-add').click();
      await alPaso2(page);
      await enviar(page);
      await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const box = (s: string) => (document.querySelector(s) as HTMLElement).getBoundingClientRect();
        const disco = document.querySelector('.listo-disco') as HTMLElement;
        const halo = Number.parseFloat(/(\d+(?:\.\d+)?)px [^,]*$/.exec(getComputedStyle(disco).boxShadow)?.[1] ?? '0');
        return {
          halo: box('.listo-disco').top - halo >= box('#pedidoBody').top,
          intentar: box('#waOtraVez').bottom <= box('#pedidoFoot').top,
          copiar: box('#copiarBtn').bottom <= box('#pedidoFoot').top,
          ladoALado: Math.round(box('#waOtraVez').top) === Math.round(box('#copiarBtn').top),
          scroll: (document.getElementById('pedidoBody') as HTMLElement).scrollTop,
        };
      });
      assert.deepEqual(r, { halo: true, intentar: true, copiar: true, ladoALado: true, scroll: 0 }, `${ancho}×${alto}`);
      await cerrar(page);
    }
  });

  await prueba('la pantalla crece con la hoja abierta: «Seguir viendo» y «Vaciar» siguen a la vista', async () => {
    const page = await iphone(b, { viewport: { width: 430, height: 600 } });
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('#d-pizza .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    const visibles = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#pedido [data-act="clear"]')].filter((x) => x.getClientRects().length).length);
    assert.equal(await visibles(), 1);
    await page.setViewportSize({ width: 430, height: 800 });
    await page.waitForTimeout(200);
    assert.equal(await visibles(), 1, 'al crecer la pantalla desapareció «Vaciar pedido»');
    await page.setViewportSize({ width: 430, height: 600 });
    await page.waitForTimeout(200);
    assert.equal(await visibles(), 1);
    await cerrar(page);
  });

  await prueba('modo ligero: nada del pedido ni de la burbuja se anima con CSS', async () => {
    const page = await iphone(b);
    await page.addInitScript(() => { Object.defineProperty(navigator, 'deviceMemory', { value: 2, configurable: true }); });
    await page.goto(`${BASE}/?dia=martes`);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ligero')), true, 'no entró el modo ligero');
    await page.locator('#d-pizza .ctl-add').click();
    await alPaso2(page);
    const vivas = async () => page.evaluate(() => document.getAnimations()
      .filter((a) => Number((a.effect as KeyframeEffect | null)?.getComputedTiming().duration ?? 0) > 1)
      .filter((a) => !!((a.effect as KeyframeEffect).target as Element | null)?.closest('#pedido, #waBurbuja'))
      .map((a) => `${(a as CSSTransition).transitionProperty ?? (a as CSSAnimation).animationName ?? 'waapi'} ${((a.effect as KeyframeEffect).target as Element | null)?.className ?? ''}`));
    await page.locator('input[name="tipo"][value="domicilio"]').check();
    assert.deepEqual(await vivas(), []);
    await page.locator('input[name="pago"][value="efectivo"]').check();
    assert.deepEqual(await vivas(), []);
    await page.keyboard.press('Escape');
    await cerrada(page, 'pedido');
    assert.deepEqual(await vivas(), []);
    await cerrar(page);
  });
  /* ---------- «Enseñar al mesero» ---------- */
  /** Con ?mesa=7: gobernador, 2 atún y coctel; paso 2 (comer aquí) y abre la vista del mesero. */
  async function alMesero(page: Page, url = `${BASE}/?mesa=7&dia=martes`): Promise<void> {
    await page.goto(url);
    await page.locator('#d-gobernador .ctl-add').click();
    await page.locator('#d-atun .ctl-add').click();
    await page.locator('#d-atun [data-act="inc"]').click();
    await page.locator('#d-coctel .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
  }
  const pulsado = (page: Page, id: string) => page.locator(`.mz-ren[data-i^="${id}~"]`).getAttribute('aria-pressed');
  const avance = (page: Page) => page.locator('.mz-avance-t').innerText();
  const vivoMesero = (page: Page) => page.locator('#mesero [data-live]').textContent();
  const TAMANOS: [string, Parameters<Browser['newContext']>[0]][] = [
    ['iPhone 13', {}],
    ['320×568', { viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 } }],
  ];

  for (const [nombreT, opciones] of TAMANOS) {
    await prueba(`mesero (${nombreT}): palomear, avance, «Todo anotado» y la cantidad que cambia lo desmarca`, async () => {
      const page = await iphone(b, opciones);
      await alMesero(page);
      const t = await page.locator('#meseroTitulo').innerText();
      assert.match(t, /Mesa 7/);
      assert.equal(await page.locator('#meseroTitulo').getAttribute('lang'), 'es');
      // 1× y 2×: la cifra y el «×» (2 o más, además, en ostra)
      assert.match((await page.locator('.mz-ren[data-i^="atun~"] .mz-q').getAttribute('class')) ?? '', /\bmas\b/);
      assert.doesNotMatch((await page.locator('.mz-ren[data-i^="gobernador~"] .mz-q').getAttribute('class')) ?? '', /\bmas\b/);
      assert.match(await page.locator('.mz-ren[data-i^="atun~"]').innerText(), /2\s*×/);
      assert.equal(await avance(page), 'Anotados 0 de 3');
      await page.locator('.mz-ren[data-i^="gobernador~"]').click();
      assert.equal(await pulsado(page, 'gobernador'), 'true');
      assert.equal(await avance(page), 'Anotados 1 de 3');
      assert.equal(await vivoMesero(page), '1 de 3 anotados.');
      assert.equal(await page.locator('#mesero [data-live]').getAttribute('lang'), 'es');
      // la pista cambia sin saltos (dos textos encimados) y el lector solo lee una de las dos
      assert.equal(await page.locator('.mz-pista.ya').count(), 1);
      const ocultas = await page.locator('.mz-pista-t > span').evaluateAll((ss) => ss.map((x) => x.getAttribute('aria-hidden')));
      assert.deepEqual(ocultas, ['true', null], 'aria-hidden de la pista (vacío no oculta nada)');
      if (nombreT === 'iPhone 13') {
        const aria = await page.locator('#mesero .mz-pista').ariaSnapshot();
        assert.match(aria, /desmarcarlo/);
        assert.doesNotMatch(aria, /al anotarlo/, `se leen las dos pistas: ${aria}`);
      }
      // tocar otra vez lo desmarca
      await page.locator('.mz-ren[data-i^="gobernador~"]').click();
      assert.equal(await pulsado(page, 'gobernador'), 'false');
      assert.equal(await avance(page), 'Anotados 0 de 3');
      for (const id of ['gobernador', 'atun', 'coctel']) await page.locator(`.mz-ren[data-i^="${id}~"]`).click();
      assert.equal(await avance(page), 'Todo anotado');
      assert.equal(await vivoMesero(page), 'Todo anotado.');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.mz-barra i') as Element).transform === 'matrix(1, 0, 0, 1, 0, 0)');
      // los blancos de toque: el renglón entero (≥ 44 px) y «Girar»
      for (const sel of ['.mz-ren', '.mz-girar', '.mz-pie .btn']) {
        const r = await page.locator(sel).first().boundingBox();
        assert.ok(r && r.height >= 44 && r.width >= 44, `${sel} mide menos de 44 px`);
      }
      // cerrar, cambiar la cantidad del gobernador y volver: solo ese renglón vuelve a «sin anotar»
      await page.locator('#mesero [data-close]').click();
      await cerrada(page, 'mesero');
      await page.locator('[data-act="ver"]').click();
      await page.locator('#pedido[data-paso="1"]').waitFor();
      await page.locator('#pedidoBody [data-line^="gobernador~"] [data-act="inc"]').click();
      await page.locator('[data-act="continuar"]').click();
      await page.locator('#pedido[data-paso="2"] [data-act="waiter"]').click();
      await page.locator('#mesero.open').waitFor();
      assert.equal(await pulsado(page, 'gobernador'), 'false');
      assert.equal(await pulsado(page, 'atun'), 'true');
      assert.equal(await pulsado(page, 'coctel'), 'true');
      assert.equal(await avance(page), 'Anotados 2 de 3');
      assert.match((await page.locator('.mz-ren[data-i^="gobernador~"] .mz-q').getAttribute('class')) ?? '', /\bmas\b/);
      await cerrar(page);
    });

    await prueba(`mesero (${nombreT}): 10 platillos sin perder la cabecera ni el pie, sin scroll de lado`, async () => {
      const page = await iphone(b, opciones);
      const ids = ['gobernador', 'coctel', 'atun', 'aguachile', 'ceviche', 'manitas', 'rollo', 'alitas', 'margarita', 'limonada'];
      await page.addInitScript((lista) => {
        if (sessionStorage.getItem('sembrado')) return;
        sessionStorage.setItem('sembrado', '1');
        const items: Record<string, { q: number; note: string }> = {};
        lista.forEach((id, i) => { items[id] = { q: i % 3 + 1, note: i % 4 === 0 ? 'una nota un poco larga para ver cómo se acomoda' : '' }; });
        localStorage.setItem('conchal-comanda-v1', JSON.stringify({ items, order: lista }));
      }, ids);
      await page.goto(`${BASE}/?mesa=112&dia=lunes`);
      await alPaso2(page);
      await page.locator('#pd-nombre').fill('Maximiliano de la Garza');
      await page.locator('#pedido [data-act="waiter"]').click();
      await page.locator('#mesero.open').waitFor();
      await page.waitForTimeout(500);
      assert.equal(await page.locator('.mz-ren').count(), 10);
      const vh = await page.evaluate(() => innerHeight);
      for (const sel of ['.mz-cab', '.mz-pie']) {
        const r = await page.locator(sel).boundingBox();
        assert.ok(r && r.y >= -1 && r.y + r.height <= vh + 1, `${sel} no se ve entero`);
      }
      // el cuerpo hace scroll (no la página) y nada se sale de lo ancho
      const anchos = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#mesero, #meseroIn, .mz-cuerpo, .mz-ren')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.id));
      assert.deepEqual(anchos, [], 'scroll de lado');
      const cuerpo = await page.locator('.mz-cuerpo').evaluate((e) => e.scrollHeight > e.clientHeight);
      assert.ok(cuerpo, 'con 10 platillos la lista debió hacer scroll');
      assert.match(await page.locator('.mz-mesa').innerText(), /112/);
      assert.match((await page.locator('.mz-mesa').getAttribute('class')) ?? '', /mz-mesa--3/);
      assert.match(await page.locator('.mz-promo').innerText(), /Promo de hoy:.*Aplícala en la cuenta\./s);
      await cerrar(page);
    });
  }

  await prueba('mesero: girar (interrumpible, sin restos) y vuelve derecha al cerrar', async () => {
    const page = await iphone(b);
    await alMesero(page);
    const g = page.locator('.mz-girar');
    assert.equal(await g.getAttribute('aria-pressed'), 'false');
    assert.equal(await g.getAttribute('aria-label'), 'Girar la pantalla para el mesero');
    assert.equal(await page.locator('.mz-girar-t').innerText(), 'Girar');
    await g.click();
    assert.equal(await g.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.mz-girar-t').innerText(), 'Enderezar');
    await page.waitForFunction(() => document.getElementById('meseroIn')?.classList.contains('girada'), null, { timeout: 2000 });
    // girar no mueve el foco
    assert.notEqual(await enfocado(page), 'body[]');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#meseroIn').evaluate((e) => e.getAnimations().length), 0, 'quedó una animación');
    // dos toques seguidos (el segundo a medio giro): regresa desde donde va, sin animaciones colgadas
    await g.click();
    await page.waitForTimeout(150);
    await g.click();
    await page.waitForTimeout(700);
    const estado = await page.evaluate(() => ({
      anim: document.getElementById('meseroIn')?.getAnimations().length,
      girada: document.getElementById('meseroIn')?.classList.contains('girada'),
      pulsado: document.querySelector('.mz-girar')?.getAttribute('aria-pressed'),
      t: getComputedStyle(document.getElementById('meseroIn') as Element).transform,
    }));
    assert.equal(estado.anim, 0, 'quedó una animación colgada');
    assert.equal(String(estado.girada), estado.pulsado, 'la clase y aria-pressed no coinciden');
    assert.equal(estado.girada, true, 'dos toques (ida y regreso a medio camino) deben dejarla girada');
    // al cerrar y volver a abrir, derecha
    await page.locator('#mesero [data-close]').click();
    await cerrada(page, 'mesero');
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.equal(await page.locator('#meseroIn').evaluate((e) => e.classList.contains('girada')), false);
    assert.equal(await g.getAttribute('aria-pressed'), 'false');
    await cerrar(page);
  });

  await prueba('mesero: a medio giro la tarjeta cabe entera (iPhone, 320, horizontal, iPad y escritorio)', async () => {
    const tamanos: [string, Parameters<Browser['newContext']>[0]][] = [
      ['iPhone 13', {}],
      ['320×568', { viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 } }],
      ['horizontal', { viewport: { width: 750, height: 342 }, screen: { width: 844, height: 390 } }],
      ['iPad', { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 } }],
      ['escritorio', { viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }],
    ];
    for (const [nombre, opciones] of tamanos) {
      const page = await iphone(b, opciones);
      await alMesero(page);
      await page.waitForTimeout(400);
      for (const r0 of [0, 180]) {
        await page.locator('.mz-girar').click();
        const fuera = await page.evaluate(() => {
          const el = document.getElementById('meseroIn') as HTMLElement;
          const caja = (document.getElementById('mesero') as HTMLElement).getBoundingClientRect();
          const a = el.getAnimations()[0];
          if (!a) return [-1];
          a.pause();
          const r: number[] = [];
          for (let t = 0; t <= 520; t += 20) {
            a.currentTime = t;
            const x = el.getBoundingClientRect();
            r.push(Math.max(caja.left - x.left, x.right - caja.right, caja.top - x.top, x.bottom - caja.bottom));
          }
          a.finish();
          return r;
        });
        assert.ok(fuera.length > 20, `${nombre}: no hubo giro`);
        assert.ok(fuera.every((f) => f <= 1), `${nombre} (desde ${r0}°): la tarjeta se sale ${Math.max(...fuera).toFixed(1)} px`);
        await page.waitForFunction((g) => document.getElementById('meseroIn')?.classList.contains('girada') === g, r0 === 0);
      }
      await cerrar(page);
    }
  });

  await prueba('mesero: el foco de teclado se ve sobre la madera y el «·» de la cabecera no se queda colgado', async () => {
    const page = await iphone(b, { viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 } });
    await page.goto(`${BASE}/?mesa=7&dia=martes`);
    await page.locator('#d-gobernador .ctl-add').click();
    await alPaso2(page);
    await page.locator('#pd-nombre').fill('Ana');
    await enviar(page);
    await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
    await page.locator('[data-act="cambiar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.locator('#pedido [data-act="waiter"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#mesero.open').waitFor();
    // la cabecera: «Comer aquí» y «· Folio XXXX»; el punto viaja con el folio si baja de renglón
    const meta = await page.locator('.mz-meta span').allTextContents();
    assert.ok(meta.length === 2 && meta[1]!.startsWith('· ') && !meta[0]!.includes('·'), `meta: ${JSON.stringify(meta)}`);
    await page.keyboard.press('Tab');
    const foco = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      return { clase: a.className, visible: a.matches(':focus-visible'), color: getComputedStyle(a).outlineColor };
    });
    assert.equal(foco.clase, 'mz-girar');
    assert.ok(foco.visible);
    assert.equal(foco.color, 'rgb(189, 214, 245)', 'el foco sobre la madera va en azul claro');
    await cerrar(page);
  });

  await prueba('mesero en horizontal: caben dos renglones completos entre la cabecera y el pie', async () => {
    const page = await iphone(b, { viewport: { width: 750, height: 342 }, screen: { width: 844, height: 390 } });
    await alMesero(page);
    await page.waitForTimeout(450);
    const r = await page.evaluate(() => {
      const cuerpo = (document.querySelector('.mz-cuerpo') as HTMLElement).getBoundingClientRect();
      const enteros = [...document.querySelectorAll('.mz-ren')].filter((x) => {
        const c = x.getBoundingClientRect();
        return c.top >= cuerpo.top - 0.5 && c.bottom <= cuerpo.bottom + 0.5;
      }).length;
      return { enteros, pista: getComputedStyle(document.querySelector('.mz-pista') as Element).display };
    });
    assert.ok(r.enteros >= 2, `solo ${r.enteros} renglón(es) completo(s)`);
    assert.equal(r.pista, 'none');
    await cerrar(page);
  });

  await prueba('mesero con «reducir movimiento»: abre y gira sin animaciones', async () => {
    const page = await iphone(b, { reducedMotion: 'reduce' });
    await alMesero(page);
    const vivas = () => page.evaluate(() => document.getAnimations()
      .filter((a) => Number((a.effect as KeyframeEffect | null)?.getComputedTiming().duration ?? 0) > 1)
      .filter((a) => !!((a.effect as KeyframeEffect).target as Element | null)?.closest('#meseroIn'))
      .map((a) => ((a.effect as KeyframeEffect).target as Element).className));
    assert.deepEqual(await vivas(), []);
    await page.locator('.mz-girar').click();
    assert.deepEqual(await vivas(), []);
    assert.equal(await page.locator('#meseroIn').evaluate((e) => e.classList.contains('girada')), true, 'debió girar al instante');
    await page.locator('.mz-ren').first().click();
    assert.deepEqual(await vivas(), []);
    await cerrar(page);
  });

  await prueba('mesero: abrir, palomear y girar solo animan transform y opacity', async () => {
    const page = await iphone(b);
    await page.addInitScript(() => {
      const w = window as unknown as { __props: Record<string, string[]> };
      w.__props = {};
      const ver = () => {
        for (const a of document.getAnimations()) {
          const ef = a.effect as KeyframeEffect | null;
          const t = ef?.target as Element | null | undefined;
          if (!t?.closest('#mesero')) continue;
          const quien = `${t.tagName.toLowerCase()}.${String(t.getAttribute('class') ?? '').trim().split(/\s+/).join('.')}${ef?.pseudoElement ?? ''}`;
          for (const k of ef?.getKeyframes() ?? []) {
            for (const prop of Object.keys(k)) {
              if (['offset', 'computedOffset', 'easing', 'composite'].includes(prop)) continue;
              const lista = (w.__props[prop] ??= []);
              if (!lista.includes(quien)) lista.push(quien);
            }
          }
        }
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
    await alMesero(page);
    await page.waitForTimeout(450);
    for (const id of ['gobernador', 'atun', 'gobernador']) { await page.locator(`.mz-ren[data-i^="${id}~"]`).click(); await page.waitForTimeout(120); }
    await page.locator('.mz-girar').click();
    await page.waitForTimeout(250);
    await page.locator('.mz-girar').click();
    await page.waitForTimeout(700);
    await page.locator('.mz-girar').click();
    await page.waitForTimeout(700);
    await page.locator('#mesero [data-close]').click();
    await cerrada(page, 'mesero');
    const props = await page.evaluate(() => (window as unknown as { __props: Record<string, string[]> }).__props);
    assert.ok(props['transform'] && props['opacity'], `no se registraron animaciones: ${JSON.stringify(props)}`);
    // (la entrada, el giro, la barra y la palomita: transform; el fondo, la cifra, la foto y la pista: opacity)
    assert.ok(props['transform'].some((q) => q.includes('mesero-in')), 'el giro no se registró');
    const otras = Object.entries(props).filter(([k]) => !['transform', 'opacity'].includes(k));
    assert.deepEqual(otras, [], 'animan propiedades que no son transform ni opacity');
    await cerrar(page);
  });

  await prueba('mesero: la pantalla se queda encendida (wake lock) y sin él no pasa nada', async () => {
    // sin wake lock (Safari viejo, Firefox): ni errores ni avisos
    const sin = await iphone(b);
    await sin.addInitScript(() => { delete (Navigator.prototype as unknown as Record<string, unknown>)['wakeLock']; });
    await alMesero(sin);
    assert.equal(await sin.evaluate(() => 'wakeLock' in navigator), false);
    await sin.locator('.mz-ren').first().click();
    await sin.locator('#mesero [data-close]').click();
    await cerrada(sin, 'mesero');
    await cerrar(sin);
    // con un wake lock falso que cuenta: se pide al abrir y se suelta al cerrar
    const page = await iphone(b);
    await page.addInitScript(() => {
      const w = window as unknown as { __wl: { pide: number; suelta: number } };
      w.__wl = { pide: 0, suelta: 0 };
      Object.defineProperty(Navigator.prototype, 'wakeLock', {
        configurable: true,
        get: () => ({
          request: async () => {
            w.__wl.pide++;
            const s = { released: false, release: async () => { s.released = true; w.__wl.suelta++; }, addEventListener() {}, removeEventListener() {} };
            return s;
          },
        }),
      });
    });
    await alMesero(page);
    await page.waitForFunction(() => (window as unknown as { __wl: { pide: number } }).__wl.pide === 1);
    await page.locator('#mesero [data-close]').click();
    await cerrada(page, 'mesero');
    await page.waitForFunction(() => (window as unknown as { __wl: { suelta: number } }).__wl.suelta === 1);
    // y otra vez (Atrás)
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    await page.waitForFunction(() => (window as unknown as { __wl: { pide: number } }).__wl.pide === 2);
    await page.goBack();
    await cerrada(page, 'mesero');
    await page.waitForFunction(() => (window as unknown as { __wl: { suelta: number } }).__wl.suelta === 2);
    await cerrar(page);
  });

  await prueba('mesero: «Ya se mandó por WhatsApp» con el folio y, si cambia una nota, «luego cambió»', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?mesa=7&dia=martes`);
    await page.locator('#d-gobernador .ctl-add').click();
    await alPaso2(page);
    // antes de enviar: sin aviso, y la otra salida por WhatsApp
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.equal(await page.locator('.mz-aviso').count(), 0);
    assert.equal(await page.locator('[data-act="waiter-wa"]').count(), 1);
    await page.locator('#mesero [data-close]').click();
    await cerrada(page, 'mesero');
    const { texto } = await enviar(page);
    const folio = /#([A-Z0-9]{4})/.exec(texto)?.[1] ?? '';
    await page.locator('#pedido[data-paso="listo"] #listoTit').waitFor();
    await page.locator('[data-act="cambiar"]').click();
    await page.locator('#pedido[data-paso="2"]').waitFor();
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    const aviso = await page.locator('.mz-aviso').innerText();
    assert.match(aviso, /Ya se mandó por WhatsApp/);
    assert.match(aviso, new RegExp(`Con el folio ${folio}\\. No lo captures dos veces\\.`));
    assert.match(await page.locator('.mz-meta').innerText(), new RegExp(`Folio ${folio}`));
    // ya se mandó tal cual: no se ofrece mandarlo otra vez
    assert.equal(await page.locator('[data-act="waiter-wa"]').count(), 0);
    await page.locator('#mesero [data-close]').click();
    await cerrada(page, 'mesero');
    // una nota nueva: ahora «luego cambió»
    await page.locator('[data-act="ver"]').click();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    await page.locator('[data-line^="gobernador~"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin chile');
    await page.locator('[data-act="save-note"]').click();
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"] [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    const cambio = await page.locator('.mz-aviso--cambio').innerText();
    assert.match(cambio, /Se mandó por WhatsApp y luego cambió/);
    assert.match(cambio, new RegExp(`Folio ${folio}\\. Esta lista es la buena`));
    assert.match(await page.locator('.mz-nota').innerText(), /sin chile/i);
    await cerrar(page);
  });

  await prueba('mesero: «Mejor mandarlo por WhatsApp» cierra y enfoca «Enviar»; sin el paso 2 no sale', async () => {
    const page = await iphone(b);
    await alMesero(page);
    const otra = page.locator('[data-act="waiter-wa"]');
    assert.equal(await otra.innerText(), 'Mejor mandarlo por WhatsApp');
    await otra.click();
    await cerrada(page, 'mesero');
    await page.waitForFunction(() => document.activeElement?.id === 'waEnviar');
    assert.ok(await abierta(page, 'pedido'), 'el pedido debió quedar abierto');
    // no envió nada ni dejó pasos de más: Atrás regresa al paso 1
    await page.goBack();
    await page.locator('#pedido[data-paso="1"]').waitFor();
    await cerrar(page);

    // sin señal y sin el paso 2 bajado: el paso 1 ofrece enseñarlo al mesero, sin la salida por WhatsApp
    const sin = await iphone(b);
    await sin.route('**/pedido-ui*.js', (r) => r.abort());
    await sin.goto(`${BASE}/?mesa=7&dia=martes`);
    await sin.locator('#d-gobernador .ctl-add').click();
    await sin.context().setOffline(true);
    await sin.locator('#bar').click();
    await sin.locator('#pedido.open').waitFor();
    await sin.locator('[data-act="continuar"]').click();
    await sin.locator('#pedido[data-paso="1"] .sin-paso2').waitFor();
    await sin.locator('#pedido [data-act="waiter"]').click();
    await sin.locator('#mesero.open').waitFor();
    assert.match(await sin.locator('#meseroTitulo').innerText(), /Mesa 7/);
    assert.equal(await sin.locator('[data-act="waiter-wa"]').count(), 0);
    await sin.locator('.mz-ren').first().click();
    assert.equal(await avance(sin), 'Todo anotado');
    // (la carga fallida del paso 2 deja su aviso de red en la consola: aquí se espera)
    errores.set(sin, (errores.get(sin) ?? []).filter((e) => !/Failed to (load|fetch)|ERR_|dynamically imported/i.test(e)));
    await cerrar(sin);
  });

  await prueba('mesero en inglés: lo del mesero en español, lo del cliente en inglés', async () => {
    const page = await iphone(b);
    await page.goto(`${BASE}/?dia=martes`);
    await page.locator('.lang [data-lang="en"]').click();
    await page.locator('#d-gobernador .ctl-add').click();
    await alPaso2(page);
    await page.locator('input[name="tipo"][value="aqui"]').check();
    await page.locator('#pd-mesa').fill('');
    await page.locator('#pedido [data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.equal(await page.locator('#meseroTitulo').innerText(), 'Mi pedido');
    assert.match(await page.locator('.mz-meta').innerText(), /Comer aquí · Sin mesa/);
    assert.equal(await page.locator('.mz-girar').getAttribute('aria-label'), 'Turn the screen around for your server');
    assert.equal(await page.locator('.mz-girar-t').innerText(), 'Flip');
    assert.equal(await page.locator('[data-act="waiter-wa"]').innerText(), 'Send it on WhatsApp instead');
    assert.match(await page.locator('.mz-pista').innerText(), /Toca cada platillo al anotarlo\./);
    assert.equal(await page.locator('.mz-hoja').getAttribute('lang'), 'es');
    // «¿Nadie viene?» y su botón son del cliente: en inglés, marcados en inglés
    for (const sel of ['.mz-wa p', '[data-act="waiter-wa"]']) {
      assert.equal(await page.locator(sel).evaluate((e) => e.closest('[lang]')?.getAttribute('lang')), 'en', `${sel} sin lang="en"`);
    }
    await page.locator('.mz-girar').click();
    assert.equal(await page.locator('.mz-girar-t').innerText(), 'Flip back');
    await cerrar(page);
  });
} finally {
  await b.close();
  await servidor.cerrar();
}
terminar();
