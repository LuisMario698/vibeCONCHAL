/**
 * Palitos a mano, como en la libreta del mesero: un trazo por platillo hasta cuatro,
 * el quinto cruza los cuatro y de seis en adelante se escribe «×N».
 */
const TRAZOS = [
  'M5 4 q1.5 11 -.5 24',
  'M14 3.5 q-1 12 .5 24.5',
  'M23 4.5 q1.2 11 -.3 23.5',
  'M32 3.5 q-.8 12 .6 24',
  'M-1 21 Q16 15 38 8',
] as const;

/** Devuelve el SVG (o el «×N») para una cantidad. `animar` dibuja solo el último trazo. */
export function palitosSvg(cantidad: number, animar: boolean): string {
  if (!cantidad || cantidad < 1) return '';
  if (cantidad > TRAZOS.length) return `<span class="times" aria-hidden="true">×${cantidad}</span>`;
  let trazos = '';
  for (let i = 0; i < cantidad; i++) {
    const clase = animar && i === cantidad - 1 ? ' class="draw"' : '';
    trazos += `<path pathLength="1" d="${TRAZOS[i] ?? ''}"${clase}/>`;
  }
  return `<svg class="tally" viewBox="-3 0 44 32" aria-hidden="true">${trazos}</svg>`;
}
