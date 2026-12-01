/**
 * Prueba de la carta como app del teléfono, en Chromium de verdad, sobre el sitio ya generado (dist/).
 *
 *   npm run build && npm run e2e
 *
 * Comprueba:
 *  1. Chrome (completo, no el modo sin pantalla, que dice "instalable" a todo) la considera instalable: la página
 *     enlaza el manifiesto y los íconos miden lo que dicen.
 *  2. Sin señal: la carta abre (también con ?mesa=7 y ?dia=), avisa "carta guardada" y funcionan el pedido,
 *     la ficha y la vista del mesero, con todas sus fuentes. Las fotos que ya se vieron (también las de la
 *     primera visita, antes de que el service worker controlara la página) se ven; las demás se quedan en su
 *     recuadro borroso sin romper nada. Con señal otra vez, vuelve la versión de la red.
 *  3. Red de más de 3 s o servidor caído (5xx): se usa la copia guardada en vez de esperar o mostrar un error.
 *  4. "Cargar la más reciente" espera a la red aunque tarde más de 3 s y quita el aviso.
 *  5. Versión nueva publicada: se ve a la primera con señal, queda una sola copia y funciona sin señal.
 *  6. Versión nueva con señal mala (la instalación no termina): la copia guardada sigue completa y la comanda
 *     funciona sin señal (no queda un HTML nuevo con el JS viejo).
 *  6b. Versión nueva mientras sigue abierta una página vieja (abrió desde la copia con señal lenta): el paso 2 del
 *     pedido, que esa página baja con import(), ya no existe en el servidor, pero la versión nueva se quedó con el
 *     JS de la anterior y «Continuar» llega al paso 2.
 *  7. Service worker activo pero sin copia guardada: página de "Sin conexión" en vez de un error del navegador.
 *  8. sw.js armado: con la lista de archivos del sitio y sin los que no van (las fotos no se guardan de antemano).
 * Sin número de WhatsApp en negocio.json, el pedido no ofrece pedir por WhatsApp (dentro de la 2).
 *
 * Necesita Chromium de Playwright (npx playwright install chromium, una sola vez en una máquina nueva).
 */
import { chromium, devices, type Browser, type BrowserContext, type Page } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { servirDist, otraVersion, prueba, terminar } from './comun.ts';

const PUERTO = Number(process.env['PUERTO'] ?? 4399);
const { defaultBrowserType: _tipo, ...telefono } = devices['Pixel 7'];
const servidor = await servirDist(PUERTO);
const BASE = servidor.base;
const DIST = servidor.dist;

async function nuevoTelefono(b: Browser): Promise<{ ctx: BrowserContext; page: Page; errores: string[] }> {
  const ctx = await b.newContext({ ...telefono, locale: 'es-MX', timezoneId: 'America/Hermosillo', serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errores: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(String(e)));
  return { ctx, page, errores };
}

/** Primera visita con señal; espera (máximo 10 s) a que el service worker controle la página. */
async function primeraVisita(page: Page, ruta = '/'): Promise<void> {
  await page.goto(BASE + ruta, { waitUntil: 'load' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10_000 });
}

/** Espera a que en el teléfono quede solo la copia de esa versión (la vieja se borra al activar la nueva). */
async function soloCopia(page: Page, version: string): Promise<void> {
  // (waitForFunction no sirve aquí: una función async devuelve una promesa, que cuenta como "listo" al instante)
  let claves: string[] = [];
  for (let i = 0; i < 60; i++) {
    // las fotos van en su propia copia (conchal-fotos), que pasa de una versión a otra
    claves = (await page.evaluate(() => caches.keys())).filter((k) => k.startsWith('conchal-carta-'));
    if (claves.length === 1 && claves[0] === `conchal-carta-${version}`) return;
    await page.waitForTimeout(250);
  }
  throw new Error(`en el teléfono quedaron las copias ${claves.join(', ')}`);
}

/** Espera a que el service worker haya guardado al menos `n` fotos (las de la primera visita se las pasa la página). */
async function fotosGuardadas(page: Page, n: number): Promise<string[]> {
  let urls: string[] = [];
  for (let i = 0; i < 40; i++) {
    urls = await page.evaluate(async () => (await (await caches.open('conchal-fotos')).keys()).map((r) => new URL(r.url).pathname));
    if (urls.length >= n) return urls;
    await page.waitForTimeout(250);
  }
  throw new Error(`el service worker guardó ${urls.length} fotos`);
}

/** Agrega el primer platillo de la lista y devuelve el contador de la barra «Mi pedido». */
async function anotarPrimero(page: Page): Promise<string> {
  await page.locator('.list .ctl-add').first().click();
  return page.locator('#barN').innerText();
}

const b = await chromium.launch();
try {
  await prueba('Chrome la considera instalable: manifiesto enlazado e íconos del tamaño que dicen', async () => {
    const perfil = await mkdtemp(path.join(tmpdir(), 'conchal-perfil-'));
    // Chromium completo: el modo sin pantalla de chromium.launch() contesta "instalable" para cualquier página
    const ctx = await chromium.launchPersistentContext(perfil, { channel: 'chromium', ...telefono, locale: 'es-MX', serviceWorkers: 'allow' });
    try {
      const page = ctx.pages()[0] ?? (await ctx.newPage());
      const errores: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
      await primeraVisita(page);
      const cdp = await ctx.newCDPSession(page);
      const { url } = (await cdp.send('Page.getAppManifest')) as { url: string };
      assert.ok(url.endsWith('/manifest.webmanifest'), `la página no enlaza el manifiesto (${url || 'ninguno'})`);
      const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as { installabilityErrors: { errorId: string }[] };
      assert.deepEqual(installabilityErrors.map((e) => e.errorId), [], 'errores de instalación');
      const m = (await (await fetch(`${BASE}/manifest.webmanifest`)).json()) as { icons: { src: string; sizes: string; purpose: string }[]; display: string };
      assert.equal(m.display, 'standalone');
      assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'falta ícono maskable');
      const iconos = [...m.icons, { src: '/iconos/apple-touch-icon.png', sizes: '180x180', purpose: 'any' }];
      for (const i of iconos) {
        const r = await fetch(BASE + i.src);
        assert.equal(r.status, 200, `no existe ${i.src}`);
        const meta = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
        assert.equal(`${meta.width}x${meta.height}`, i.sizes, `${i.src} no mide ${i.sizes}`);
      }
      assert.deepEqual(errores, []);
    } finally {
      await ctx.close();
      await rm(perfil, { recursive: true, force: true });
    }
  });

  await prueba('sin señal: abre la carta guardada, avisa y funcionan pedido, ficha y mesero', async () => {
    const { ctx, page, errores } = await nuevoTelefono(b);
    await primeraVisita(page, '/?mesa=7');
    assert.equal(await page.locator('#copia').isVisible(), false, 'con señal no debe avisar');
    // la foto de la portada bajó antes de que el service worker controlara la página: la página se la pasa
    const portada = await page.locator('.hero img').evaluate((img) => new URL((img as HTMLImageElement).currentSrc).pathname);
    assert.ok((await fotosGuardadas(page, 1)).includes(portada), 'no se guardó la foto de la portada de la primera visita');
    await ctx.setOffline(true);
    const fallidas: string[] = [];
    page.on('requestfailed', (r) => fallidas.push(r.url()));
    for (const ruta of ['/', '/?dia=jueves', '/?mesa=7']) {
      await page.goto(BASE + ruta, { waitUntil: 'load' });
      assert.ok(await page.locator('#copia').isVisible(), `sin aviso de copia en ${ruta}`);
      assert.equal(await page.locator('#copiaBtn').isVisible(), false, 'sin señal no se ofrece recargar');
      assert.ok((await page.locator('.list .dish').count()) > 5, `no se ven platillos en ${ruta}`);
    }
    await page.waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>('.hero img');
      return !!img && img.complete && img.naturalWidth > 0;
    }, null, { timeout: 5000 });
    // ficha de un platillo con nombre distinto en inglés (su foto grande puede no estar guardada); agregar la cierra
    await page.locator('#n-atun .abrir').click();
    await page.locator('#ficha.open').waitFor();
    await page.locator('#ficha [data-act="f-add"]').click();
    await page.locator('#ficha').waitFor({ state: 'hidden' });
    await page.locator('#bar').click();
    await page.locator('#pedido.open').waitFor();
    const pedido = await page.locator('#pedidoBody').innerText();
    assert.match(pedido, /Mesa 7/);
    assert.match(pedido, /Tostada de atún/);
    // el paso 2 (un .js aparte, que se baja al usarse) también está guardado: «Comer aquí» con la mesa del QR
    await page.locator('[data-act="continuar"]').click();
    await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor();
    assert.equal(await page.locator('input[name="tipo"][value="aqui"]').isChecked(), true);
    assert.equal(await page.locator('#pd-mesa').inputValue(), '7');
    const texto = decodeURIComponent((await page.locator('#waEnviar').getAttribute('href'))?.split('text=')[1] ?? '');
    assert.match(texto, /Comer aquí · Mesa 7/);
    await page.locator('[data-act="waiter"]').click();
    await page.locator('#mesero.open').waitFor();
    assert.match(await page.locator('#meseroIn').innerText(), /Mesa 7/);
    const fuentes = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map((f) => `${f.family.replace(/"/g, '')} ${f.weight} ${f.style}: ${f.status}`);
    });
    assert.ok(!fuentes.some((f) => f.endsWith('error')), `fuentes que no cargaron sin señal: ${fuentes.join(', ')}`);
    assert.ok(fuentes.includes('Fraunces 600 normal: loaded'), `Fraunces no cargó: ${fuentes.join(', ')}`);
    assert.ok(fuentes.includes('DM Sans 400 800 normal: loaded'), `DM Sans no cargó: ${fuentes.join(', ')}`);
    // sin señal solo pueden faltar fotos que nunca se vieron (se quedan en su recuadro borroso)
    assert.deepEqual(fallidas.filter((u) => !/\/_astro\/.+\.(avif|webp|jpe?g)$/.test(new URL(u).pathname)), [], 'pedidos que fallaron sin señal');
    await ctx.setOffline(false);
    await page.goto(`${BASE}/`, { waitUntil: 'load' });
    assert.equal(await page.locator('#copia').isVisible(), false, 'con señal otra vez debe verse la carta de la red');
    assert.deepEqual(errores.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
    await ctx.close();
  });

  await prueba('red de más de 3 s o servidor caído: usa la copia en vez de esperar o mostrar el error', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    servidor.demoraCarta = 6000;
    try {
      const inicio = Date.now();
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      const ms = Date.now() - inicio;
      assert.ok(ms >= 2900 && ms < 4000, `tardó ${ms} ms (debe usar la copia a los 3 s)`);
      assert.ok(await page.locator('#copia').isVisible(), 'debe avisar que es la copia');
    } finally {
      servidor.demoraCarta = 0;
    }
    servidor.errores['/'] = 502;
    try {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      assert.ok(await page.locator('#copia').isVisible(), 'con el servidor caído debe mostrar la copia');
    } finally {
      delete servidor.errores['/'];
    }
    await ctx.close();
  });

  await prueba('"Cargar la más reciente" espera a la red aunque tarde más de 3 s', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page, '/?mesa=3');
    servidor.dist = await otraVersion('reciente', { marca: 'Recién publicada.' });
    servidor.demoraCarta = 5000;
    try {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      assert.ok(await page.locator('#copiaBtn').isVisible(), 'con señal debe ofrecer cargar la más reciente');
      await Promise.all([
        page.waitForResponse((r) => r.url().includes('fresca') && r.request().isNavigationRequest(), { timeout: 15_000 }),
        page.locator('#copiaBtn').click(),
      ]);
      await page.waitForLoadState('load');
      assert.doesNotMatch(page.url(), /fresca/);
      assert.equal(await page.locator('#copia').isVisible(), false, 'sigue el aviso de copia');
      assert.match(await page.locator('#sec-mar').innerText(), /Recién publicada/);
    } finally {
      servidor.demoraCarta = 0;
      servidor.dist = DIST;
    }
    await ctx.close();
  });

  await prueba('versión nueva: se ve a la primera, queda una sola copia y funciona sin señal', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    servidor.dist = await otraVersion('v2', { marca: 'Versión dos.', renombrarJs: true });
    try {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      assert.match(await page.locator('#sec-mar').innerText(), /Versión dos/, 'no se ve la versión nueva');
      await soloCopia(page, 'v2');
      await ctx.setOffline(true);
      await page.goto(`${BASE}/?mesa=5`, { waitUntil: 'load' });
      const texto = await page.locator('#sec-mar').innerText();
      assert.match(texto, /Versión dos/, `sin señal se ve la versión vieja (copia: ${await page.evaluate(() => document.documentElement.hasAttribute('data-copia'))}) ${texto.slice(0, 120)}`);
      assert.equal(await anotarPrimero(page), '1', 'sin señal el pedido no funciona');
    } finally {
      servidor.dist = DIST;
    }
    await ctx.close();
  });

  await prueba('versión nueva con señal mala: la copia sigue completa y el pedido funciona sin señal', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    // se publica una versión con JS nuevo, pero la señal es tan mala que la carta tarda 5 s y sw.js no llega
    servidor.dist = await otraVersion('v3', { marca: 'Versión tres.', renombrarJs: true });
    servidor.demoraCarta = 5000;
    servidor.errores['/sw.js'] = 503;
    try {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      assert.ok(await page.locator('#copia').isVisible(), 'debió usar la copia');
      await page.waitForTimeout(4000); // llega tarde la respuesta de la red
      await ctx.setOffline(true);
      await page.goto(`${BASE}/?mesa=4`, { waitUntil: 'load' });
      assert.equal(await anotarPrimero(page), '1', 'la copia quedó con un HTML que pide un JS que no está');
    } finally {
      servidor.demoraCarta = 0;
      delete servidor.errores['/sw.js'];
      servidor.dist = DIST;
    }
    await ctx.close();
  });

  await prueba('versión nueva con una página vieja abierta: el paso 2 del pedido (import()) sigue llegando', async () => {
    const { ctx, page, errores } = await nuevoTelefono(b);
    await primeraVisita(page);
    // se publica otra versión con otro nombre para el paso 2; el cliente vuelve con señal lenta: le toca la copia
    // (la versión vieja) y la nueva se instala por detrás, borrando la copia vieja
    servidor.dist = await otraVersion('v4', { marca: 'Versión cuatro.', renombrarPedido: true });
    servidor.demoraCarta = 6000;
    try {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      assert.ok(await page.locator('#copia').isVisible(), 'debió abrir la copia');
      assert.doesNotMatch(await page.locator('#sec-mar').innerText(), /Versión cuatro/);
      await soloCopia(page, 'v4');
      servidor.demoraCarta = 0;
      const viejo = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).find((u) => /pedido-ui/.test(u)) ?? '');
      assert.equal(await anotarPrimero(page), '1');
      await page.locator('#bar').click();
      await page.locator('#pedido.open').waitFor();
      await page.locator('[data-act="continuar"]').click();
      await page.locator('#pedido[data-paso="2"] #waEnviar').waitFor({ timeout: 5000 });
      assert.equal(viejo, '', 'el paso 2 no debió bajarse antes de agregar');
      // (el archivo vino de la copia: en el servidor ya no existe)
      const pedido = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).find((u) => /pedido-ui/.test(u)) ?? '');
      // (el de la versión nueva termina en «-v4.js»; el hash del viejo también puede llevar guiones, «C-qId4w1»)
      assert.match(pedido, /^\/_astro\/pedido-ui\..+\.js$/, `se pidió ${pedido}`);
      assert.doesNotMatch(pedido, /-v4\.js$/, `se pidió el de la versión nueva: ${pedido}`);
      assert.equal((await fetch(BASE + pedido)).status, 404, 'el servidor todavía tiene el paso 2 viejo: la prueba no prueba nada');
    } finally {
      servidor.demoraCarta = 0;
      servidor.dist = DIST;
    }
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  await prueba('service worker activo sin copia guardada: página de "Sin conexión" en vez de error', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    // el teléfono borró la copia (falta de espacio) pero el service worker sigue registrado
    await page.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    await ctx.setOffline(true);
    await page.goto(`${BASE}/`, { waitUntil: 'load' }).catch(() => undefined);
    assert.match(await page.locator('body').innerText(), /Sin conexión/);
    await ctx.close();
  });

  await prueba('sw.js armado con la lista de archivos del sitio y sin los que no van', async () => {
    const sw = await (await fetch(`${BASE}/sw.js`)).text();
    assert.doesNotMatch(sw, /__VERSION__|__PRECACHE__/, 'sw.js quedó sin armar');
    assert.match(sw, /const VERSION = "[0-9a-f]{12}"/);
    const lista = JSON.parse(/const ARCHIVOS = (\[.*?\]);/s.exec(sw)?.[1] ?? '[]') as string[];
    for (const u of ['/', '/manifest.webmanifest', '/iconos/icono-192.png', '/favicon.png']) assert.ok(lista.includes(u), `falta ${u}`);
    assert.ok(lista.some((u) => u.startsWith('/_astro/') && u.endsWith('.js')), 'falta el JS');
    assert.equal(lista.filter((u) => u.endsWith('.woff2')).length, 2, 'faltan las fuentes');
    // el logo va en línea, en vectores dentro del HTML (Logo.astro): ya no hay un PNG del logo que guardar
    assert.ok(!lista.some((u) => /^\/_astro\/logo\..+\.png$/.test(u)), 'sobra el PNG del logo');
    assert.ok(!lista.some((u) => ['/sw.js', '/_headers', '/404.html'].includes(u)), 'sobran archivos');
    assert.ok(!lista.some((u) => /\.(avif|webp|jpe?g)$/.test(u)), 'las fotos no se guardan de antemano');
    for (const u of lista) assert.equal((await fetch(BASE + u)).status, 200, `${u} no existe`);
  });
} finally {
  await b.close();
  await servidor.cerrar();
}
terminar();
