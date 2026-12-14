import { inlineModule } from '../utils/inline-script';
import { locales, preferences, themeConfig, type Locale } from '../config/site';
import { translate } from '../i18n';
import themeSource from '../browser/theme.ts?raw';
import languageSource from '../browser/language-links.ts?raw';
import scrollSource from '../browser/note-scroll.ts?raw';
import redirectSource from '../browser/redirect.ts?raw';
import type { rememberLanguageLinks } from '../browser/language-links';
import type { installTheme, ThemeLabels } from '../browser/theme';
import type { RedirectConfig } from '../browser/redirect';
import { buildScripts } from './script-registry';

function record(route: string, script: string): string {
  buildScripts.current?.set(route, script);
  return script;
}

export function documentScript(route: string, locale: Locale, article: boolean): string {
  const t = translate(locale);
  const labels: ThemeLabels = {
    themeDark: t.themeDark,
    themeLight: t.themeLight,
    automaticPreference: t.automaticPreference,
    switchToLight: t.switchToLight,
    switchToDark: t.switchToDark,
  };
  return record(
    route,
    inlineModule(themeSource, 'installTheme', {
      key: preferences.themeKey,
      theme: themeConfig,
      labels,
    } satisfies Parameters<typeof installTheme>[0]) +
      inlineModule(languageSource, 'rememberLanguageLinks', {
        key: preferences.languageKey,
        locales,
      } satisfies Parameters<typeof rememberLanguageLinks>[0]) +
      (article ? inlineModule(scrollSource, 'installNoteScroll', {}) : ''),
  );
}

export function redirectScript(route: string, config: RedirectConfig): string {
  return record(route, inlineModule(redirectSource, 'installRedirect', config));
}
