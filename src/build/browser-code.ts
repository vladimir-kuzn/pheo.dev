import { inlineModule } from '../utils/inline-script.ts';
import {
  DEFAULT_LOCALE,
  SITE_ORIGIN,
  isLocale,
  locales,
  preferences,
  themeConfig,
  type Locale,
} from '../config/site.ts';
import { translate } from '../i18n/index.ts';
import { homeLinks, homeUrl, projectUrl, notesUrl, noteUrl } from '../i18n/routes.ts';
import { isNoteSlug } from '../data/note-model.ts';
import type { rememberLanguageLinks } from '../browser/language-links.ts';
import type { installTheme, ThemeLabels } from '../browser/theme.ts';
import type { RedirectConfig } from '../browser/redirect.ts';
import type { installAnalytics } from '../browser/analytics.ts';
import type { installMetrika } from '../browser/metrika.ts';
import { measurementId, metrikaId } from './analytics-config.ts';

export interface BrowserSources {
  readonly theme: string;
  readonly language: string;
  readonly scroll: string;
  readonly redirect: string;
  readonly analytics: string;
  readonly metrika: string;
}

export function documentCode(sources: BrowserSources, locale: Locale, hasProse: boolean): string {
  const t = translate(locale);
  const labels: ThemeLabels = {
    themeDark: t.themeDark,
    themeLight: t.themeLight,
    automaticPreference: t.automaticPreference,
    switchToLight: t.switchToLight,
    switchToDark: t.switchToDark,
  };
  const theme = inlineModule(sources.theme, 'installTheme', {
    key: preferences.themeKey,
    theme: themeConfig,
    labels,
  } satisfies Parameters<typeof installTheme>[0]);
  const language = inlineModule(sources.language, 'rememberLanguageLinks', {
    key: preferences.languageKey,
    locales,
  } satisfies Parameters<typeof rememberLanguageLinks>[0]);
  const hostname = new URL(SITE_ORIGIN).hostname;
  const id = measurementId();
  const counter = metrikaId();
  const analytics = id
    ? inlineModule(sources.analytics, 'installAnalytics', {
        measurementId: id,
        hostname,
      } satisfies Parameters<typeof installAnalytics>[0])
    : '';
  const metrika = counter
    ? inlineModule(sources.metrika, 'installMetrika', {
        id: counter,
        hostname,
      } satisfies Parameters<typeof installMetrika>[0])
    : '';
  return (
    theme +
    language +
    (hasProse ? inlineModule(sources.scroll, 'installNoteScroll', {}) : '') +
    analytics +
    metrika
  );
}

export function redirectCode(sources: BrowserSources): string {
  return inlineModule(sources.redirect, 'installRedirect', {
    key: preferences.languageKey,
    locales,
    fallback: DEFAULT_LOCALE,
    homes: homeLinks(),
  } satisfies RedirectConfig);
}

// Independently select the only executable entry allowed for each published route.
export function scriptForRoute(sources: BrowserSources, route: string): string | undefined {
  if (route === '/404.html') return undefined;
  if (route === '/') return redirectCode(sources);
  const [, locale, , slug] = route.split('/');
  if (isLocale(locale)) {
    if (route === homeUrl(locale) || route === notesUrl(locale)) {
      return documentCode(sources, locale, false);
    }
    if (
      slug &&
      isNoteSlug(slug) &&
      (route === noteUrl(locale, slug) || route === projectUrl(locale, slug))
    ) {
      return documentCode(sources, locale, true);
    }
  }
  throw new Error('Unsupported HTML route: ' + route);
}
