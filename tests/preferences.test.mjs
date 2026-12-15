import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTheme, resolveTheme, nextThemePreference } from '../src/browser/theme.ts';
import { selectLanguage } from '../src/browser/redirect.ts';
import { locales, DEFAULT_LOCALE } from '../src/config/site.ts';

test('theme resolution and toggles preserve the auto/manual contract', () => {
  for (const invalid of [null, 'auto', 'invalid', 123]) assert.equal(parseTheme(invalid), 'auto');
  for (const system of ['light', 'dark']) {
    const opposite = system === 'dark' ? 'light' : 'dark';
    assert.equal(resolveTheme('auto', system), system);
    assert.equal(resolveTheme(opposite, system), opposite);
    assert.equal(nextThemePreference('auto', system), opposite);
    assert.equal(nextThemePreference(opposite, system), 'auto');
  }
});

test('root language selection is deterministic', () => {
  assert.equal(selectLanguage('en', ['ru-RU'], locales, DEFAULT_LOCALE), 'en');
  assert.equal(selectLanguage('corrupt', ['fr-FR', 'RU-ru'], locales, DEFAULT_LOCALE), 'ru');
  assert.equal(selectLanguage(null, ['fr-FR'], locales, DEFAULT_LOCALE), 'en');
});
