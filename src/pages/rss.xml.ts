import type { APIRoute } from 'astro';
import { getNotes, original } from '../data/notes';
import { noteUrl } from '../i18n/routes';
const entities: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => entities[c] ?? c);
export const GET: APIRoute = async () => {
  const site = 'https://pheo.dev/';
  const items = (await getNotes()).map((note) => {
    const entry = original(note);
    const locale = entry === note.versions.en ? 'en' : 'ru';
    const url = new URL(noteUrl(locale, note.slug), site).href;
    const guid = new URL(noteUrl(note.versions.en ? 'en' : locale, note.slug), site).href;
    return (
      '<item><title>' +
      xml(entry.data.title) +
      '</title><link>' +
      url +
      '</link><guid isPermaLink="true">' +
      guid +
      '</guid><description>' +
      xml(entry.data.description) +
      '</description><pubDate>' +
      note.publishedAt.toUTCString() +
      '</pubDate>' +
      entry.data.tags.map((tag) => '<category>' + xml(tag) + '</category>').join('') +
      '</item>'
    );
  });
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>pheo.dev — Notes</title><link>' +
      site +
      'notes/</link><description>Technical notes from pheo.dev</description><atom:link href="' +
      site +
      'rss.xml" rel="self" type="application/rss+xml"/>' +
      items.join('') +
      '</channel></rss>',
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
};
