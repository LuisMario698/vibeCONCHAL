/**
 * Lo que app.ts le pasa a pedido-ui.ts (el paso 2 de «Mi pedido», que se carga aparte) y lo que este le devuelve.
 * Solo tipos: no agrega nada al JavaScript.
 */
import type { DatosCliente } from '../data/index.ts';
import type { ClaveTexto } from '../data/esquema.ts';
import type { FotoLista } from '../data/fotos.ts';
import type { Comanda } from './logica/comanda.ts';
import type { Idioma } from './logica/tiempo.ts';
import type { Tipo } from './logica/pedido.ts';

export type Datos = DatosCliente & { fotos: Record<string, FotoLista> };
export type Paso = 1 | 2 | 'listo';
export type Promo = Datos['promos'][number];

export interface Ctx {
  D: Datos;
  t(k: ClaveTexto, v?: Record<string, string | number>, lang?: Idioma): string;
  esc(s: string): string;
  lang(): Idioma;
  comanda(): Comanda;
  guardar(): void;
  /** los renglones: `clave` (platillo y opciones), `sel` (lo elegido) y el precio de una pieza con sus opciones */
  lineas(): { clave: string; id: string; sel: readonly string[]; cantidad: number; precio: number | null; nota: string }[];
  /** los nombres de lo elegido en un renglón («Grande», «Sin cebolla») */
  opciones(sel: readonly string[], lang?: Idioma): string[];
  total(): number | null;
  count(): number;
  articulos(n: number): string;
  nombre(id: string, lang?: Idioma): string;
  promo(): Promo | null;
  /** la mesa que vino en el QR (?mesa=), si sigue vigente */
  mesaQr(): string | null;
  /** el número de WhatsApp al que va el pedido (null: el cliente elige el chat) */
  numero(): string | null;
  /** el número de prueba de la demo (?wa=), si hay */
  numeroPrueba(): string | null;
  /** la foto de un platillo para el pedido (o su cuadro de madera), con `sizes` y la clase dada */
  foto(id: string, sizes: string, clase: string): string;
  wireImages(r: ParentNode): void;
  announce(msg: string): void;
  paso(): Paso;
  /** cambia de vista (con su paso en el historial si `historial`) */
  irA(p: Paso, historial: boolean): void;
  /** un paso atrás (por el historial, como el Atrás del teléfono) */
  atras(): void;
  /** «Vaciar pedido» (con su confirmación) junto al botón `izq`, como en el pie del paso 1 */
  pieVaciar(izq: string): string;
  porToque(): boolean;
}

export interface DatosMesero {
  mesa: string | null;
  nombre: string;
  tipo: Tipo | null;
  folio: string | null;
  enviado: 'no' | 'igual' | 'cambio';
}

export interface UI {
  /** pinta la vista actual (2 o «listo») completa */
  render(): void;
  /** cambió el pedido con la vista a la vista: el resumen, el total y el enlace (sin tocar lo que se escribe) */
  actualizar(): void;
  /** cambia de vista con su movimiento; `pintar` pone la vista nueva */
  transicion(dir: 1 | -1, pintar: () => void): void;
  /** al abrir con la burbuja: «listo» si ya se mandó y no cambió nada; si no, el paso 2 */
  pasoBurbuja(): 2 | 'listo';
  /** ya en la hoja abierta con la burbuja: el foco a la tarjeta elegida o al primer dato que falta */
  enfocarInicio(): void;
  /**
   * Para la vista del mesero: la mesa y el nombre (solo si es para comer aquí), el tipo, el folio (sin crear uno) y
   * si ya se mandó por WhatsApp ('igual': tal cual; 'cambio': después cambió algo).
   */
  mesero(): DatosMesero;
  /** se vació el pedido */
  vaciado(): void;
  /** la hoja se cerró */
  alCerrar(): void;
}
