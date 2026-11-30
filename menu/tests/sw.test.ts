import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const hayBuild = existsSync(new URL('sw.js', dist));

// el paso 2 de «Mi pedido» es un archivo aparte (import() al abrir la hoja): sin señal también debe estar guardado
test('sw: cada .js de dist/_astro está en la lista que se guarda para abrir sin señal', { skip: !hayBuild && 'sin dist/ (corre npm run build antes)' }, async () => {
  const sw = await readFile(new URL('sw.js', dist), 'utf8');
  const lista = JSON.parse(/const ARCHIVOS = (\[.*?\]);/s.exec(sw)?.[1] ?? '[]') as string[];
  const js = (await readdir(new URL('_astro/', dist))).filter((f) => f.endsWith('.js'));
  assert.ok(js.length >= 2, `se esperaba el JS de la carta y el del pedido, hay ${js.length}`);
  for (const f of js) assert.ok(lista.includes(`/_astro/${f}`), `/_astro/${f} no está en la precarga del service worker`);
});
