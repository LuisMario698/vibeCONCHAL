/**
 * Reglas de los datos del menú. Se revisan en cada build: si algo no cuadra,
 * el build se detiene y dice qué campo de qué archivo hay que arreglar.
 */
import { z } from 'astro/zod';
import { CLAVES_DIA } from '../scripts/logica/tiempo.ts';
import { DIBUJOS, type Dibujo } from '../scripts/dibujos.ts';

export const CLAVES_TEXTO = [
  'metaTitle', 'metaDesc', 'large', 'tagline', 'place', 'searchLabel', 'searchPh', 'clear', 'navLabel', 'langBtn',
  'cue', 'hoursToday', 'pay', 'noPromoT', 'noPromoD', 'promoToday', 'addPrefix', 'more', 'minus', 'inOrder',
  'results', 'noResT', 'noResD', 'seeAll', 'plato1', 'platoN', 'peekEmpty', 'peekEmptySub', 'peekTitle', 'open',
  'total', 'sheetTitle', 'close', 'mesa', 'mesaNote', 'dec', 'inc', 'qtyOf', 'addNote', 'editNote', 'noteLabel',
  'notePh', 'save', 'promoDiscount', 'waiterBtn', 'waBtn', 'notCharge', 'clearBtn', 'clearQ', 'clearYes', 'clearNo',
  'cleared', 'emptyHand', 'emptyD', 'backMenu', 'waiterTitle', 'waiterSub', 'waiterEn', 'waiterClose', 'waiterCount',
  'fAdd', 'fAddMore', 'fQty', 'fNone', 'price', 'inSpanish', 'added', 'removed', 'removedAll', 'visitTitle', 'hoursT',
  'closedDay', 'hoursRange', 'payT', 'whereT', 'phoneT', 'wifiT', 'wifiNet', 'wifiPass', 'socialT', 'copyAddr',
  'copyPhone', 'copied', 'copyFail', 'legal', 'waHello', 'waEncargo', 'waTotalPend', 'waTotal', 'waAsk',
  'updated', 'copiaT', 'copiaD', 'copiaBtn', 'installT', 'installD', 'installBtn', 'installIos', 'installed',
] as const;

const texto = z.string().trim().min(1, 'No puede quedar vacío');
const bilingue = z.strictObject({ es: texto, en: texto });
const id = z.string().regex(/^[a-z0-9-]+$/, 'Usa solo minúsculas, números y guiones (sin acentos ni espacios)');
const hora = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, 'Hora en formato de 24 horas, por ejemplo "12:00" o "22:30"');
const dia = z.enum(CLAVES_DIA, { error: `Día no válido. Usa: ${CLAVES_DIA.join(', ')} (sin acentos)` });
const dibujo = z.enum(Object.keys(DIBUJOS) as [Dibujo, ...Dibujo[]], {
  error: `Dibujo no válido. Usa: ${Object.keys(DIBUJOS).join(', ')}`,
});
const precio = z
  .number({ error: 'El precio va como número sin signo de pesos (por ejemplo 145), o null si aún no se sabe' })
  .positive('El precio debe ser mayor que cero')
  .nullable();

const textos = z.record(z.enum(CLAVES_TEXTO), z.string());

const etiqueta = z.strictObject({
  texto: bilingue,
  alerta: z.boolean(),
  aviso: z.strictObject({ titulo: bilingue, texto: bilingue }),
  comanda: bilingue.optional(),
});

const platillo = z.strictObject({
  id,
  seccion: id,
  dibujo,
  etiquetas: z.array(id),
  precio,
  nombre: bilingue,
  descripcion: bilingue,
});

const promo = z.strictObject({
  dia,
  platillo: id,
  titulo: bilingue,
  condiciones: bilingue,
  ver: bilingue,
  resumen: bilingue,
  etiqueta: bilingue,
  comanda: bilingue,
  aviso: z.strictObject({ titulo: bilingue, texto: bilingue }),
  mesero: texto,
});

export const esquemaMenu = z
  .strictObject({
    secciones: z
      .array(
        z.strictObject({
          id,
          nombre: bilingue,
          nota: bilingue.nullable(),
          /** palabras extra para el buscador que encuentran todos los platillos de la sección ("bebidas", "drinks") */
          claves: bilingue.optional(),
        }),
      )
      .min(1),
    casa: z.array(id),
    platillos: z.array(platillo).min(1),
    etiquetas: z.record(id, etiqueta),
    promos: z.array(promo),
    textos: z.strictObject({ es: textos, en: textos }),
  })
  .superRefine((m, ctx) => {
    const problema = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const secciones = new Set(m.secciones.map((s) => s.id));
    const ids = new Set<string>();
    if (secciones.size !== m.secciones.length) problema(['secciones'], 'Hay dos secciones con el mismo id');
    if (!secciones.has('casa')) problema(['secciones'], 'Falta la sección "casa" (Lo de la casa)');
    m.platillos.forEach((p, i) => {
      if (ids.has(p.id)) problema(['platillos', i, 'id'], `El id "${p.id}" está repetido`);
      ids.add(p.id);
      if (!secciones.has(p.seccion) || p.seccion === 'casa') {
        problema(['platillos', i, 'seccion'], `La sección "${p.seccion}" no existe (o es "casa", que solo lleva accesos)`);
      }
      p.etiquetas.forEach((e, j) => {
        if (!m.etiquetas[e]) problema(['platillos', i, 'etiquetas', j], `La etiqueta "${e}" no está definida en "etiquetas"`);
      });
    });
    m.secciones.forEach((s, i) => {
      if (s.id !== 'casa' && !m.platillos.some((p) => p.seccion === s.id)) {
        problema(['secciones', i], `La sección "${s.id}" no tiene platillos`);
      }
    });
    m.casa.forEach((c, i) => {
      if (!ids.has(c)) problema(['casa', i], `El platillo "${c}" no existe`);
    });
    const dias = new Set<string>();
    m.promos.forEach((p, i) => {
      if (!ids.has(p.platillo)) problema(['promos', i, 'platillo'], `El platillo "${p.platillo}" no existe`);
      if (dias.has(p.dia)) problema(['promos', i, 'dia'], `Ya hay otra promo el ${p.dia}`);
      dias.add(p.dia);
    });
  });

const telefono = z
  .string()
  .refine((s) => s.replace(/\D/g, '').length === 10, 'El teléfono debe tener 10 dígitos, por ejemplo "638 383 8173"');

const zona = z.string().refine((z) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}, 'Zona horaria no reconocida (usa por ejemplo "America/Hermosillo")');

const horas = z.strictObject({ abre: hora, cierra: hora }).nullable();

const usuario = z.string().regex(/^[A-Za-z0-9._]+$/, 'Solo el nombre de usuario, sin @ ni enlace').nullable();

export const esquemaNegocio = z.strictObject({
  nombre: texto,
  nombreCorto: texto,
  zonaHoraria: zona,
  horario: z.strictObject({
    domingo: horas, lunes: horas, martes: horas, miercoles: horas, jueves: horas, viernes: horas, sabado: horas,
  }),
  telefono,
  direccion: z.strictObject({
    calle: texto,
    colonia: texto,
    codigoPostal: z.string().regex(/^\d{5}$/, 'Código postal de 5 dígitos'),
    ciudad: texto,
    estado: texto,
    pais: z.string().length(2),
  }),
  redes: z.strictObject({ instagram: usuario, facebook: usuario }),
  cocina: z.array(texto).min(1),
  whatsapp: telefono.nullable(),
  pagos: bilingue.nullable(),
  wifi: z.strictObject({ red: texto, clave: z.string().nullable() }).nullable(),
});

export type Menu = z.infer<typeof esquemaMenu>;
export type Negocio = z.infer<typeof esquemaNegocio>;
export type Platillo = Menu['platillos'][number];
export type Promo = Menu['promos'][number];
export type Bilingue = z.infer<typeof bilingue>;
export type ClaveTexto = (typeof CLAVES_TEXTO)[number];
export type Textos = Record<ClaveTexto, string>;
