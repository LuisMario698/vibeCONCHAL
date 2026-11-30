/**
 * El enlace de WhatsApp (wa.me). Aparte de whatsapp.ts para que la carta (app.ts: la burbuja) no cargue el armado
 * del mensaje, que solo usa el paso 2 de «Mi pedido».
 */
import { bienFormado } from './texto.ts';

/** Sin número: wa.me deja que el cliente elija el chat. Con número (10 dígitos): lada 52 de México. */
export function urlWhatsApp(numero: string | null, texto: string): string {
  // (sin medio emoji: encodeURIComponent lanzaría URIError y el botón se quedaría sin enlace)
  const q = `?text=${encodeURIComponent(bienFormado(texto))}`;
  const d = (numero ?? '').replace(/\D/g, '');
  if (!d) return `https://wa.me/${q}`;
  const completo = d.length === 12 && d.startsWith('52') ? d : `52${d}`;
  return `https://wa.me/${completo}${q}`;
}

/** Lo que dice el chat que abre la burbuja con el pedido vacío. */
export const SALUDO_BURBUJA = 'Hola Conchal 👋 Tengo una pregunta:';
export function saludoBurbuja(numero: string | null): string {
  return urlWhatsApp(numero, SALUDO_BURBUJA);
}
