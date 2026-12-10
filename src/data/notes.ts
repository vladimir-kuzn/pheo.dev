import { getCollection, type CollectionEntry } from 'astro:content';
import type { Locale } from '../i18n';

export type NoteEntry = CollectionEntry<'notes'>;
export interface Note {
  slug: string;
  versions: Partial<Record<Locale, NoteEntry>>;
  publishedAt: Date;
}

export async function getNotes(): Promise<Note[]> {
  const entries = await getCollection('notes', (entry) => !entry.data.draft);
  const groups = new Map<string, Note>();
  for (const entry of entries) {
    const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)\/(ru|en)$/.exec(entry.id);
    const slug = match?.[1];
    const locale = match?.[2];
    if (!slug || (locale !== 'en' && locale !== 'ru')) {
      throw new Error('Invalid note path: ' + entry.id);
    }
    const note = groups.get(slug) ?? { slug, versions: {}, publishedAt: entry.data.publishedAt };
    if (note.versions[locale]) throw new Error('Duplicate note language: ' + entry.id);
    if (note.publishedAt.getTime() !== entry.data.publishedAt.getTime()) {
      throw new Error('Translations must share publishedAt: ' + slug);
    }
    note.versions[locale] = entry;
    groups.set(slug, note);
  }
  return [...groups.values()].sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.slug.localeCompare(b.slug),
  );
}

export function version(note: Note, locale: Locale): { entry: NoteEntry; locale: Locale } {
  const entry = note.versions[locale];
  if (entry) return { entry, locale };
  const other = locale === 'en' ? 'ru' : 'en';
  const fallback = note.versions[other];
  if (!fallback) throw new Error('No published version for note: ' + note.slug);
  return { entry: fallback, locale: other };
}

export function original(note: Note) {
  return (
    Object.values(note.versions).find((entry) => entry && !entry.data.translated) ??
    version(note, 'en').entry
  );
}

export function formatDate(value: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(value);
}

export function readingMinutes(entry: NoteEntry) {
  const text = (entry.body ?? '').replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, ' ');
  return Math.max(1, Math.ceil((text.match(/[\p{L}\p{N}]+/gu) ?? []).length / 200));
}
