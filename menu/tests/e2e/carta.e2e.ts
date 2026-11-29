/**
 * Prueba de la carta en teléfonos, en Chromium de verdad, sobre el sitio ya generado (dist/).
 *
 *   npm run build && npm run e2e
 *
 * Cubre:
 *  1. Agregar desde la lista: el botón se vuelve «− n +», aparece la barra «Mi pedido» con el total de ejemplo
 *     y el foco no se pierde.
 *  2. La ficha del platillo abre al tocar la foto o el nombre (con foto y sin foto), agrega la cantidad elegida
 *     y se cierra con Escape, con Atrás y deslizándola hacia abajo; el foco regresa a donde estaba.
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
 *     sesión; un toque la salta sin que ese toque llegue a la carta; con «reducir movimiento» no aparece.
 * 11. La ficha con la foto compartida (FLIP): al cerrarla con el botón, Escape o Atrás el foco y la foto regresan
 *     y no queda nada de la animación.
 * 12. Agregar cambia el contador y el total al instante (lo que rueda es dibujo) y la miniatura vuela a la barra.
 * 13. La primera carga solo baja las fuentes que se precargan (las que cuenta npm run size).
 * 14. Mientras una capa se cierra, la carta ya responde a los toques.
 * 15. Atrás (Android) con el buscador abierto lo cierra y no sale de la carta.
 * 16. Con el pedido o la ficha abiertos, los avisos para el lector de pantalla salen dentro de la capa (lo de afuera
 *     queda fuera del árbol de accesibilidad) y, al agregar desde la ficha, en la carta cuando ya cerró.
 * 17. En la ficha, deslizar hacia arriba sobre la foto hace scroll (y hacia abajo, con la ficha arriba, la cierra).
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
  page.evaluate(() => JSON.parse(localStorage.getItem('conchal-comanda-v1') ?? 'null') as { items: Record<string, { q: number; note: string }> });
const abierta = (page: Page, id: string) => page.evaluate((i) => (document.getElementById(i) as HTMLDialogElement).open, id);
const enfocado = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  return a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''}[${a.dataset['act'] ?? a.dataset['open'] ?? ''}]` : '';
});
async function cerrada(page: Page, id: string): Promise<void> {
  await page.waitForFunction((i) => !(document.getElementById(i) as HTMLDialogElement).open, id, { timeout: 2000 });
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
    // sin foto: tocar el nombre; bloque de marca con el nombre grande y los avisos
    await page.locator('#n-atun .abrir').click();
    await page.locator('#ficha.open').waitFor();
    assert.equal(await page.locator('.ficha-sin #fichaTitulo').innerText(), 'Tostada de atún');
    assert.match(await page.locator('#fichaBody').innerText(), /Platillo crudo/);
    await page.keyboard.press('Escape');
    await cerrada(page, 'ficha');
    assert.equal(await enfocado(page), 'button[atun]');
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

  await prueba('la nota escrita sin "Guardar" llega al mesero; Escape la deshace', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?mesa=6`);
    await page.locator('#d-gobernador .ctl-add').click();
    await page.locator('#d-atun .ctl-add').click();
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    await page.locator('[data-line="gobernador"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla');
    await page.locator('[data-line="atun"] [data-act="inc"]').click();
    assert.equal((await comandaGuardada(page)).items['gobernador']?.note, 'sin cebolla', 'la nota se perdió al tocar +');
    assert.equal(await page.locator('#noteIn').inputValue(), 'sin cebolla');
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    const mesero = await page.locator('#meseroIn').innerText();
    assert.match(mesero, /sin cebolla/, 'el mesero no ve la nota');
    assert.match(mesero, /Mesa 6/);
    assert.match(mesero, /Total\s+\$335/);
    await page.goBack();
    await cerrada(page, 'mesero');
    // Enter guarda; al volver a editar, Escape regresa la nota como estaba (y no cierra el pedido)
    await page.locator('#noteIn').press('Enter');
    await page.locator('[data-line="gobernador"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla y sin chile');
    await page.locator('#noteIn').press('Escape');
    assert.equal((await comandaGuardada(page)).items['gobernador']?.note, 'sin cebolla');
    assert.match(await page.locator('[data-line="gobernador"]').innerText(), /sin cebolla/);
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
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    await page.goBack();
    await cerrada(page, 'mesero');
    assert.ok(await abierta(page, 'pedido'), 'debió quedar abierto el pedido');
    assert.equal(await enfocado(page), 'button[waiter]', 'el foco debió volver a «Enseñar al mesero»');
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
    await page.locator('#d-alitas .ctl-add').click();
    await page.locator('#bar').click();
    assert.match(await page.locator('#pedidoBody').innerText(), /Today 2-for-1 wings/);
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
    await page.goto(`${BASE}/?intro=1`, { waitUntil: 'commit' });
    await page.locator('#intro').waitFor({ state: 'visible', timeout: 2000 });
    assert.ok(await page.evaluate(() => document.documentElement.classList.contains('intro')), 'falta html.intro');
    // la carta ya está debajo, completa
    assert.ok((await page.locator('.list .dish').count()) > 5);
    const t0 = Date.now();
    await page.locator('#intro').waitFor({ state: 'detached', timeout: 6000 });
    const dura = Date.now() - t0;
    assert.ok(dura > 1500 && dura < 4500, `la intro duró ${dura} ms`);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('intro-espera')), false);
    // durante la animación (después de cargar) el hilo principal no se traba
    const largas = await page.evaluate(() => (window as unknown as { __largas: number[][] }).__largas.filter(([t]) => (t ?? 0) > 600));
    assert.deepEqual(largas, [], `tareas largas durante la intro: ${JSON.stringify(largas)}`);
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
    const boton = await page.locator('#d-alitas .ctl-add').boundingBox();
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
    await page.locator('[data-line="gobernador"] [data-act="inc"]').click();
    await page.waitForFunction(() => /Taco gobernador: 2 en tu pedido/.test(document.querySelector('#pedido [data-live]')?.textContent ?? ''));
    await page.locator('[data-act="clear"]').click();
    await page.locator('[data-act="clear-yes"]').click();
    await page.waitForFunction(() => /Pedido vac/.test(document.querySelector('#pedido [data-live]')?.textContent ?? ''));
    await page.keyboard.press('Escape');
    await cerrada(page, 'pedido');
    await page.locator('#n-alitas .abrir').click();
    await page.locator('#ficha.open').waitFor();
    await page.locator('#fichaAdd').click();
    await cerrada(page, 'ficha');
    await page.waitForFunction(() => /Alitas: 1 en tu pedido/.test(document.getElementById('live')?.textContent ?? ''));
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
} finally {
  await b.close();
  await servidor.cerrar();
}
terminar();
