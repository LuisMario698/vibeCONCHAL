/** Mensaje y enlace para pedir para recoger por WhatsApp. */

export interface TextosWhatsApp {
  hola: string;
  encargo: string;
  totalPendiente: string;
  /** con {total} */
  total: string;
  pregunta: string;
}

export interface DatosMensaje {
  lineas: readonly { cantidad: number; nombre: string; nota: string }[];
  encargo: boolean;
  /** total ya con formato, o null si falta algún precio */
  total: string | null;
  textos: TextosWhatsApp;
}

export function mensajeWhatsApp({ lineas, encargo, total, textos }: DatosMensaje): string {
  const r = [textos.hola];
  for (const l of lineas) r.push(`- ${l.cantidad} × ${l.nombre}${l.nota ? ` (${l.nota})` : ''}`);
  r.push('');
  if (encargo) r.push(textos.encargo);
  r.push(total === null ? textos.totalPendiente : textos.total.split('{total}').join(total));
  r.push(textos.pregunta);
  return r.join('\n');
}

/** Sin número: wa.me deja que el cliente elija el chat. Con número (10 dígitos): lada 52 de México. */
export function urlWhatsApp(numero: string | null, texto: string): string {
  const q = `?text=${encodeURIComponent(texto)}`;
  const d = (numero ?? '').replace(/\D/g, '');
  if (!d) return `https://wa.me/${q}`;
  const completo = d.length === 12 && d.startsWith('52') ? d : `52${d}`;
  return `https://wa.me/${completo}${q}`;
}
