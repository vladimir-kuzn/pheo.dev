import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTheme, resolveTheme, nextThemePreference } from '../src/browser/theme.ts';
import { selectLanguage, redirectTarget } from '../src/browser/redirect.ts';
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

test('root language and legacy fragment selection are deterministic', () => {
  assert.equal(selectLanguage('en', ['ru-RU'], locales, DEFAULT_LOCALE), 'en');
  assert.equal(selectLanguage('corrupt', ['fr-FR', 'RU-ru'], locales, DEFAULT_LOCALE), 'ru');
  assert.equal(selectLanguage(null, ['fr-FR'], locales, DEFAULT_LOCALE), 'en');
  const config = {
    target: '/en/notes/x/',
    russianTarget: '/ru/notes/x/',
    russianFragments: ['ru-якорь'],
    negotiate: false,
    key: 'pheo.language',
    locales,
    fallback: DEFAULT_LOCALE,
    homes: { en: '/en/', ru: '/ru/' },
  };
  assert.equal(redirectTarget(config, 'ru', ['ru-RU'], '#unknown'), config.target);
  assert.equal(
    redirectTarget(config, null, [], '#ru-' + encodeURIComponent('якорь')),
    config.russianTarget,
  );
  assert.equal(redirectTarget(config, null, [], '#%E0%A4%A'), config.target);
  assert.equal(redirectTarget({ ...config, negotiate: true }, 'ru', ['en-US'], ''), '/ru/');
});
