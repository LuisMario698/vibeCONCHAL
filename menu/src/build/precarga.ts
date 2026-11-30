/**
 * Integración de Astro: al terminar el build, cada página pide su JavaScript desde el <head>.
 *
 * Astro deja el <script type="module"> al final del <body>, después de ~190 KB de HTML (la carta completa y el logo
 * vectorial). En un teléfono lento el navegador lo descubre hasta que termina de leer todo eso, y la foto de la
 * portada se muestra hasta que corre el script. Con un <link rel="modulepreload"> en el <head>, el JS se pide con
 * los primeros bytes de la página, a la par del HTML. (Corre antes que serviceWorker(), que saca la huella del HTML.)
 */
import type { AstroIntegration } from 'astro';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Agrega al <head> un modulepreload por cada script de módulo con src propio (si no lo tiene ya). */
export function precargarModulos(html: string): string {
  const srcs = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*>/g)].map((m) => m[1] ?? '').filter(Boolean);
  const nuevos = [...new Set(srcs)].filter((src) => !html.includes(`rel="modulepreload" href="${src}"`));
  if (!nuevos.length || !html.includes('</head>')) return html;
  return html.replace('</head>', `${nuevos.map((src) => `<link rel="modulepreload" href="${src}">`).join('')}</head>`);
}

export default function precargaModulos(): AstroIntegration {
  return {
    name: 'conchal-precarga-modulos',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const raiz = fileURLToPath(dir);
        let n = 0;
        for (const e of await readdir(raiz, { withFileTypes: true, recursive: true })) {
          if (!e.isFile() || !e.name.endsWith('.html')) continue;
          const archivo = path.join(e.parentPath, e.name);
          const antes = await readFile(archivo, 'utf8');
          const despues = precargarModulos(antes);
          if (despues !== antes) { await writeFile(archivo, despues); n++; }
        }
        logger.info(`modulepreload en el <head> de ${n} página(s)`);
      },
    },
  };
}
