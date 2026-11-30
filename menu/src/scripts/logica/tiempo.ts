/** Día y horario del negocio calculados en su zona (America/Hermosillo), no en la del teléfono. */

export type Idioma = 'es' | 'en';
export const CLAVES_DIA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'] as const;
export type ClaveDia = (typeof CLAVES_DIA)[number];
export interface Horas { abre: string; cierra: string }
export type Horario = Record<ClaveDia, Horas | null>;
export interface Momento { dia: number; minutos: number }
export type Estado =
  | { abierto: true; cierra: string }
  | { abierto: false; abre: string; cuando: 'hoy' | 'manana' | number }
  | { abierto: false; abre: null };

export const NOMBRES_DIA: Record<Idioma, readonly string[]> = {
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const CORTOS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Día de la semana (0 = domingo) y minutos desde medianoche en la zona dada. */
export function horaEnZona(fecha: Date, zona: string): Momento {
  try {
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: zona, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(fecha);
    const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
    const dia = CORTOS.indexOf(valor('weekday'));
    const hora = Number(valor('hour')) % 24;
    const minuto = Number(valor('minute'));
    if (dia >= 0 && Number.isFinite(hora) && Number.isFinite(minuto)) return { dia, minutos: hora * 60 + minuto };
  } catch {
    /* zona no soportada: se usa el reloj local */
  }
  return { dia: fecha.getDay(), minutos: fecha.getHours() * 60 + fecha.getMinutes() };
}

function sinAcentos(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** «jueves», «miércoles», «Thursday»… → 0-6. Cualquier otra cosa → null. */
export function parsearDia(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const v = sinAcentos(valor);
  const es = (CLAVES_DIA as readonly string[]).indexOf(v);
  if (es >= 0) return es;
  const en = NOMBRES_DIA.en.findIndex((d) => d.toLowerCase() === v);
  return en >= 0 ? en : null;
}

export function aMinutos(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

export function horasDe(horario: Horario, dia: number): Horas | null {
  return horario[CLAVES_DIA[((dia % 7) + 7) % 7] ?? 'domingo'];
}

export function cruzaMedianoche(h: Horas): boolean {
  return aMinutos(h.cierra) <= aMinutos(h.abre);
}

/** ¿Está abierto ahora? Si sí, hasta qué hora; si no, cuándo abre. */
export function estadoHorario(horario: Horario, ahora: Momento): Estado {
  const ayer = horasDe(horario, ahora.dia - 1);
  if (ayer && cruzaMedianoche(ayer) && ahora.minutos < aMinutos(ayer.cierra)) {
    return { abierto: true, cierra: ayer.cierra };
  }
  const hoy = horasDe(horario, ahora.dia);
  if (hoy) {
    const abre = aMinutos(hoy.abre);
    const cierra = cruzaMedianoche(hoy) ? aMinutos(hoy.cierra) + 1440 : aMinutos(hoy.cierra);
    if (ahora.minutos >= abre && ahora.minutos < cierra) return { abierto: true, cierra: hoy.cierra };
    if (ahora.minutos < abre) return { abierto: false, abre: hoy.abre, cuando: 'hoy' };
  }
  for (let k = 1; k <= 7; k++) {
    const h = horasDe(horario, ahora.dia + k);
    if (h) return { abierto: false, abre: h.abre, cuando: k === 1 ? 'manana' : (ahora.dia + k) % 7 };
  }
  return { abierto: false, abre: null };
}

/**
 * «22:00» en español; «10 pm» en inglés (más claro para visitantes de EE. UU.), con un espacio que no se corta: el
 * «pm» nunca queda solo en el renglón de abajo.
 */
export function formatoHora(hhmm: string, idioma: Idioma): string {
  const total = aMinutos(hhmm) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (idioma === 'es') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const h12 = h % 12 || 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}\u00a0${h < 12 ? 'am' : 'pm'}`;
}

export interface Grupo { desde: number; hasta: number; horas: Horas | null }

/** Junta días seguidos (de domingo a sábado) que tienen el mismo horario. */
export function gruposHorario(horario: Horario): Grupo[] {
  const grupos: Grupo[] = [];
  CLAVES_DIA.forEach((clave, i) => {
    const horas = horario[clave];
    const ultimo = grupos[grupos.length - 1];
    const igual = ultimo && (ultimo.horas === null ? horas === null
      : horas !== null && ultimo.horas.abre === horas.abre && ultimo.horas.cierra === horas.cierra);
    if (ultimo && igual) ultimo.hasta = i;
    else grupos.push({ desde: i, hasta: i, horas: horas ? { ...horas } : null });
  });
  return grupos;
}

function mayuscula(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Domingo a jueves», «Viernes y sábado», «Martes». */
export function textoGrupoDias(g: { desde: number; hasta: number }, idioma: Idioma): string {
  const n = NOMBRES_DIA[idioma];
  const a = mayuscula(n[g.desde] ?? '');
  if (g.desde === g.hasta) return a;
  const b = n[g.hasta] ?? '';
  const une = g.hasta - g.desde === 1 ? (idioma === 'es' ? ' y ' : ' and ') : (idioma === 'es' ? ' a ' : ' to ');
  return a + une + b;
}

/** Frase para la franja de hoy. null si no hay ningún horario que mostrar. */
export function textoEstado(estado: Estado, idioma: Idioma): string | null {
  if (estado.abierto) {
    const h = formatoHora(estado.cierra, idioma);
    return idioma === 'es' ? `Abierto ahora, hasta las ${h}` : `Open now, until ${h}`;
  }
  if (estado.abre === null) return null;
  const h = formatoHora(estado.abre, idioma);
  const cuando = cuandoAbre(estado, idioma);
  return idioma === 'es' ? `Cerrado ahora. Abre ${cuando} a las ${h}` : `Closed now. Opens ${cuando} at ${h}`;
}

/** Frase corta para la banda de arriba: «Abierto · hasta las 22:00», «Cerrado · abre mañana a las 12:00». */
export function textoEstadoCorto(estado: Estado, idioma: Idioma): string | null {
  if (estado.abierto) {
    const h = formatoHora(estado.cierra, idioma);
    return idioma === 'es' ? `Abierto · hasta las ${h}` : `Open · until ${h}`;
  }
  if (estado.abre === null) return null;
  const h = formatoHora(estado.abre, idioma);
  const cuando = cuandoAbre(estado, idioma);
  return idioma === 'es' ? `Cerrado · abre ${cuando} a las ${h}` : `Closed · opens ${cuando} at ${h}`;
}

/** Cuándo abre, para una frase: «hoy», «mañana», «el martes» · «today», «tomorrow», «Tuesday». */
export function cuandoAbre(estado: { cuando: 'hoy' | 'manana' | number }, idioma: Idioma): string {
  if (idioma === 'es') return estado.cuando === 'hoy' ? 'hoy' : estado.cuando === 'manana' ? 'mañana' : `el ${NOMBRES_DIA.es[estado.cuando] ?? ''}`;
  return estado.cuando === 'hoy' ? 'today' : estado.cuando === 'manana' ? 'tomorrow' : NOMBRES_DIA.en[estado.cuando] ?? '';
}
