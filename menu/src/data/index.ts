/**
 * Carga y valida los datos del menú en el build. Si hay un error, el build se detiene
 * con un mensaje que dice el archivo, el campo y qué está mal.
 */
import { z } from 'astro/zod';
import path from 'node:path';
import menuJson from './menu.json';
import negocioJson from './negocio.json';
import demoJson from './demo.json';
import { esquemaMenu, esquemaNegocio, esquemaDemo, type Menu, type Negocio, type Demo, type Platillo, type Textos } from './esquema.ts';
import type { Horario } from '../scripts/logica/tiempo.ts';

function validar<T>(archivo: string, esquema: z.ZodType<T>, datos: unknown): T {
  const r = esquema.safeParse(datos);
  if (r.success) return r.data;
  throw new Error(`\n\nHay un error en src/data/${archivo}:\n${z.prettifyError(r.error)}\n`);
}

function error(archivo: string, campo: string, mensaje: string): never {
  throw new Error(`\n\nHay un error en src/data/${archivo}:\n✖ ${mensaje}\n  → at ${campo}\n`);
}

export const menu: Menu = validar('menu.json', esquemaMenu, menuJson);
export const negocio: Negocio = validar('negocio.json', esquemaNegocio, negocioJson);
export const demo: Demo = validar('demo.json', esquemaDemo, demoJson);

// las fotos que pide menu.json deben existir en src/fotos/
const enDisco = new Set(Object.keys(import.meta.glob('../fotos/*.{jpg,jpeg,png,webp}')).map((r) => path.basename(r)));
for (const archivo of Object.keys(menu.fotos)) {
  if (!enDisco.has(archivo)) error('menu.json', `fotos.${archivo}`, `No existe el archivo src/fotos/${archivo}`);
}
for (const id of Object.keys(demo.precios)) {
  if (!menu.platillos.some((p) => p.id === id)) error('demo.json', `precios.${id}`, `El platillo "${id}" no existe en menu.json`);
}

export const textos: { es: Textos; en: Textos } = menu.textos;

export function platillo(id: string): Platillo {
  const p = menu.platillos.find((x) => x.id === id);
  if (!p) throw new Error(`Platillo desconocido: ${id}`);
  return p;
}

/**
 * El precio que se muestra: el real de menu.json y, si no hay y la demo está activa, el de ejemplo de demo.json.
 * Cuando el dueño dé los precios se escriben en menu.json y se pone "activo": false en demo.json.
 */
export function precioDe(p: Platillo): number | null {
  if (p.precio !== null) return p.precio;
  return demo.activo ? (demo.precios[p.id] ?? null) : null;
}

/** ¿Se ve algún precio de ejemplo? Entonces sale la cinta «Demo · precios de ejemplo». */
export const hayDemo = demo.activo && menu.platillos.some((p) => p.precio === null && demo.precios[p.id] !== undefined);

/** Lo que el script del navegador necesita, en un solo JSON dentro del HTML (las fotos las agrega index.astro). */
export function datosCliente() {
  return {
    platillos: menu.platillos.map((p) => ({
      id: p.id, seccion: p.seccion, foto: p.foto, etiquetas: p.etiquetas, precio: precioDe(p),
      nombre: p.nombre, descripcion: p.descripcion, mods: p.modificadores ?? [],
    })),
    /** los grupos de modificadores que usa algún platillo (los que no usa ninguno no se mandan) */
    grupos: Object.fromEntries(Object.entries(menu.modificadores.grupos).filter(([g]) => menu.platillos.some((p) => p.modificadores?.includes(g)))),
    opcionesEjemplo: menu.modificadores.ejemplo,
    secciones: menu.secciones.map((s) => ({ id: s.id, nombre: s.nombre })),
    etiquetas: menu.etiquetas,
    promos: menu.promos,
    textos: menu.textos,
    demo: hayDemo,
    zona: negocio.zonaHoraria,
    horario: negocio.horario satisfies Horario,
    whatsapp: negocio.whatsapp,
    pedidos: negocio.pedidos,
    /** «Recoges en Blvd. Benito Juárez García s/n, Centro, Puerto Peñasco» */
    direccion: { calle: negocio.direccion.calle, colonia: negocio.direccion.colonia, ciudad: negocio.direccion.ciudad },
  };
}

export type DatosCliente = ReturnType<typeof datosCliente>;
