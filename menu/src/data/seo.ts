/** Datos estructurados schema.org (Restaurant) para que Google muestre bien el negocio. */
import { menu, negocio } from './index.ts';
import { CLAVES_DIA } from '../scripts/logica/tiempo.ts';

const DIAS_SCHEMA = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function datosEstructurados(url: string | undefined) {
  const d = negocio.direccion;
  const digitos = negocio.telefono.replace(/\D/g, '');
  const porHorario = new Map<string, string[]>();
  CLAVES_DIA.forEach((clave, i) => {
    const h = negocio.horario[clave];
    if (!h) return;
    const k = `${h.abre}-${h.cierra}`;
    porHorario.set(k, [...(porHorario.get(k) ?? []), DIAS_SCHEMA[i] ?? '']);
  });
  const redes = [
    negocio.redes.instagram && `https://www.instagram.com/${negocio.redes.instagram}/`,
    negocio.redes.facebook && `https://www.facebook.com/${negocio.redes.facebook}`,
  ].filter((x): x is string => Boolean(x));

  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: negocio.nombre,
    ...(url ? { url } : {}),
    telephone: `+52 ${digitos.slice(0, 3)} ${digitos.slice(3, 6)} ${digitos.slice(6)}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${d.calle}, ${d.colonia}`,
      addressLocality: d.ciudad,
      addressRegion: 'Sonora',
      postalCode: d.codigoPostal,
      addressCountry: d.pais,
    },
    openingHoursSpecification: [...porHorario.entries()].map(([k, dias]) => {
      const [opens, closes] = k.split('-');
      return { '@type': 'OpeningHoursSpecification', dayOfWeek: dias, opens, closes };
    }),
    servesCuisine: negocio.cocina,
    currenciesAccepted: 'MXN',
    ...(redes.length ? { sameAs: redes } : {}),
    hasMenu: {
      '@type': 'Menu',
      name: 'Menú',
      inLanguage: ['es', 'en'],
      ...(url ? { url } : {}),
      hasMenuSection: menu.secciones.map((s) => ({
        '@type': 'MenuSection',
        name: s.nombre.es,
        hasMenuItem: menu.platillos
          .filter((p) => p.seccion === s.id)
          .map((p) => ({
            '@type': 'MenuItem',
            name: p.nombre.es,
            description: p.descripcion.es,
            // solo precios reales: los de ejemplo (demo.json) no se publican para Google
            ...(p.precio !== null ? { offers: { '@type': 'Offer', price: p.precio.toFixed(2), priceCurrency: 'MXN' } } : {}),
          })),
      })),
    },
  };
}
