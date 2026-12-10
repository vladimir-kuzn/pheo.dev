import type { Locale } from './index';

export type LanguageLinks = Partial<Record<Locale, string>>;

export function homeUrl(locale: Locale): string {
  return `/${locale}/`;
}

export function notesUrl(locale: Locale): string {
  return `${homeUrl(locale)}notes/`;
}

export function noteUrl(locale: Locale, slug: string): string {
  return `${notesUrl(locale)}${slug}/`;
}

export function homeLinks(): LanguageLinks {
  return { en: homeUrl('en'), ru: homeUrl('ru') };
}

export function archiveLinks(): LanguageLinks {
  return { en: notesUrl('en'), ru: notesUrl('ru') };
}

export function feedUrl(locale: Locale): string {
  return homeUrl(locale) + 'rss.xml';
}

export function legacyNoteUrl(slug: string): string {
  return '/notes/' + slug + '/';
}
