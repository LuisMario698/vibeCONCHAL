// @ts-check
import { defineConfig } from 'astro/config';
import serviceWorker from './src/sw/integracion.ts';
import precargaModulos from './src/build/precarga.ts';

// Sitio estático: todo el HTML se genera en el build.
// Si ya hay dominio, defínelo en SITIO_URL (por ejemplo https://menu.conchal.mx)
// para que salgan las URL absolutas de Open Graph y la URL canónica.
// precargaModulos() pide el JS desde el <head> (modulepreload); serviceWorker() escribe dist/sw.js al final del
// build (la carta abre sin señal después de la primera visita). En ese orden: el SW saca la huella del HTML ya listo.
export default defineConfig({
  output: 'static',
  ...(process.env.SITIO_URL ? { site: process.env.SITIO_URL } : {}),
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
  integrations: [precargaModulos(), serviceWorker()],
});
