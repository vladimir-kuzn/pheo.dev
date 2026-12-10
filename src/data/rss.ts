import { getNotes, original } from './notes';
import { translate, type Locale } from '../i18n';
import { feedUrl, legacyNoteUrl, notesUrl, noteUrl } from '../i18n/routes';

import { xml } from '../utils/xml';
import { absoluteUrl } from '../utils/url';

export async function buildFeed(site: URL | undefined, locale?: Locale) {
  const absolute = (path: string) => absoluteUrl(site, path);
  const items = (await getNotes()).flatMap((note) => {
    const entry = locale ? note.versions[locale] : original(note);
    if (!entry) return [];
    const language = locale ?? note.originalLocale;
    const url = absolute(noteUrl(language, note.slug));
    const guid = locale ? url : absolute(legacyNoteUrl(note.slug));
    return [
      '<item><title>' +
        xml(entry.data.title) +
        '</title><link>' +
        xml(url) +
        '</link><guid isPermaLink="true">' +
        xml(guid) +
        '</guid><description>' +
        xml(entry.data.description) +
        '</description><pubDate>' +
        note.publishedAt.toUTCString() +
        '</pubDate>' +
        entry.data.tags.map((tag) => '<category>' + xml(tag) + '</category>').join('') +
        '</item>',
    ];
  });
  const title = locale ? 'pheo.dev — ' + translate(locale).notes : 'pheo.dev — Notes';
  const description = locale
    ? translate(locale).archiveDescription
    : 'Technical notes from pheo.dev';
  const archive = absolute(notesUrl(locale ?? 'en'));
  const self = absolute(locale ? feedUrl(locale) : '/rss.xml');
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>' +
      xml(title) +
      '</title><link>' +
      xml(archive) +
      '</link><description>' +
      xml(description) +
      '</description>' +
      (locale ? '<language>' + locale + '</language>' : '') +
      '<atom:link href="' +
      xml(self) +
      '" rel="self" type="application/rss+xml"/>' +
      items.join('') +
      '</channel></rss>',
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
}
