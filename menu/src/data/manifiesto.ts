/**
 * Manifiesto de la app web: lo que el teléfono usa al "Instalar" o "Agregar a inicio" la carta
 * (nombre bajo el ícono, ícono, colores de la pantalla de arranque, abrir sin barra del navegador).
 * Lo sirve src/pages/manifest.webmanifest.ts.
 */
import { negocio, textos } from './index.ts';

export function manifiesto() {
  return {
    id: '/',
    name: negocio.nombre,
    short_name: negocio.nombreCorto,
    description: textos.es.metaDesc,
    lang: 'es-MX',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // Café Madera de la banda de arriba (la fachada): la pantalla de arranque se funde con la carta
    background_color: '#5A3325',
    theme_color: '#5A3325',
    categories: ['food', 'lifestyle'],
    icons: [
      { src: '/iconos/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/iconos/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/iconos/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
