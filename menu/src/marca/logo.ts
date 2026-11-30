/**
 * El logo vectorial (marca/logo.svg), ya separado en piezas, para la banda (Logo.astro) y la intro (Intro.astro).
 * Va en línea en el HTML: no hay que esperar ninguna descarga y es nítido a cualquier tamaño y densidad.
 */
import fuente from '../../marca/logo.svg?raw';
import { leerLogo } from './piezas.ts';

export { ANCHO, ALTO, TRAZO_FRASE, unir, vista, type Pieza, type Caja } from './piezas.ts';
export const logo = leerLogo(fuente);
