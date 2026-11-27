/**
 * Prueba de la carta en teléfonos, en Chromium de verdad, sobre el sitio ya generado (dist/).
 *
 *   npm run build && npm run e2e
 *
 * Cubre lo que encontró la auditoría en teléfonos:
 *  1. Una nota para la cocina escrita sin tocar "Guardar" no se pierde y el mesero la ve; Escape la deshace.
 *  2. El buscador encuentra plurales ("tacos", "camarones") y palabras de sección ("bebidas", "drinks"),
 *     y "no encontramos" se ve junto al buscador.
 *  3. "Ver toda la carta" no abre el teclado.
 *  4. Atrás (Android) cierra la capa de arriba en vez de salir de la carta.
 *  5. ?mesa= sale de la dirección: recargar después no revive una mesa vieja.
 *  6. La barra de secciones no tapa media pantalla (letra grande en 320 px, teléfono en horizontal)
 *     y nada se sale de lo ancho de la pantalla.
 *  7. La primera carga solo baja las fuentes que se precargan (las que cuenta npm run size).
 */
import { chromium, devices, type Browser, type Page } from 'playwright';
import { strict as assert } from 'node:assert';
import { servirDist, prueba, terminar } from './comun.ts';

const PUERTO = Number(process.env['PUERTO_CARTA'] ?? 4398);
const servidor = await servirDist(PUERTO);
const BASE = servidor.base;

async function telefono(b: Browser, opciones: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'es-MX', timezoneId: 'America/Hermosillo', serviceWorkers: 'block', ...opciones });
  return ctx.newPage();
}
const comandaGuardada = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('conchal-comanda-v1') ?? 'null') as { items: Record<string, { q: number; note: string }> });

const b = await chromium.launch();
try {
  await prueba('la nota escrita sin "Guardar" llega al mesero; Escape la deshace', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?mesa=6`);
    await page.locator('#sec-mar .dish[data-id="gobernador"] .dish-add').click();
    await page.locator('#sec-mar .dish[data-id="atun"] .dish-add').click();
    await page.locator('#peekBtn').click();
    await page.locator('[data-line="gobernador"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla');
    await page.locator('[data-line="atun"] [data-act="inc"]').click();
    assert.equal((await comandaGuardada(page)).items['gobernador']?.note, 'sin cebolla', 'la nota se perdió al tocar +');
    assert.equal(await page.locator('#noteIn').inputValue(), 'sin cebolla');
    await page.locator('[data-act="waiter"]').click();
    assert.match(await page.locator('#waiterBody').innerText(), /sin cebolla/, 'el mesero no ve la nota');
    await page.goBack();
    // Enter guarda; al volver a editar, Escape regresa la nota como estaba
    await page.locator('#noteIn').press('Enter');
    await page.locator('[data-line="gobernador"] [data-act="note"]').click();
    await page.locator('#noteIn').fill('sin cebolla y sin chile');
    await page.locator('#noteIn').press('Escape');
    assert.equal((await comandaGuardada(page)).items['gobernador']?.note, 'sin cebolla');
    assert.match(await page.locator('[data-line="gobernador"]').innerText(), /sin cebolla/);
    await page.context().close();
  });

  await prueba('buscar en plural y por sección; "no encontramos" junto al buscador', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/`);
    const visibles = async (q: string) => {
      await page.locator('#q').fill(q);
      return page.locator('.sec:not([hidden]) .dish:not([hidden])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['id']));
    };
    assert.deepEqual(await visibles('tacos'), ['gobernador']);
    assert.deepEqual(await visibles('camarones'), ['gobernador', 'aguachile', 'burrito']);
    assert.deepEqual(await visibles('margaritas'), ['margarita']);
    assert.deepEqual(await visibles('bebidas'), ['margarita', 'michelada']);
    assert.deepEqual(await visibles('drinks'), ['margarita', 'michelada']);
    await page.locator('#q').fill('pulpo');
    const aviso = page.locator('#qStatus');
    assert.match(await aviso.innerText(), /No encontramos «pulpo»/);
    const caja = await aviso.boundingBox();
    const peek = await page.locator('#peek').boundingBox();
    assert.ok(caja && peek && caja.y + caja.height <= peek.y, 'el aviso queda tapado por la comanda');
    // "Ver toda la carta" lleva a la carta sin volver a abrir el teclado
    await page.locator('#seeAll').click();
    assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'q');
    assert.equal(await page.locator('#q').inputValue(), '');
    await page.context().close();
  });

  await prueba('Atrás cierra la capa de arriba y no sale de la carta', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/manifest.webmanifest`); // la página anterior (Google, el lector de QR…)
    await page.goto(`${BASE}/`);
    await page.locator('.dish-add').first().click();
    await page.locator('#peekBtn').click();
    await page.locator('[data-act="waiter"]').click();
    await page.goBack();
    assert.equal(await page.locator('#waiter').isVisible(), false, 'la vista del mesero sigue abierta');
    assert.ok(await page.locator('#sheet').isVisible(), 'debió quedar abierta la comanda');
    await page.goBack();
    await page.waitForTimeout(350);
    assert.equal(await page.locator('#sheet').isVisible(), false, 'la comanda sigue abierta');
    assert.equal(new URL(page.url()).pathname, '/', 'salió de la carta');
    // "Cerrar" no deja pasos sobrantes: después de cerrar, Atrás ya sale a la página anterior
    await page.locator('.more').first().click();
    await page.locator('#ficha [data-close]').first().click();
    await page.waitForTimeout(350);
    await page.goBack();
    assert.match(page.url(), /manifest\.webmanifest$/);
    await page.context().close();
  });

  await prueba('?mesa= sale de la dirección y la mesa queda en la comanda', async () => {
    const page = await telefono(b);
    await page.goto(`${BASE}/?mesa=12&dia=jueves`);
    assert.equal(new URL(page.url()).search, '?dia=jueves');
    await page.locator('.dish-add').first().click();
    await page.locator('#peekBtn').click();
    assert.match(await page.locator('#sheetBody').innerText(), /Mesa 12/);
    await page.context().close();
  });

  await prueba('la barra de secciones no tapa media pantalla y nada se sale de lo ancho', async () => {
    const casos: { nombre: string; opciones: Parameters<Browser['newContext']>[0]; grande: boolean; suelta: boolean }[] = [
      { nombre: 'Pixel 7', opciones: {}, grande: false, suelta: false },
      { nombre: 'Pixel 7, letra grande', opciones: {}, grande: true, suelta: false },
      { nombre: '320 px, inglés, letra grande', opciones: { viewport: { width: 320, height: 568 }, locale: 'en-US' }, grande: true, suelta: false },
      { nombre: '195 px (zoom 200 %), letra grande', opciones: { viewport: { width: 195, height: 422 } }, grande: true, suelta: true },
      { nombre: 'iPhone 13 en horizontal', opciones: { ...devices['iPhone 13 landscape'] }, grande: false, suelta: false },
    ];
    for (const c of casos) {
      const page = await telefono(b, c.opciones);
      await page.goto(`${BASE}/`);
      if (c.grande) await page.locator('#largeBtn').click();
      await page.locator('.tab').nth(1).click();
      const m = await page.evaluate(() => {
        const bar = document.getElementById('bar') as HTMLElement;
        return {
          suelta: bar.classList.contains('suelta'),
          barra: bar.getBoundingClientRect().height,
          peek: (document.getElementById('peek') as HTMLElement).getBoundingClientRect().height,
          alto: innerHeight,
          ancho: document.documentElement.scrollWidth - innerWidth,
        };
      });
      assert.equal(m.suelta, c.suelta, `${c.nombre}: barra ${m.suelta ? 'suelta' : 'fija'}`);
      const tapado = ((m.suelta ? 0 : m.barra) + m.peek) / m.alto;
      assert.ok(tapado < 0.5, `${c.nombre}: barra y comanda tapan ${Math.round(tapado * 100)} % de la pantalla`);
      assert.ok(m.ancho <= 0, `${c.nombre}: la página se sale ${m.ancho} px de lo ancho`);
      await page.context().close();
    }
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
    await page.context().close();
  });
} finally {
  await b.close();
  await servidor.cerrar();
}
terminar();
