/** Número de mesa que viene en el QR (?mesa=N). Se recuerda 3 horas en sessionStorage. */

export const TTL_MESA = 3 * 60 * 60 * 1000;
export const CLAVE_MESA = 'conchal-mesa-v1';

export interface Resultado {
  mesa: string | null;
  /** JSON para guardar en sessionStorage, si hay que guardarlo */
  guardar: string | null;
  /** hay que borrar lo guardado (vencido o corrupto) */
  borrar: boolean;
}

function limpiar(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const d = valor.replace(/\D/g, '').replace(/^0+/, '').slice(0, 3);
  return d ? d : null;
}

export function resolverMesa(param: string | null, guardado: string | null, ahora: number): Resultado {
  const nueva = limpiar(param);
  if (nueva) return { mesa: nueva, guardar: JSON.stringify({ mesa: nueva, vence: ahora + TTL_MESA }), borrar: false };
  if (!guardado) return { mesa: null, guardar: null, borrar: false };
  try {
    const o: unknown = JSON.parse(guardado);
    if (typeof o === 'object' && o !== null) {
      const { mesa, vence } = o as { mesa?: unknown; vence?: unknown };
      const m = limpiar(mesa);
      if (m && m === mesa && typeof vence === 'number' && vence > ahora) return { mesa: m, guardar: null, borrar: false };
    }
  } catch {
    /* corrupto */
  }
  return { mesa: null, guardar: null, borrar: true };
}
