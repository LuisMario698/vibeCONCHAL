/**
 * Prueba de la carta como app del teléfono, en Chromium de verdad, sobre el sitio ya generado (dist/).
 *
 *   npm run build && npm run e2e
 *
 * Comprueba:
 *  1. Chrome la considera instalable (manifiesto, íconos, service worker) y no hay errores en consola.
 *  2. El service worker toma el control y guarda la carta.
 *  3. Sin señal: la carta abre (también con ?mesa=7), avisa "carta guardada", se puede anotar y ver la comanda.
 *  4. Con señal otra vez: vuelve la versión de la red, sin aviso.
 *  5. Red muy lenta (más de 3 s): se usa la copia guardada en vez de dejar la pantalla en blanco.
 *  6. Primera visita sin señal: se ve la página de "Sin conexión", no un error del navegador.
 *  7. Sin número de WhatsApp en negocio.json, la comanda no ofrece pedir por WhatsApp.
 *
 * Necesita Chromium de Playwright (npx playwright install chromium, una sola vez en una máquina nueva).
 */
import { chromium, devices, type Browser, type BrowserContext, type Page } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import { setTimeout as dormir } from 'node:timers/promises';

const PUERTO = Number(process.env['PUERTO'] ?? 4399);
const BASE = `http://127.0.0.1:${PUERTO}`;
const telefono = devices['Pixel 7'];

// Servidor mínimo de dist/ (como el hosting: "/" sirve index.html). No usa `astro preview`, que solo deja
// correr uno por proyecto.
const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json',
};
/** Milisegundos que tarda el servidor en contestar la carta (para simular señal muy lenta). */
let demoraCarta = 0;
const servidor = createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url ?? '/', BASE).pathname);
  if (ruta === '/' && demoraCarta) await dormir(demoraCarta);
  const archivo = path.join(DIST, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
  if (!archivo.startsWith(DIST)) { res.writeHead(403).end(); return; }
  try {
    const cuerpo = await readFile(archivo);
    // Vary: Origin como `astro preview` y otros hostings: la copia guardada debe encontrarse igual
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', Vary: 'Origin' });
    res.end(cuerpo);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('No existe');
  }
});
async function esperarServidor(): Promise<void> {
  await new Promise<void>((listo, mal) => { servidor.once('error', mal); servidor.listen(PUERTO, '127.0.0.1', () => listo()); });
}

let fallas = 0;
async function prueba(nombre: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    console.log(`ok   ${nombre}`);
  } catch (e) {
    fallas++;
    console.log(`MAL  ${nombre}\n     ${e instanceof Error ? e.message.split('\n').join('\n     ') : String(e)}`);
  }
}

async function nuevoTelefono(b: Browser): Promise<{ ctx: BrowserContext; page: Page; errores: string[] }> {
  const ctx = await b.newContext({ ...telefono, locale: 'es-MX', timezoneId: 'America/Hermosillo', serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errores: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(String(e)));
  return { ctx, page, errores };
}

/** Primera visita con señal y espera a que el service worker controle la página y termine de guardar. */
async function primeraVisita(page: Page, ruta = '/'): Promise<void> {
  await page.goto(BASE + ruta, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((r) => navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true }));
    }
  });
}

await esperarServidor();
const b = await chromium.launch();
try {
  await prueba('Chrome la considera instalable y sin errores en consola', async () => {
    const { ctx, page, errores } = await nuevoTelefono(b);
    await primeraVisita(page);
    const cdp = await ctx.newCDPSession(page);
    const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as { installabilityErrors: { errorId: string }[] };
    assert.deepEqual(installabilityErrors.map((e) => e.errorId), [], 'errores de instalación');
    const m = (await (await fetch(`${BASE}/manifest.webmanifest`)).json()) as { icons: { src: string; purpose: string }[]; display: string };
    assert.equal(m.display, 'standalone');
    assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'falta ícono maskable');
    for (const i of m.icons) assert.equal((await fetch(BASE + i.src)).status, 200, `no existe ${i.src}`);
    assert.equal((await fetch(`${BASE}/iconos/apple-touch-icon.png`)).status, 200);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  await prueba('sin señal: abre la carta guardada, avisa y deja anotar', async () => {
    const { ctx, page, errores } = await nuevoTelefono(b);
    await primeraVisita(page, '/?mesa=7');
    assert.equal(await page.locator('#copia').isVisible(), false, 'con señal no debe avisar');
    await ctx.setOffline(true);
    const fallidas: string[] = [];
    page.on('requestfailed', (r) => fallidas.push(r.url()));
    for (const ruta of ['/', '/?mesa=7', '/?dia=jueves']) {
      await page.goto(BASE + ruta, { waitUntil: 'load' });
      assert.ok(await page.locator('#copia').isVisible(), `sin aviso de copia en ${ruta}`);
      assert.equal(await page.locator('#copiaBtn').isVisible(), false, 'sin señal no se ofrece recargar');
      assert.ok((await page.locator('.dish').count()) > 5, `no se ven platillos en ${ruta}`);
    }
    await page.goto(`${BASE}/?mesa=7`, { waitUntil: 'load' });
    await page.locator('.dish-add').first().click();
    await page.locator('#peekBtn').click();
    await page.locator('#sheet.open').waitFor();
    const comanda = await page.locator('#sheetBody').innerText();
    assert.match(comanda, /Mesa 7/);
    assert.match(comanda, /Taco gobernador/);
    assert.equal(await page.locator('#waLink').count(), 0, 'no debe ofrecer WhatsApp sin número');
    // JS y fuentes (también las que se piden al abrir la comanda) se sirven de la copia
    const fuentes = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style}: ${f.status}`);
    });
    assert.ok(!fuentes.some((f) => f.endsWith('error')), `fuentes que no cargaron sin señal: ${fuentes.join(', ')}`);
    assert.ok(fuentes.filter((f) => f.endsWith('loaded')).length >= 5, `cargaron pocas fuentes: ${fuentes.join(', ')}`);
    assert.deepEqual(fallidas, [], 'pedidos que fallaron sin señal');
    await ctx.setOffline(false);
    await page.waitForFunction(() => !(document.getElementById('copiaBtn') as HTMLButtonElement).hidden);
    await page.reload({ waitUntil: 'load' });
    assert.equal(await page.locator('#copia').isVisible(), false, 'con señal otra vez debe verse la carta de la red');
    assert.deepEqual(errores.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
    await ctx.close();
  });

  await prueba('red de más de 3 s: usa la copia en vez de esperar', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    demoraCarta = 6000; // el servidor tarda 6 s en contestar la carta
    try {
      const inicio = Date.now();
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      const ms = Date.now() - inicio;
      assert.ok(ms < 5000, `tardó ${ms} ms`);
      assert.ok(await page.locator('#copia').isVisible(), 'debe avisar que es la copia');
    } finally {
      demoraCarta = 0;
    }
    await ctx.close();
  });

  await prueba('primera visita sin señal: página de "Sin conexión" en vez de error', async () => {
    const { ctx, page } = await nuevoTelefono(b);
    await primeraVisita(page);
    // borra la copia y simula que nunca se guardó
    await page.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    await ctx.setOffline(true);
    await page.goto(`${BASE}/`, { waitUntil: 'load' }).catch(() => undefined);
    assert.match(await page.locator('body').innerText(), /Sin conexión/);
    await ctx.close();
  });

  await prueba('el service worker no guarda lo que no es del sitio ni cambia sin versión nueva', async () => {
    const sw = await (await fetch(`${BASE}/sw.js`)).text();
    assert.doesNotMatch(sw, /__VERSION__|__PRECACHE__/, 'sw.js quedó sin armar');
    const lista = JSON.parse(/const ARCHIVOS = (\[.*?\]);/s.exec(sw)?.[1] ?? '[]') as string[];
    assert.ok(lista.includes('/'), 'la carta no está en la lista');
    assert.ok(lista.includes('/manifest.webmanifest'));
    assert.ok(!lista.some((u) => u === '/sw.js' || u === '/_headers'), 'sobran archivos');
    for (const u of lista) assert.equal((await fetch(BASE + u)).status, 200, `${u} no existe`);
  });
} finally {
  await b.close();
  servidor.close();
}

if (fallas) {
  console.log(`\n${fallas} prueba(s) fallaron`);
  process.exit(1);
}
console.log('\nTodo bien.');
