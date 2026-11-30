import { test } from 'node:test';
import assert from 'node:assert/strict';
import { precargarModulos } from '../src/build/precarga.ts';

test('el JS de la página se pide desde el <head> (modulepreload), una sola vez', () => {
  const html = '<html><head><title>x</title></head><body><main></main><script type="module" src="/_astro/a.js"></script></body></html>';
  const out = precargarModulos(html);
  assert.ok(out.includes('<link rel="modulepreload" href="/_astro/a.js"></head>'));
  assert.ok(out.indexOf('modulepreload') < out.indexOf('<body>'));
  // si ya está, no se repite
  assert.equal(precargarModulos(out), out);
});

test('sin scripts de módulo con src, el HTML queda igual', () => {
  const html = '<html><head></head><body><script type="module">1</script><script src="/b.js"></script></body></html>';
  assert.equal(precargarModulos(html), html);
});
