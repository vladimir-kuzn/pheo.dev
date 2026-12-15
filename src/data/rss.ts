import { getNotes } from './notes';
import { translate, type Locale } from '../i18n';
import { feedUrl, notesUrl, noteUrl } from '../i18n/routes';

import { xml } from '../utils/xml';
import { absoluteUrl } from '../utils/url';

export async function buildFeed(site: URL | undefined, locale: Locale) {
  const absolute = (path: string) => absoluteUrl(site, path);
  const items = (await getNotes()).flatMap((note) => {
    const entry = note.versions[locale];
    if (!entry) return [];
    const url = absolute(noteUrl(locale, note.slug));
    return [
      '<item><title>' +
        xml(entry.data.title) +
        '</title><link>' +
        xml(url) +
        '</link><guid isPermaLink="true">' +
        xml(url) +
        '</guid><description>' +
        xml(entry.data.description) +
        '</description><pubDate>' +
        note.publishedAt.toUTCString() +
        '</pubDate>' +
        entry.data.tags.map((tag) => '<category>' + xml(tag) + '</category>').join('') +
        '</item>',
    ];
  });
  const t = translate(locale);
  const title = 'pheo.dev — ' + t.notes;
  const archive = absolute(notesUrl(locale));
  const self = absolute(feedUrl(locale));
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>' +
      xml(title) +
      '</title><link>' +
      xml(archive) +
      '</link><description>' +
      xml(t.archiveDescription) +
      '</description><language>' +
      locale +
      '</language><atom:link href="' +
      xml(self) +
      '" rel="self" type="application/rss+xml"/>' +
      items.join('') +
      '</channel></rss>',
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
}
