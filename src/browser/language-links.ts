import type { Locale } from '../config/site.ts';

interface LanguageLinkConfig {
  key: string;
  locales: readonly Locale[];
}

// Only activation of a semantic language link persists a preference.
export function rememberLanguageLinks(config: LanguageLinkConfig): void {
  const initialize = (): void => {
    const group = document.querySelector('#language-preference');
    if (!group) return;
    const prose = document.querySelector('.prose');
    if (prose) {
      const links = group.querySelectorAll<HTMLAnchorElement>('a[hreflang]');
      const syncHeading = () => {
        const target = document.getElementById(location.hash.slice(1));
        const id = target instanceof HTMLHeadingElement && prose.contains(target) ? target.id : '';
        for (const link of links) link.hash = id;
      };
      syncHeading();
      window.addEventListener('hashchange', syncHeading);
    }
    group.addEventListener('click', (event) => {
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
