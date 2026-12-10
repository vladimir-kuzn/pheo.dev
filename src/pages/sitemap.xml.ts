import type { APIRoute } from 'astro';
import { getNotes } from '../data/notes';
export const GET: APIRoute = async () => {
  const site = 'https://pheo.dev/';
  const urls = ['', 'notes/', ...(await getNotes()).map((note) => 'notes/' + note.slug + '/')];
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((path) => '<url><loc>' + site + path + '</loc></url>').join('') +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
