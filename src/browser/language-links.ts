import type { Locale } from '../config/site.ts';

interface LanguageLinkConfig {
  key: string;
  locales: readonly Locale[];
}

// Only activation of a semantic language link persists a preference.
export function rememberLanguageLinks(config: LanguageLinkConfig): void {
  const initialize = (): void => {
    document.querySelector('#language-preference')?.addEventListener('click', (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[hreflang]') : null;
      const language = link?.getAttribute('hreflang');
      if (language && config.locales.some((locale) => locale === language)) {
        try {
          localStorage.setItem(config.key, language);
        } catch {
          // Navigation remains available when storage is blocked.
        }
      }
    });
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}
