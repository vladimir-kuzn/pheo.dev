import { isLocale, locales, type Locale } from '../config/site.ts';

export interface NoteEntryData {
  title: string;
  description: string;
  publishedAt: Date;
  updatedAt: Date | null;
  tags: readonly string[];
  draft: boolean;
  translated: boolean;
}

export interface NoteEntryLike {
  id: string;
  data: NoteEntryData;
  body?: string | undefined;
}

export interface GroupedNote<T extends NoteEntryLike> {
  readonly slug: string;
  readonly versions: Readonly<Partial<Record<Locale, T>>>;
  readonly publishedAt: Date;
  readonly originalLocale: Locale;
  readonly originalEntry: T;
}

export function isNoteSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function parseNoteId(id: string): { slug: string; locale: Locale } {
  const [slug, locale, ...rest] = id.split('/');
  if (!slug || !isNoteSlug(slug) || !isLocale(locale) || rest.length !== 0) {
    throw new Error('Invalid note path: ' + id + '; expected <kebab-case-slug>/{en,ru}');
  }
  return { slug, locale };
}

export function groupNotes<T extends NoteEntryLike>(entries: readonly T[]): GroupedNote<T>[] {
  const groups = new Map<string, { publishedAt: Date; entries: Partial<Record<Locale, T>> }>();
  for (const entry of entries) {
    const { slug, locale } = parseNoteId(entry.id);
    const group = groups.get(slug) ?? { publishedAt: entry.data.publishedAt, entries: {} };
    if (group.entries[locale]) throw new Error('Duplicate note language: ' + entry.id);
    if (group.publishedAt.getTime() !== entry.data.publishedAt.getTime()) {
      throw new Error('Translations must share publishedAt: ' + entry.id);
    }
    group.entries[locale] = entry;
    groups.set(slug, group);
  }

  const notes: GroupedNote<T>[] = [];
  for (const [slug, group] of groups) {
    const versions: Partial<Record<Locale, T>> = {};
    const originals: Locale[] = [];
    for (const locale of locales) {
      const entry = group.entries[locale];
      if (!entry || entry.data.draft) continue;
      versions[locale] = entry;
      if (!entry.data.translated) originals.push(locale);
    }
    if (Object.keys(versions).length === 0) continue;
    const originalLocale = originals[0];
    if (originals.length !== 1 || !originalLocale) {
      throw new Error(
        'Note ' + slug + ' must have exactly one published original; found ' + originals.length,
      );
    }
    const originalEntry = versions[originalLocale];
    if (!originalEntry) throw new Error('Missing published original: ' + slug);
    notes.push({ slug, versions, publishedAt: group.publishedAt, originalLocale, originalEntry });
  }
  return notes.sort(
    (a, b) =>
      b.publishedAt.getTime() - a.publishedAt.getTime() ||
      (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
  );
}

export function version<T extends NoteEntryLike>(
  note: GroupedNote<T>,
  locale: Locale,
): { entry: T; locale: Locale } {
  const entry = note.versions[locale];
  return entry ? { entry, locale } : { entry: note.originalEntry, locale: note.originalLocale };
}

export function original<T extends NoteEntryLike>(note: GroupedNote<T>): T {
  return note.originalEntry;
}

export function formatDate(value: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(value);
}

export function readingMinutes(entry: NoteEntryLike): number {
  const text = (entry.body ?? '').replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, ' ');
  return Math.max(1, Math.ceil((text.match(/[\p{L}\p{N}]+/gu) ?? []).length / 200));
}
