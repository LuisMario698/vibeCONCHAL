/**
 * Carga y valida los datos del menú en el build. Si hay un error, el build se detiene
 * con un mensaje que dice el archivo, el campo y qué está mal.
 */
import { z } from 'astro/zod';
import menuJson from './menu.json';
import negocioJson from './negocio.json';
import { esquemaMenu, esquemaNegocio, type Menu, type Negocio, type Textos } from './esquema.ts';
import type { Horario } from '../scripts/logica/tiempo.ts';

function validar<T>(archivo: string, esquema: z.ZodType<T>, datos: unknown): T {
  const r = esquema.safeParse(datos);
  if (r.success) return r.data;
  throw new Error(`\n\nHay un error en src/data/${archivo}:\n${z.prettifyError(r.error)}\n`);
}

export const menu: Menu = validar('menu.json', esquemaMenu, menuJson);
export const negocio: Negocio = validar('negocio.json', esquemaNegocio, negocioJson);

export const textos: { es: Textos; en: Textos } = menu.textos;

export function platillo(id: string) {
  const p = menu.platillos.find((x) => x.id === id);
  if (!p) throw new Error(`Platillo desconocido: ${id}`);
  return p;
}

/** Lo que el script del navegador necesita, en un solo JSON dentro del HTML. */
export function datosCliente() {
  return {
    platillos: menu.platillos.map((p) => ({
      id: p.id, seccion: p.seccion, dibujo: p.dibujo, etiquetas: p.etiquetas, precio: p.precio,
      nombre: p.nombre, descripcion: p.descripcion,
    })),
    etiquetas: menu.etiquetas,
    promos: menu.promos,
    textos: menu.textos,
    zona: negocio.zonaHoraria,
    horario: negocio.horario satisfies Horario,
    whatsapp: negocio.whatsapp,
  };
}

export type DatosCliente = ReturnType<typeof datosCliente>;
