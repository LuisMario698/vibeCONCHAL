/**
 * Lo que se hace con el texto que escribe el cliente (notas, nombre, dirección), contando caracteres completos: un
 * emoji son dos unidades de JavaScript y partirlo a la mitad deja un «sustituto suelto» que rompe el enlace de
 * WhatsApp (encodeURIComponent lanza URIError). Sin dependencias: lo usan la carta y el paso 2 del pedido.
 */

/** Medio emoji (un sustituto UTF-16 sin su pareja). `c` es un carácter de Array.from(texto). */
const suelto = (c: string) => c.length === 1 && c >= '\uD800' && c <= '\uDFFF';

/** El texto sin sustitutos sueltos (lo demás, igual). */
export function bienFormado(s: string): string {
  return Array.from(s).filter((c) => !suelto(c)).join('');
}

/** Los primeros `max` caracteres completos (nunca medio emoji), sin sustitutos sueltos. */
export function cortar(s: string, max: number): string {
  return Array.from(s).filter((c) => !suelto(c)).slice(0, Math.max(0, max)).join('');
}

/**
 * Un dato del cliente listo para el mensaje: sin caracteres de control, cada salto de línea como « · », sin los
 * signos de formato de WhatsApp (* _ ~ `), con los espacios juntos y recortado a `max` con «…».
 */
export function limpiarCampo(s: string, max: number): string {
  const r = bienFormado(s)
    .split(/\r\n|\r|\n|\u2028|\u2029/)
    .map((l) => l.replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ').replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' · ');
  const letras = [...r];
  return letras.length > max ? `${letras.slice(0, Math.max(1, max - 1)).join('').trimEnd()}…` : r;
}
