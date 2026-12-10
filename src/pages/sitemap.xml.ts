import type { APIRoute } from 'astro';
import { getNotes } from '../data/notes';
import { locales } from '../i18n';
import { homeUrl, notesUrl, noteUrl } from '../i18n/routes';
import { absoluteUrl } from '../utils/url';
import { xml } from '../utils/xml';
export const GET: APIRoute = async ({ site }) => {
  const notes = await getNotes();
  const urls = locales.flatMap((locale) => [
    homeUrl(locale),
    notesUrl(locale),
    ...notes.filter((note) => note.versions[locale]).map((note) => noteUrl(locale, note.slug)),
  ]);
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((path) => '<url><loc>' + xml(absoluteUrl(site, path)) + '</loc></url>').join('') +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
