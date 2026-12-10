import { getNotes, original } from './notes';
import { translate, type Locale } from '../i18n';
import { feedUrl, legacyNoteUrl, notesUrl, noteUrl } from '../i18n/routes';

const entities: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => entities[c] ?? c);

export async function buildFeed(site: URL | undefined, locale?: Locale) {
  if (!site) throw new Error('Missing configured site origin');
  const absolute = (path: string) => new URL(path, site).href;
  const items = (await getNotes()).flatMap((note) => {
    const entry = locale ? note.versions[locale] : original(note);
    if (!entry) return [];
    const language = locale ?? (entry === note.versions.en ? 'en' : 'ru');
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
