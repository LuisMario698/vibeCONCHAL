// subset-font no trae tipos: solo lo que usa scripts/fuentes.ts.
declare module 'subset-font' {
  interface OpcionesRecorte {
    targetFormat?: 'woff2' | 'woff' | 'truetype' | 'sfnt';
    noHinting?: boolean;
    keepFeatures?: string[];
    variationAxes?: Record<string, number | { min: number; max: number; default?: number }>;
  }
  export default function subsetFont(fuente: Buffer, texto: string, opciones?: OpcionesRecorte): Promise<Buffer>;
}
