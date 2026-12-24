import type { APIRoute } from 'astro';
import { directoryJson } from '../../lib/directory-data.server';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(directoryJson, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'X-Robots-Tag': 'noindex',
    },
  });
