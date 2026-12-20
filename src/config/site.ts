export const SITE_ORIGIN = 'https://pheo.dev';
export const GOOGLE_TAG_MANAGER_ID = 'GTM-KZQWBFNJ';
export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value);
}

export const preferences = {
  languageKey: 'pheo.language',
  themeKey: 'pheo.theme',
} as const;

export const themeConfig = {
  mediaQuery: '(prefers-color-scheme: dark)',
  colors: { light: '#ffffff', dark: '#000000' },
} as const;

export const themeBackgroundsCss = `:root{--theme-bg-light:${themeConfig.colors.light};--theme-bg-dark:${themeConfig.colors.dark}}`;

export type Theme = keyof typeof themeConfig.colors;
export type ThemePreference = Theme | 'auto';

export const openGraphLocales = { en: 'en_GB', ru: 'ru_RU' } as const satisfies Record<
  Locale,
  string
>;

export const socialPreview = {
  path: '/assets/social-preview.png',
  width: 1200,
  height: 630,
  type: 'image/png',
  alt: {
    en: 'pheo.dev on a graphite background',
    ru: 'pheo.dev на графитовом фоне',
  },
} as const;
