import type { Locale } from '../config/site.ts';

export interface RedirectConfig {
  key: string;
  locales: readonly Locale[];
  fallback: Locale;
  homes: Readonly<Record<Locale, string>>;
}

export function selectLanguage(
  preference: unknown,
  languages: readonly string[],
  locales: readonly Locale[],
  fallback: Locale,
): Locale {
  const saved = locales.find((locale) => locale === preference);
  if (saved) return saved;
  for (const tag of languages) {
    const code = tag.toLowerCase().split('-')[0];
    const match = locales.find((locale) => locale === code);
    if (match) return match;
  }
  return fallback;
}

export function installRedirect(config: RedirectConfig): void {
  let preference: string | null = null;
  try {
    preference = localStorage.getItem(config.key);
  } catch {
    // Blocked storage does not prevent browser-language negotiation.
  }
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  const locale = selectLanguage(preference, languages, config.locales, config.fallback);
  location.replace(config.homes[locale] + location.search + location.hash);
}
