// @ts-check
import { defineConfig } from 'astro/config';

// Sitio estático: todo el HTML se genera en el build.
// Si ya hay dominio, defínelo en SITIO_URL (por ejemplo https://menu.conchal.mx)
// para que salgan las URL absolutas de Open Graph y la URL canónica.
export default defineConfig({
  output: 'static',
  ...(process.env.SITIO_URL ? { site: process.env.SITIO_URL } : {}),
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
