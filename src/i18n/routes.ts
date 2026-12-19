import { isLocale, type Locale } from '../config/site.ts';
import { isNoteSlug } from '../data/note-model.ts';

export type LanguageLinks = Partial<Record<Locale, string>>;

export function homeUrl(locale: Locale): string {
  if (!isLocale(locale)) throw new Error('Unsupported locale: ' + locale);
  return `/${locale}/`;
}

export function notesUrl(locale: Locale): string {
  return `${homeUrl(locale)}notes/`;
}

export function noteUrl(locale: Locale, slug: string): string {
  if (!isNoteSlug(slug)) throw new Error('Invalid note slug: ' + slug);
  return `${notesUrl(locale)}${slug}/`;
}

export function homeLinks(): Record<Locale, string> {
  return { en: homeUrl('en'), ru: homeUrl('ru') };
}

export function archiveLinks(): Record<Locale, string> {
  return { en: notesUrl('en'), ru: notesUrl('ru') };
}

export function feedUrl(locale: Locale): string {
  return homeUrl(locale) + 'rss.xml';
}

export function projectUrl(locale: Locale, slug: string): string {
  if (!isNoteSlug(slug)) throw new Error('Invalid project slug: ' + slug);
  return `${homeUrl(locale)}projects/${slug}/`;
}
