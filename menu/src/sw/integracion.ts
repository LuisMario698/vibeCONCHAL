/**
 * Integración de Astro que escribe dist/sw.js al terminar el build.
 *
 * Toma src/sw/plantilla.js y le pone:
 * - la lista de archivos que el teléfono guarda en la primera visita: la carta (HTML), JS, fuentes, logo,
 *   manifiesto e íconos (todo dist/, menos lo de abajo);
 * - una versión: huella de esos archivos, de las fotos y de la plantilla. Si cambia un precio, cambia el HTML,
 *   cambia la versión y el teléfono baja la carta nueva y borra la vieja.
 * No se guardan de antemano: las fotos de la carta (/_astro/*.avif, .webp, .jpg: son decenas de variantes; el
 * service worker las guarda conforme se ven), sw.js, los archivos de configuración del hosting (_headers,
 * _redirects) ni 404.html (la página de "no existe" del hosting; sin señal, cualquier dirección abre la carta).
 */
import type { AstroIntegration } from 'astro';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Fotos de la carta (las variantes que genera astro:assets). Mismo patrón que FOTO en plantilla.js. */
export const FOTO = /^_astro\/.+\.(avif|webp|jpe?g)$/;
const FUERA = [/^sw\.js$/, /^_headers$/, /^_redirects$/, /^404\.html$/, /\.map$/, FOTO];

async function listar(raiz: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(path.join(raiz, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listar(raiz, r)));
    else out.push(r);
  }
  return out;
}

/** index.html → "/", menu/index.html → "/menu/", lo demás tal cual. */
export function aUrl(archivo: string): string {
  if (archivo === 'index.html') return '/';
  if (archivo.endsWith('/index.html')) return `/${archivo.slice(0, -'index.html'.length)}`;
  return `/${archivo}`;
}

export function armarServiceWorker(plantilla: string, version: string, urls: string[]): string {
  const conVersion = plantilla.replace("'__VERSION__'", JSON.stringify(version));
  const sw = conVersion.replace('[] /* __PRECACHE__ */', JSON.stringify(urls));
  if (sw === conVersion || conVersion === plantilla) throw new Error('src/sw/plantilla.js ya no tiene los marcadores __VERSION__ y __PRECACHE__');
  return sw;
}

export default function serviceWorker(): AstroIntegration {
  let raizProyecto = '';
  return {
    name: 'conchal-service-worker',
    hooks: {
      'astro:config:done': ({ config }) => {
        raizProyecto = fileURLToPath(config.root);
      },
      'astro:build:done': async ({ dir, logger }) => {
        const raiz = fileURLToPath(dir);
        const todos = (await listar(raiz)).sort();
        const archivos = todos.filter((a) => !FUERA.some((re) => re.test(a)));
        const fotos = todos.filter((a) => FOTO.test(a));
        const plantilla = await readFile(path.join(raizProyecto, 'src/sw/plantilla.js'), 'utf8');
        // la versión cambia si cambia cualquier archivo del sitio o el propio service worker (las fotos llevan
        // huella en el nombre: basta con su nombre)
        const huella = createHash('sha256').update(plantilla);
        for (const a of archivos) {
          huella.update(a);
          huella.update(await readFile(path.join(raiz, a)));
        }
        for (const f of fotos) huella.update(f);
        const version = huella.digest('hex').slice(0, 12);
        await writeFile(path.join(raiz, 'sw.js'), armarServiceWorker(plantilla, version, archivos.map(aUrl)));
        logger.info(`sw.js versión ${version}: ${archivos.length} archivos para abrir sin conexión; ${fotos.length} fotos se guardan conforme se ven`);
      },
    },
  };
}
