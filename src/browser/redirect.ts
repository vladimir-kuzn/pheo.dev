import type { Locale } from '../config/site.ts';

export interface RedirectConfig {
  target: string;
  russianTarget: string;
  russianFragments: readonly string[];
  negotiate: boolean;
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

export function redirectTarget(
  config: RedirectConfig,
  preference: unknown,
  languages: readonly string[],
  hash: string,
): string {
  if (config.negotiate) {
    return config.homes[selectLanguage(preference, languages, config.locales, config.fallback)];
  }
  if (config.russianTarget && hash.startsWith('#')) {
    try {
      if (config.russianFragments.includes(decodeURIComponent(hash.slice(1))))
        return config.russianTarget;
    } catch {
      // Invalid fragment encoding cannot override the fallback.
    }
  }
  return config.target;
}

export function installRedirect(config: RedirectConfig): void {
  let preference: string | null = null;
  let languages: readonly string[] = [];
  if (config.negotiate) {
    try {
      preference = localStorage.getItem(config.key);
    } catch {
      // Blocked storage does not prevent browser-language negotiation.
    }
    languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  }
  const destination = redirectTarget(config, preference, languages, location.hash);
  location.replace(destination + location.search + location.hash);
}
