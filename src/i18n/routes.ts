import { getRelativeLocaleUrl } from 'astro:i18n';
import type { Locale } from './index';

export type LanguageLinks = Partial<Record<Locale, string>>;

export function homeUrl(locale: Locale): string {
  return getRelativeLocaleUrl(locale, '');
}

export function notesUrl(locale: Locale): string {
  return getRelativeLocaleUrl(locale, 'notes/');
}

export function noteUrl(locale: Locale, slug: string): string {
  return getRelativeLocaleUrl(locale, 'notes/' + slug + '/');
}

export function homeLinks(): LanguageLinks {
  return { en: homeUrl('en'), ru: homeUrl('ru') };
}

export function archiveLinks(): LanguageLinks {
  return { en: notesUrl('en'), ru: notesUrl('ru') };
}
