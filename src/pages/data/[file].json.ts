import type { APIRoute } from 'astro';
import {
  directoryDataFile,
  directoryJson,
} from '../../lib/directory-data.server';

export const prerender = true;
export function getStaticPaths() {
  return [{ params: { file: directoryDataFile } }];
}
export const GET: APIRoute = () =>
  new Response(directoryJson, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
