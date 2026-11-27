/** /manifest.webmanifest, generado en el build desde src/data/manifiesto.ts. */
import type { APIRoute } from 'astro';
import { manifiesto } from '../data/manifiesto.ts';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(manifiesto(), null, 2), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
