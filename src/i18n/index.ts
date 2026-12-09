import en from './en.json';
import ru from './ru.json';

export type Locale = 'en' | 'ru';
export type Messages = typeof en;

const messages: Record<Locale, Messages> = { en, ru };

export const translate = (locale: Locale): Messages => messages[locale];

// Relative URLs support both a custom domain and a GitHub Pages project path.
export function localeUrl(current: Locale, target: Locale): string {
  if (current === target) return './';
  return current === 'ru' ? '../' : './ru/';
}
