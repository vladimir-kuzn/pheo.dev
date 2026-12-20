import { documentCode, redirectCode } from './browser-code.ts';
import type { Locale } from '../config/site.ts';
import themeSource from '../browser/theme.ts?raw';
import languageSource from '../browser/language-links.ts?raw';
import scrollSource from '../browser/note-scroll.ts?raw';
import redirectSource from '../browser/redirect.ts?raw';
import tagManagerSource from '../browser/tag-manager.ts?raw';

const sources = {
  theme: themeSource,
  language: languageSource,
  scroll: scrollSource,
  redirect: redirectSource,
  tagManager: tagManagerSource;
};

export function documentScript(locale: Locale, hasProse: boolean): string {
  return documentCode(sources, locale, hasProse);
}

export function redirectScript(): string {
  return redirectCode(sources);
}
