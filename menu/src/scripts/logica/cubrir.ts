/**
 * `sizes` dice el ANCHO del recuadro de una foto, pero con object-fit: cover una foto más ancha que su recuadro se
 * escala por el ALTO: el navegador escogería por el ancho una versión chica y la estiraría (se vería borrosa).
 * Esto multiplica cada medida de `sizes` por cuánto se agranda la foto al cubrir un recuadro de `proporcion`
 * (ancho / alto). Si la foto es igual o más angosta que el recuadro, `sizes` queda igual.
 */
export function sizesCubrir(sizes: string, w: number, h: number, proporcion: number): string {
  const k = Math.max(1, w / h / proporcion);
  if (k < 1.02) return sizes;
  const f = k.toFixed(2);
  return sizes.split(',').map((parte) => {
    const m = /^(\([^)]*\)\s+)?(.+)$/.exec(parte.trim());
    return m ? `${m[1] ?? ''}calc(${m[2]} * ${f})` : parte;
  }).join(', ');
}
