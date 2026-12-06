/**
 * Reglas de los datos del menú. Se revisan en cada build: si algo no cuadra,
 * el build se detiene y dice qué campo de qué archivo hay que arreglar.
 */
import { z } from 'astro/zod';
import { CLAVES_DIA } from '../scripts/logica/tiempo.ts';

export const CLAVES_TEXTO = [
  'metaTitle', 'metaDesc', 'skip', 'h1', 'langLabel', 'todayHours', 'todayClosed', 'crave', 'navLabel',
  'searchOpen', 'searchLabel', 'searchPh', 'searchClose', 'results', 'noResT', 'noResD', 'seeAll',
  'item1', 'itemN', 'dish1', 'dishN', 'drink1', 'drinkN', 'add', 'decPre', 'incPre',
  'promoToday', 'promoNext', 'promoNextS', 'see', 'bar', 'view', 'barAria', 'ribbon',
  'order', 'close', 'each', 'total', 'fineDemo', 'fine', 'noTotal', 'show', 'waBtn', 'keep',
  'clearBtn', 'clearQ', 'clearYes', 'clearNo', 'cleared', 'empty1', 'empty2', 'seeMenu', 'mesa', 'mesaNote',
  'addNote', 'editNote', 'noteLabel', 'notePh', 'save',
  'waiterK', 'waiterTitle', 'waiterNote', 'waiterCount', 'waiterDemo', 'waiterPromo', 'back',
  'waiterMesa', 'waiterFolio', 'waiterSinMesa', 'waiterNota', 'waiterAnotados', 'waiterTodo', 'waiterLive', 'waiterLiveTodo',
  'waiterPista', 'waiterPista2', 'waiterEnviadoT', 'waiterEnviado', 'waiterCambioT', 'waiterCambio', 'waiterPromoFin',
  'waiterFlip', 'waiterUnflip', 'waiterFlipAria', 'waiterOtraP', 'waiterOtra',
  'fichaAdd', 'fichaHave', 'fichaQty', 'fichaGuardar', 'opcEjemplo', 'opcElige', 'opcObligatorio', 'opcOpcional', 'opcHasta',
  'opcFalta', 'opcCambiar', 'opcFaltaLn', 'opcActualizado', 'inSpanish', 'added', 'addedTotal', 'removed', 'removedAll',
  'visitTitle', 'hoursT', 'closedDay', 'hoursRange', 'payT', 'whereT', 'phoneT', 'wifiT', 'wifiNet', 'wifiPass',
  'socialT', 'copyAddr', 'copyPhone', 'copied', 'copyFail', 'legal', 'directions',
  'paso1de2', 'paso2de2', 'tuPedido', 'comoLoQuieres', 'pedAtras', 'continuar', 'seguirViendo', 'ejemplo',
  'tipoLegend', 'tipoAqui', 'tipoAquiSub', 'tipoLlevar', 'tipoLlevarSub', 'tipoDom', 'tipoDomSub', 'tipoAyuda',
  'mesaLbl', 'mesaQr', 'mesaSinQr', 'nombreLbl', 'opcional', 'nombreAquiAyuda', 'aquiInfo', 'oMesero',
  'nombreLlevarAyuda', 'cuandoLbl', 'pronto', 'listoEn', 'aHora', 'rangoHoy', 'horaLbl', 'recoges', 'promoSoloLocal',
  'calleLbl', 'callePh', 'coloniaLbl', 'refsLbl', 'refsPh', 'ubicBtn', 'ubicBuscando', 'ubicOk', 'ubicOkSub',
  'quitar', 'ubicFallo', 'pagoLbl', 'pagoEfe', 'pagoEfeSub', 'pagoTar', 'pagoTarSub', 'pagoTra', 'pagoTraSub',
  'cambioLbl', 'cambioAyuda', 'envioConfirma', 'envioConfirmaSub', 'envioCosto', 'envioMinimo', 'envioResto',
  'faltaMinimo', 'masEnvio', 'guardadoNota', 'olvidar', 'olvidado', 'demoWaNum', 'demoWaElige', 'waBtnCorto',
  'waBtnMini', 'ctxElige', 'ctxAquiMesa', 'ctxLlevarPronto', 'ctxLlevarHora', 'ctxCuandoAbran', 'ctxDom', 'errTipo',
  'errNombre', 'errCalle', 'errColonia', 'errHora', 'errPago', 'errMesa', 'errCambio', 'errCambioPoco', 'falta1',
  'faltaN', 'lTipo', 'lNombre', 'lMesa', 'lCalle', 'lColonia', 'lHora', 'lPago', 'lCambio', 'y', 'cerradoTit',
  'cerradoSub', 'cuandoAbran', 'cuandoAbranSub', 'listoTit', 'listoSub', 'folio', 'noAbrio', 'reintentar', 'copiar',
  'copiado', 'copiadoLive', 'copiarFallo', 'copiarAyuda', 'asiVa', 'cambiarAlgo', 'burbujaVacia', 'burbujaPedido', 'notaCorta',
  'revisa1', 'revisaN', 'cierraTit', 'cierraSub', 'verPedido', 'reintentarCorto', 'copiarCorto', 'sinPaso2',
  'updated', 'fotoEjemplo', 'creditsT', 'creditsD', 'creditsPhoto', 'creditsBy', 'copiaT', 'copiaD', 'copiaBtn', 'installT', 'installD', 'installBtn', 'installIos', 'installed',
] as const;

const texto = z.string().trim().min(1, 'No puede quedar vacío');
const bilingue = z.strictObject({ es: texto, en: texto });
const id = z.string().regex(/^[a-z0-9-]+$/, 'Usa solo minúsculas, números y guiones (sin acentos ni espacios)');
const hora = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, 'Hora en formato de 24 horas, por ejemplo "12:00" o "22:30"');
const dia = z.enum(CLAVES_DIA, { error: `Día no válido. Usa: ${CLAVES_DIA.join(', ')} (sin acentos)` });
const precio = z
  .number({ error: 'El precio va como número sin signo de pesos (por ejemplo 145), o null si aún no se sabe' })
  .positive('El precio debe ser mayor que cero');
/** Nombre de un archivo de src/fotos/ (sin carpeta). */
const foto = z.string().regex(/^[a-z0-9-]+\.(jpe?g|png|webp)$/, 'Va el nombre del archivo de src/fotos/, por ejemplo "taco-camaron.jpg" (minúsculas, sin espacios)');

const textos = z.record(z.enum(CLAVES_TEXTO), z.string());

const etiqueta = z.strictObject({
  texto: bilingue,
  /** true: se pinta en rojo (crudo, picante) */
  alerta: z.boolean(),
  /** false: solo sale en la ficha del platillo, no en la lista (por ejemplo «Con alcohol») */
  enLista: z.boolean(),
  aviso: z.strictObject({ titulo: bilingue, texto: bilingue }),
  /** texto que se agrega al renglón del pedido */
  comanda: bilingue.optional(),
});

/** Una opción de un modificador: «Grande» (+$50), «Sin cebolla». */
const opcionMod = z.strictObject({
  id,
  nombre: bilingue,
  /** lo que suma al precio del platillo (o resta, con signo menos: «Media orden» −110); sin "precio", no cambia */
  precio: z
    .number({ error: 'El precio de la opción va como número: lo que suma (20) o resta (-40) al platillo' })
    .refine((n) => n !== 0, 'Si la opción no cambia el precio, quita "precio"')
    .optional(),
});
/**
 * Un grupo de modificadores (README → «Modificadores»):
 * - "uno": se elige una sola (tamaño, tortilla, salsa). Con "def", va esa si el cliente no cambia nada; sin "def",
 *   el cliente tiene que elegir antes de agregarlo.
 * - "varios": extras opcionales; "max" dice cuántos a la vez (si no, todos).
 * - "quitar": ingredientes que se pueden quitar, sin precio («Sin cebolla»).
 */
const grupoMod = z.strictObject({
  tipo: z.enum(['uno', 'varios', 'quitar'], { error: 'El tipo de grupo es "uno", "varios" o "quitar"' }),
  /** el título del grupo en la ficha: «Tamaño», «Extras», «Quitar» */
  nombre: bilingue,
  def: id.optional(),
  max: z.number().int().min(1).optional(),
  opciones: z.array(opcionMod).min(1, 'El grupo necesita al menos una opción').max(8, 'Máximo 8 opciones por grupo: que se lea rápido'),
});

const platillo = z.strictObject({
  id,
  seccion: id,
  foto: foto.nullable(),
  /** foto grande, de orilla a orilla (el platillo estrella de la sección) */
  destacado: z.boolean().optional(),
  etiquetas: z.array(id),
  precio: precio.nullable(),
  nombre: bilingue,
  descripcion: bilingue,
  /** los grupos de "modificadores" que lleva, en el orden en que salen en la ficha (máximo 3) */
  modificadores: z.array(id).max(3, 'Máximo 3 grupos de modificadores por platillo').optional(),
});

const promo = z.strictObject({
  dia,
  platillo: id,
  /** «Margaritas 2×1» */
  titulo: bilingue,
  /** «¿Ya tienes con quién brindar?» */
  frase: bilingue,
  /** etiqueta junto al platillo: «2×1 hoy» */
  etiqueta: bilingue,
  /** aviso en el pedido cuando el platillo está en él */
  pedido: bilingue,
  /** aviso en la ficha del platillo */
  aviso: z.strictObject({ titulo: bilingue, texto: bilingue }),
  /** para el mesero, en español: «margaritas 2×1, en consumo en el local.» */
  mesero: texto,
});

export const esquemaMenu = z
  .strictObject({
    portada: z.strictObject({ platillo: id, etiqueta: bilingue }),
    secciones: z
      .array(
        z.strictObject({
          id,
          nombre: bilingue,
          /** mini foto del botón de la categoría */
          foto: foto.nullable(),
          /** cómo se cuentan: «7 platillos» o «5 bebidas» */
          unidad: z.enum(['platillo', 'bebida'], { error: 'La unidad es "platillo" o "bebida"' }),
          /** título del bloque de los que no tienen foto: «Más del mar» */
          mas: bilingue,
          nota: bilingue.nullable(),
          /** palabras extra para el buscador que encuentran todos los platillos de la sección ("bebidas", "drinks") */
          claves: bilingue.optional(),
        }),
      )
      .min(1),
    platillos: z.array(platillo).min(1),
    /** texto alternativo (para quien no ve la foto), encuadre y, si es una foto de ejemplo, de dónde salió */
    fotos: z.record(foto, z.strictObject({
      alt: bilingue,
      /** qué parte de la foto queda a la vista cuando se recorta, como en CSS: "60% 55%" */
      enfoque: z.string().regex(/^\d{1,3}% \d{1,3}%$/, 'El enfoque va como "50% 50%" (horizontal y vertical)').optional(),
      /**
       * true: no es foto del restaurante sino una de ejemplo (de internet, con licencia libre) mientras llega la real.
       * La ficha dice «Foto ilustrativa» y el pie lista autor, licencia y enlace. Al cambiarla por la real, se borran
       * ejemplo, autor, licencia, licenciaUrl y fuente.
       */
      ejemplo: z.literal(true, { error: '"ejemplo" va como true (o se quita si la foto es del restaurante)' }).optional(),
      /** quién tomó la foto, como lo pide su página («T.Tseng») */
      autor: texto.optional(),
      /** la licencia, abreviada: «CC BY 2.0», «CC BY-SA 4.0», «CC0», «Licencia Unsplash» */
      licencia: texto.optional(),
      /** enlace al texto de la licencia */
      licenciaUrl: z.url({ error: 'Va la dirección completa, con https://' }).optional(),
      /** la página de la foto (Wikimedia Commons, Unsplash…) */
      fuente: z.url({ error: 'Va la dirección completa de la página de la foto, con https://' }).optional(),
      /** el título de la obra, si su autor le puso uno (las CC BY 2.0 y 3.0 piden mencionarlo): «Contramar» */
      titulo: texto.optional(),
      /** la página original de la obra que pide el autor (por ejemplo la de Flickr); si no hay, el título enlaza a «fuente» */
      tituloUrl: z.url({ error: 'Va la dirección completa, con https://' }).optional(),
    })),
    /** foto del bloque «Te esperamos en Conchal» */
    fotoVisita: foto.nullable(),
    etiquetas: z.record(id, etiqueta),
    /**
     * Opciones para pedir cada platillo a su gusto. "ejemplo": true mientras no sean las del restaurante (la ficha
     * dice «Opciones de ejemplo»).
     */
    modificadores: z.strictObject({
      ejemplo: z.boolean({ error: '"ejemplo" va como true o false' }),
      grupos: z.record(id, grupoMod),
    }),
    promos: z.array(promo),
    textos: z.strictObject({ es: textos, en: textos }),
  })
  .superRefine((m, ctx) => {
    const problema = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const secciones = new Set(m.secciones.map((s) => s.id));
    const ids = new Set<string>();
    const conFoto = (f: string | null, path: (string | number)[]) => {
      if (f && !m.fotos[f]) problema(path, `La foto "${f}" no está en "fotos" (agrega su texto alternativo)`);
    };
    if (secciones.size !== m.secciones.length) problema(['secciones'], 'Hay dos secciones con el mismo id');
    m.platillos.forEach((p, i) => {
      if (ids.has(p.id)) problema(['platillos', i, 'id'], `El id "${p.id}" está repetido`);
      ids.add(p.id);
      if (!secciones.has(p.seccion)) problema(['platillos', i, 'seccion'], `La sección "${p.seccion}" no existe`);
      if (p.destacado && !p.foto) problema(['platillos', i, 'destacado'], 'Un platillo destacado necesita foto');
      conFoto(p.foto, ['platillos', i, 'foto']);
      p.etiquetas.forEach((e, j) => {
        if (!m.etiquetas[e]) problema(['platillos', i, 'etiquetas', j], `La etiqueta "${e}" no está definida en "etiquetas"`);
      });
      (p.modificadores ?? []).forEach((g, j) => {
        if (!m.modificadores.grupos[g]) problema(['platillos', i, 'modificadores', j], `El grupo "${g}" no está en "modificadores"`);
        if (p.modificadores?.indexOf(g) !== j) problema(['platillos', i, 'modificadores', j], `El grupo "${g}" está repetido`);
      });
    });
    m.secciones.forEach((s, i) => {
      if (!m.platillos.some((p) => p.seccion === s.id)) problema(['secciones', i], `La sección "${s.id}" no tiene platillos`);
      conFoto(s.foto, ['secciones', i, 'foto']);
    });
    conFoto(m.fotoVisita, ['fotoVisita']);
    for (const [g, grupo] of Object.entries(m.modificadores.grupos)) {
      const donde = ['modificadores', 'grupos', g];
      const opciones = new Set(grupo.opciones.map((o) => o.id));
      if (opciones.size !== grupo.opciones.length) problema([...donde, 'opciones'], `Hay dos opciones con el mismo id en "${g}"`);
      if (grupo.def !== undefined && grupo.tipo !== 'uno') problema([...donde, 'def'], '"def" solo va en los grupos "uno"');
      if (grupo.def !== undefined && !opciones.has(grupo.def)) problema([...donde, 'def'], `La opción "${grupo.def}" no está en el grupo`);
      if (grupo.max !== undefined && grupo.tipo !== 'varios') problema([...donde, 'max'], '"max" solo va en los grupos "varios"');
      if (grupo.max !== undefined && grupo.max > grupo.opciones.length) problema([...donde, 'max'], '"max" no puede ser mayor que las opciones');
      if (grupo.tipo === 'uno' && grupo.opciones.length < 2) problema([...donde, 'opciones'], 'Un grupo "uno" necesita al menos dos opciones');
      grupo.opciones.forEach((o, k) => {
        if (grupo.tipo === 'quitar' && o.precio !== undefined) problema([...donde, 'opciones', k, 'precio'], 'Quitar un ingrediente no lleva precio');
      });
    }
    // una foto de ejemplo debe decir de quién es y con qué licencia (las CC BY y BY-SA lo exigen)
    for (const [archivo, f] of Object.entries(m.fotos)) {
      if (!f.ejemplo) continue;
      for (const campo of ['autor', 'licencia', 'fuente'] as const) {
        if (!f[campo]) problema(['fotos', archivo, campo], `La foto de ejemplo "${archivo}" necesita "${campo}"`);
      }
    }
    if (!ids.has(m.portada.platillo)) problema(['portada', 'platillo'], `El platillo "${m.portada.platillo}" no existe`);
    const dias = new Set<string>();
    m.promos.forEach((p, i) => {
      if (!ids.has(p.platillo)) problema(['promos', i, 'platillo'], `El platillo "${p.platillo}" no existe`);
      if (dias.has(p.dia)) problema(['promos', i, 'dia'], `Ya hay otra promo el ${p.dia}`);
      dias.add(p.dia);
    });
  });

/** Precios de ejemplo para enseñar la carta mientras el dueño confirma los reales (src/data/demo.json). */
export const esquemaDemo = z.strictObject({
  /** true: se muestran los precios de ejemplo con la cinta «Demo · precios de ejemplo» */
  activo: z.boolean({ error: '"activo" va como true o false' }),
  precios: z.record(id, precio),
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

/** Cómo se puede pedir por WhatsApp (README → «Pedidos por WhatsApp»). */
const TIPO = z.enum(['aqui', 'llevar', 'domicilio'], { error: 'Tipo de pedido no válido. Usa: "aqui", "llevar", "domicilio"' });
const PAGO = z.enum(['efectivo', 'tarjeta', 'transferencia'], { error: 'Forma de pago no válida. Usa: "efectivo", "tarjeta", "transferencia"' });
const pesos = z.number({ error: 'Va en pesos, como número entero sin signo (por ejemplo 40), o null si se confirma por WhatsApp' }).int().nonnegative();
export const esquemaPedidos = z.strictObject({
  /** los tipos de pedido que se ofrecen; uno que no esté aquí no aparece */
  tipos: z.array(TIPO).min(1, 'Debe haber al menos un tipo de pedido').refine((a) => new Set(a).size === a.length, 'Hay tipos repetidos'),
  llevar: z.strictObject({
    /** minutos que tarda la cocina: [desde, hasta] («Listo en ~20–30 min») */
    tiempo: z.tuple([z.number().int().min(5).max(180), z.number().int().min(5).max(240)])
      .refine(([a, b]) => a <= b, 'El primer número de "tiempo" no puede ser mayor que el segundo'),
  }),
  domicilio: z.strictObject({
    /** costo fijo del envío; null = se confirma por WhatsApp */
    costo: pesos.nullable(),
    /** pedido mínimo para llevar a domicilio; null = no hay o se confirma */
    minimo: pesos.nullable(),
    /** a dónde llegan, en pocas palabras («Puerto Peñasco»); null = se confirma */
    zona: z.string().trim().min(2).max(60).nullable(),
  }),
  pagos: z.array(PAGO).min(1, 'Debe haber al menos una forma de pago').refine((a) => new Set(a).size === a.length, 'Hay formas de pago repetidas'),
});
/** Si negocio.json no trae "pedidos": los tres tipos y las tres formas de pago, y el envío se confirma por WhatsApp. */
export const PEDIDOS_DEFAULT: z.infer<typeof esquemaPedidos> = {
  tipos: ['aqui', 'llevar', 'domicilio'],
  llevar: { tiempo: [20, 30] },
  domicilio: { costo: null, minimo: null, zona: null },
  pagos: ['efectivo', 'tarjeta', 'transferencia'],
};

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
  pedidos: esquemaPedidos.default(() => structuredClone(PEDIDOS_DEFAULT)),
});

export type Menu = z.infer<typeof esquemaMenu>;
export type Demo = z.infer<typeof esquemaDemo>;
export type Negocio = z.infer<typeof esquemaNegocio>;
export type Pedidos = z.infer<typeof esquemaPedidos>;
export type Platillo = Menu['platillos'][number];
export type Seccion = Menu['secciones'][number];
export type Promo = Menu['promos'][number];
export type Bilingue = z.infer<typeof bilingue>;
export type ClaveTexto = (typeof CLAVES_TEXTO)[number];
export type Textos = Record<ClaveTexto, string>;
