import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeUrl, homeLinks, archiveLinks, noteUrl, legacyNoteUrl } from '../src/i18n/routes.ts';
import { absoluteUrl } from '../src/utils/url.ts';
import { xml } from '../src/utils/xml.ts';
import { SITE_ORIGIN } from '../src/config/site.ts';
import { formatDate } from '../src/data/note-model.ts';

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
