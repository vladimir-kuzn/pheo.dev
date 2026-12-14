import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupNotes, original, version, formatDate, parseNoteId } from '../src/data/note-model.ts';
import { homeUrl, homeLinks, archiveLinks, noteUrl, legacyNoteUrl } from '../src/i18n/routes.ts';
import { absoluteUrl } from '../src/utils/url.ts';
import { xml } from '../src/utils/xml.ts';
import { SITE_ORIGIN, locales, DEFAULT_LOCALE } from '../src/config/site.ts';
import { parseTheme, resolveTheme, nextThemePreference } from '../src/browser/theme.ts';
import { selectLanguage, redirectTarget } from '../src/browser/redirect.ts';
import { inlineModule } from '../src/utils/inline-script.ts';
import { isDateOnly, noteSchema, validateRawDates } from '../src/data/note-schema.ts';

const entry = (id, overrides = {}) => ({
  id,
  data: {
    title: 'Fixture',
    description: 'Fixture description',
    publishedAt: new Date('2024-07-29T00:00:00Z'),
    updatedAt: null,
    tags: [],
    draft: false,
    translated: false,
    ...overrides,
  },
});

test('grouping validates every path, including drafts, and rejects ambiguous originals', () => {
  assert.throws(() => groupNotes([entry('Bad/en', { draft: true })]), /Invalid note path/);
  assert.throws(() => groupNotes([entry('x/fr')]), /Invalid note path/);
  assert.throws(
    () => groupNotes([entry('x/en'), entry('x/en', { draft: true })]),
    /Duplicate note language/,
  );
  assert.throws(
    () => groupNotes([entry('x/en'), entry('x/ru')]),
    /exactly one published original; found 2/,
  );
  assert.throws(
    () => groupNotes([entry('x/en', { translated: true })]),
    /exactly one published original; found 0/,
  );
  assert.throws(
    () => groupNotes([entry('x/ru', { draft: true }), entry('x/en', { translated: true })]),
    /found 0/,
  );
  assert.throws(
    () =>
      groupNotes([
        entry('x/en'),
        entry('x/ru', { draft: true, publishedAt: new Date('2024-08-01') }),
      ]),
    /share publishedAt/,
  );
  assert.deepEqual(
    groupNotes([entry('x/en', { draft: true }), entry('x/ru', { draft: true })]),
    [],
  );
});

test('published originals and locale selection are deterministic', () => {
  const ru = entry('x/ru');
  const en = entry('x/en', { translated: true });
  const [note] = groupNotes([en, ru]);
  assert.equal(original(note), ru);
  assert.equal(note.originalLocale, 'ru');
  assert.deepEqual(version(note, 'en'), { entry: en, locale: 'en' });
  assert.deepEqual(version(groupNotes([ru])[0], 'en'), { entry: ru, locale: 'ru' });
  assert.deepEqual(
    groupNotes([
      entry('z/en'),
      entry('a/en'),
      entry('b/en', { publishedAt: new Date('2024-08-01') }),
    ]).map((n) => n.slug),
    ['b', 'a', 'z'],
  );
  assert.deepEqual(parseNoteId('laravel-queues/ru'), { slug: 'laravel-queues', locale: 'ru' });
});

test('dates and paths preserve public contracts', () => {
  assert.equal(formatDate(new Date('2024-07-29T00:00:00Z'), 'en'), '29 Jul 2024');
  assert.equal(homeUrl('en'), '/en/');
  assert.deepEqual(homeLinks(), { en: '/en/', ru: '/ru/' });
  assert.deepEqual(archiveLinks(), { en: '/en/notes/', ru: '/ru/notes/' });
  assert.equal(noteUrl('ru', 'laravel-queues'), '/ru/notes/laravel-queues/');
  assert.equal(legacyNoteUrl('laravel-queues'), '/notes/laravel-queues/');
  assert.throws(() => noteUrl('en', '../evil'), /Invalid note slug/);
  assert.throws(() => homeUrl('fr'), /Unsupported locale/);
});

test('absolute URL and XML helpers reject malformed data and escape special characters', () => {
  const site = new URL(SITE_ORIGIN);
  assert.equal(absoluteUrl(site, '/en/'), SITE_ORIGIN + '/en/');
  for (const path of ['//evil.example/', 'https://evil.example/', '/\\evil.example/']) {
    assert.throws(() => absoluteUrl(site, path));
  }
  assert.throws(() => absoluteUrl(new URL('https://evil.example'), '/en/'));
  assert.throws(() => absoluteUrl(undefined, '/en/'));
  assert.equal(xml('&<>"\' 😀'), '&amp;&lt;&gt;&quot;&apos; 😀');
  assert.throws(() => xml(String.fromCharCode(0)), /Invalid XML/);
});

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

test('build-time browser compilation rejects runtime imports and escapes HTML', () => {
  const script = inlineModule(
    'export function start(config: unknown) { return config; }',
    'start',
    { text: '</script><script>alert(1)</script>' },
  );
  assert.ok(!/<\/script/i.test(script));
  assert.ok(script.includes('\\u003c'));
  assert.throws(
    () =>
      inlineModule("import fs from 'node:fs'; export function start() { return fs; }", 'start', {}),
    /runtime dependencies/,
  );
});

test('inline compiler checks emitted dependencies and permits type-only imports and text', () => {
  for (const source of [
    "export { start } from './other';",
    "export function start() { return import('./other'); }",
    "export function start() { return (require)('./other'); }",
    "const load = require; export function start() { return load('./other'); }",
    'export function start() { return import.meta.url; }',
  ])
    assert.throws(() => inlineModule(source, 'start', {}), /runtime dependencies/);

  const result = inlineModule(
    "import type { Config } from './types'; export function start(config: Config) { return 'require( import(' + config.name; }",
    'start',
    { name: 'sample' },
  );
  assert.ok(result.includes('require( import('));
  assert.ok(!result.includes('./types'));
});

test('strict frontmatter schema preserves calendar dates and rejects invalid fields', () => {
  const valid = {
    title: 'Valid',
    description: 'Description',
    publishedAt: '2024-02-29',
    updatedAt: null,
    tags: [' PHP ', 'Cafe\u0301'],
  };
  const data = noteSchema.parse(valid);
  assert.equal(data.publishedAt.toISOString(), '2024-02-29T00:00:00.000Z');
  assert.deepEqual(data.tags, ['PHP', 'Café']);
  assert.equal(data.draft, false);
  assert.equal(data.translated, false);
  for (const value of ['2024-02-30', '2023-02-29', '2024-13-01', '2024-2-01', '0000-01-01']) {
    assert.equal(isDateOnly(value), false);
    assert.equal(noteSchema.safeParse({ ...valid, publishedAt: value }).success, false);
  }
  for (const fields of [
    { title: ' ' },
    { description: '' },
    { extra: true },
    { draft: 'false' },
    { translated: 1 },
    { tags: ['PHP', ' php '] },
    { tags: ['Café', 'Cafe\u0301'] },
    { updatedAt: '2024-02-28' },
    { publishedAt: new Date('2024-02-29T12:00:00Z') },
  ]) {
    assert.equal(noteSchema.safeParse({ ...valid, ...fields }).success, false);
  }
});

test('raw YAML date checks reject normalization before schema validation', () => {
  const source = (date, update = 'null') =>
    '---\npublishedAt: ' + date + '\nupdatedAt: ' + update + '\n---\n\nText\n';
  validateRawDates(source('2024-02-29'), 'valid/en.md');
  validateRawDates(source('"2024-02-29"', '2024-03-01'), 'valid/en.md');
  assert.throws(
    () => validateRawDates(source('2024-02-30'), 'invalid/en.md'),
    /invalid\/en.md: publishedAt/,
  );
  assert.throws(
    () => validateRawDates(source('2024-02-29T00:00:00Z'), 'invalid/en.md'),
    /publishedAt/,
  );
  assert.throws(
    () => validateRawDates(source('2024-02-29', '2024-02-31'), 'invalid/en.md'),
    /updatedAt/,
  );
});

test('SEO model respects published equivalents and real article dates', async () => {
  const { buildSeo } = await import('../src/data/seo.ts');
  const { scriptJson } = await import('../src/utils/script-json.ts');
  const person = { name: 'Fixture', role: 'Engineer', github: 'https://github.com/example' };
  const origin = new URL(SITE_ORIGIN);
  const path = '/ru/notes/fixture/';
  const meta = {
    kind: 'article',
    title: 'Fixture',
    headline: 'Fixture </script>',
    description: 'Text <>&',
    publishedAt: new Date('2024-02-29'),
    updatedAt: null,
    tags: ['PHP'],
  };
  const seo = buildSeo(origin, 'ru', path, { ru: path }, meta, person);
  assert.equal(seo.canonical, SITE_ORIGIN + path);
  assert.deepEqual(seo.alternates, [{ language: 'ru', href: SITE_ORIGIN + path }]);
  assert.equal(seo.xDefault, seo.canonical);
  assert.deepEqual(seo.ogAlternates, []);
  const article = seo.structuredData['@graph'][0];
  assert.equal(article.datePublished, '2024-02-29');
  assert.equal('dateModified' in article, false);
  const encoded = scriptJson(seo.structuredData);
  assert.ok(!/<\/script/i.test(encoded));
  assert.deepEqual(JSON.parse(encoded), seo.structuredData);
  assert.throws(() => buildSeo(origin, 'ru', path, { en: '/en/notes/fixture/' }, meta, person));
  const bilingual = buildSeo(
    origin,
    'ru',
    path,
    { en: '/en/notes/fixture/', ru: path },
    { ...meta, updatedAt: new Date('2024-03-01') },
    person,
  );
  assert.equal(bilingual.xDefault, SITE_ORIGIN + '/en/notes/fixture/');
  assert.deepEqual(bilingual.ogAlternates, ['en_GB']);
  assert.equal(bilingual.structuredData['@graph'][0].dateModified, '2024-03-01');
});
