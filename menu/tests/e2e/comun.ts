/**
 * Lo que comparten las pruebas en navegador (tests/e2e/*.e2e.ts): un servidor mínimo de dist/ y un
 * contador de pruebas. No usa `astro preview`, que solo deja correr uno por proyecto.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as dormir } from 'node:timers/promises';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json',
};

export interface Servidor {
  base: string;
  /** Milisegundos que tarda en contestar la carta ("/"), para simular señal muy lenta. */
  demoraCarta: number;
  cerrar(): Promise<void>;
}

/** Sirve dist/ como el hosting ("/" → index.html), con "Vary: Origin" como `astro preview` y otros hostings. */
export async function servirDist(puerto: number): Promise<Servidor> {
  const base = `http://127.0.0.1:${puerto}`;
  const s: Servidor = { base, demoraCarta: 0, cerrar: async () => {} };
  const http = createServer(async (req, res) => {
    const ruta = decodeURIComponent(new URL(req.url ?? '/', base).pathname);
    if (ruta === '/' && s.demoraCarta) await dormir(s.demoraCarta);
    const archivo = path.join(DIST, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    if (!archivo.startsWith(DIST)) { res.writeHead(403).end(); return; }
    try {
      const cuerpo = await readFile(archivo);
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', Vary: 'Origin' });
      res.end(cuerpo);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('No existe');
    }
  });
  await new Promise<void>((listo, mal) => { http.once('error', mal); http.listen(puerto, '127.0.0.1', () => listo()); });
  s.cerrar = () => new Promise<void>((listo) => http.close(() => listo()));
  return s;
}

let fallas = 0;
export async function prueba(nombre: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    console.log(`ok   ${nombre}`);
  } catch (e) {
    fallas++;
    console.log(`MAL  ${nombre}\n     ${e instanceof Error ? e.message.split('\n').join('\n     ') : String(e)}`);
  }
}
export function terminar(): void {
  if (fallas) {
    console.log(`\n${fallas} prueba(s) fallaron`);
    process.exit(1);
  }
  console.log('\nTodo bien.');
}
