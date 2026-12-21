import assert from 'node:assert/strict';
import { one } from './helpers.mjs';

export const previewLabels = {
  en: { notes: 'Note', projects: 'Project' },
  ru: { notes: 'Заметка', projects: 'Проект' },
};

export function checkPreview(doc, locale, { canonical, preview, route }) {
  const section = /^\/(?:en|ru)\/(notes|projects)\/[^/]+\/$/.exec(route ?? '')?.[1];
  const alt = section
    ? `${previewLabels[locale][section]}: ${doc.h1} — pheo.dev`
    : locale === 'en'
      ? 'pheo.dev on a black background with a grainy glow in the bottom right'
      : 'pheo.dev на чёрном фоне с зернистым свечением в правом нижнем углу';
  const path = section ? route + 'social-preview.png' : preview;
  for (const [key, val] of Object.entries({
    'og:image': canonical(path),
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:image': canonical(path),
    'twitter:image:alt': alt,
  }))
    assert.deepEqual(doc.metadata[key], [val], doc.canonical + ': ' + key);
}

export function validateSeo({
  pages,
  indexable,
  locales,
  domain,
  canonical,
  preview,
  read,
  published,
}) {
  // Static discovery metadata and JSON-LD.
  const rootDoc = pages.get('/');
  assert.deepEqual(rootDoc.alternates, {
    en: canonical('/en/'),
    ru: canonical('/ru/'),
    'x-default': canonical('/'),
  });
  const enHome = pages.get('/en/');
  for (const key of [
    'og:title',
    'og:description',
    'og:url',
    'og:site_name',
    'og:type',
    'og:locale',
    'og:locale:alternate',
    'twitter:title',
    'twitter:description',
  ])
    assert.deepEqual(rootDoc.metadata[key], enHome.metadata[key]);
  for (const [route, doc] of indexable) {
    const locale = doc.lang;
    checkPreview(doc, locale, { canonical, preview, route });
    const suffix = route.slice(locale.length + 2);
    const equivalents = Object.fromEntries(
      locales
        .filter((l) => indexable.has('/' + l + '/' + suffix))
        .map((l) => [l, canonical('/' + l + '/' + suffix)]),
    );
    const alternates = {
      ...equivalents,
      'x-default': !suffix ? canonical('/') : (equivalents.en ?? doc.canonical),
    };
    assert.deepEqual(doc.alternates, alternates, 'hreflang: ' + route);
    for (const [language, url] of Object.entries(equivalents)) {
      const target = pages.get(new URL(url).pathname);
      assert.equal(target.lang, language);
      assert.deepEqual(target.alternates, alternates);
    }
    const article = doc.variants.length > 0;
    const og = { en: 'en_GB', ru: 'ru_RU' };
    for (const [key, val] of Object.entries({
      'og:title': doc.title,
      'og:description': doc.description,
      'og:url': doc.canonical,
      'og:site_name': domain,
      'og:type': article ? 'article' : 'website',
      'og:locale': og[locale],
      'twitter:title': doc.title,
      'twitter:description': doc.description,
    }))
      assert.deepEqual(doc.metadata[key], [val], route + ' ' + key);
    assert.deepEqual(
      doc.metadata['og:locale:alternate'] ?? [],
      Object.keys(equivalents)
        .filter((l) => l !== locale)
        .map((l) => og[l]),
    );
    if (!suffix || article) {
      const ld = one(doc.jsonld, 'JSON-LD count: ' + route);
      assert.equal(ld['@context'], 'https://schema.org');
      const graph = Object.fromEntries(ld['@graph'].map((node) => [node['@type'], node]));
      assert.equal(
        Object.keys(graph).length,
        ld['@graph'].length,
        'Duplicate JSON-LD type: ' + route,
      );
      const page = graph[article ? 'BlogPosting' : 'ProfilePage'];
      const dictionary = JSON.parse(read('src/i18n/' + locale + '.json'));
      assert.equal(page['@id'], doc.canonical + '#page', 'Page ID: ' + route);
      assert.equal(page.url, doc.canonical);
      assert.equal(page.inLanguage, locale);
      assert.equal(page.description, doc.description);
      const person = page[article ? 'author' : 'mainEntity'];
      assert.equal(person['@type'], 'Person');
      assert.equal(person['@id'], canonical('/#person'), 'Person ID: ' + route);
      assert.equal(person.name, dictionary.name);
      assert.equal(person.url, canonical('/' + locale + '/'));
      assert.deepEqual(person.sameAs, ['https://github.com/vladimir-kuzn']);
      if (article) {
        const slug = suffix.split('/')[1];
        const { data } = published.get(slug).find((v) => v.locale === locale);
        assert.equal(doc.h1, data.title, 'Article title: ' + route);
        assert.equal(doc.description, data.description, 'Article description: ' + route);
        assert.deepEqual(
          doc.dates,
          [data.publishedAt, data.updatedAt].filter(Boolean),
          'Article dates: ' + route,
        );
        assert.deepEqual(page.keywords, data.tags, 'Article tags: ' + route);
        assert.deepEqual(Object.keys(graph), ['BlogPosting']);
        assert.equal(page.headline, doc.h1);
        assert.equal(page.mainEntityOfPage, doc.canonical);
        assert.equal(page.datePublished, doc.dates[0]);
        assert.deepEqual(doc.metadata['article:published_time'], [doc.dates[0]]);
        assert.deepEqual(page.keywords, doc.metadata['article:tag'] ?? []);
        assert.equal(page.dateModified, doc.dates[1]);
        assert.deepEqual(
          doc.metadata['article:modified_time'],
          doc.dates[1] ? [doc.dates[1]] : undefined,
        );
      } else {
        assert.deepEqual(new Set(Object.keys(graph)), new Set(['WebSite', 'ProfilePage']));
        assert.equal(graph.WebSite['@id'], canonical('/#website'), 'Website ID: ' + route);
        assert.equal(graph.WebSite.name, domain);
        assert.equal(graph.WebSite.url, canonical('/'));
        assert.equal(page.isPartOf['@id'], graph.WebSite['@id'], 'Profile website: ' + route);
        assert.deepEqual(graph.WebSite.inLanguage, locales);
        assert.equal(page.name, doc.title);
        assert.equal(person.jobTitle, dictionary.role);
      }
    } else assert.equal(doc.jsonld.length, 0);
  }
}
