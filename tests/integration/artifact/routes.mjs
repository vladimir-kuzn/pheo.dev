import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { decodeLink } from './helpers.mjs';
import { checkPreview } from './seo.mjs';

export function validateRoutes({ pages, locales, canonical, origin, preview, file, root }) {
  // Canonical pages, root redirect and 404 structure and references.
  for (const [route, doc] of pages) {
    const locale = locales.find((l) => route.startsWith('/' + l + '/'));
    if (locale) {
      assert.equal(doc.lang, locale);
      assert.equal(doc.canonical, canonical(route), 'Canonical mismatch: ' + route);
      assert.doesNotMatch(
        doc.robots ?? '',
        /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i,
        'Indexing blocked: ' + route,
      );
      assert.equal(doc.refresh, undefined);
      assert(doc.source.includes('--theme-bg-light:#fafafa;--theme-bg-dark:#141414'));
      assert(
        doc.scripts.some((s) => s.includes('installTheme') && s.includes('rememberLanguageLinks')),
      );
      assert(
        !doc.scripts.some((s) =>
          [
            'installRedirect',
            'navigator.languages',
            'applyLanguage',
            'data-note-view',
            'location.replace',
          ].some((t) => s.includes(t)),
        ),
      );
      assert.deepEqual(
        doc.variants,
        route.startsWith('/' + locale + '/notes/') && route !== '/' + locale + '/notes/'
          ? [locale]
          : [],
      );
    } else if (route === '/404.html') {
      assert.equal(doc.lang, 'en');
      assert.equal(doc.canonical, canonical(route));
      assert.equal(doc.robots, 'noindex,follow');
      assert(
        !doc.refresh &&
          !doc.scripts.length &&
          !doc.jsonld.length &&
          !doc.variants.length &&
          !Object.keys(doc.metadata).length &&
          !Object.keys(doc.alternates).length,
      );
      for (const link of ['/en/', '/ru/', '/en/notes/', '/ru/notes/'])
        assert(doc.links.includes(link));
    } else {
      assert.equal(doc.robots, 'noindex,follow');
      assert(!doc.jsonld.length && !doc.variants.length);
      assert(
        doc.scripts.some((s) => s.includes('installRedirect') && s.includes('location.replace')),
      );
      assert(!doc.scripts.some((s) => s.includes('installTheme')));
      const target = doc.refresh?.split('url=')[1];
      assert(
        target && pages.has(target) && !pages.get(target).refresh,
        'Invalid redirect: ' + route,
      );
      assert.equal(doc.canonical, canonical(target));
      checkPreview(doc, 'en', { canonical, preview, origin });
    }
    for (const link of doc.links) {
      const url = new URL(link, canonical(route));
      if (url.origin !== origin) continue;
      const decoded = decodeLink(url.pathname, route, link);
      let target = file(decoded);
      if (statSync(target, { throwIfNoEntry: false })?.isDirectory())
        target = resolve(target, 'index.html');
      assert(
        !relative(root, target).startsWith('..') &&
          statSync(target, { throwIfNoEntry: false })?.isFile(),
        'Missing link: ' + route + ' ' + link,
      );
      if (url.hash)
        assert(
          pages.get(decoded)?.ids.has(decodeLink(url.hash.slice(1), route, link)),
          'Broken fragment: ' + route + ' ' + link,
        );
    }
    for (const [link, locale] of doc.languages) {
      assert.equal(
        pages.get(new URL(link, origin).pathname)?.lang,
        locale,
        'Wrong language link: ' + route,
      );
    }
  }
  for (const [locale, anchors] of Object.entries({
    en: ['en-core-components', 'en-1-jobs', 'en-2-queues', 'en-3-workers', 'en-4-supervisor'],
    ru: [
      'ru-основные-компоненты',
      'ru-1-задачи-jobs',
      'ru-2-очереди-queues',
      'ru-3-воркеры-workers',
      'ru-4-супервизор-supervisor',
    ],
  })) {
    const doc = pages.get('/' + locale + '/notes/laravel-queues/');
    for (const id of anchors) assert(doc.ids.has(id), 'Missing article anchor: ' + id);
    assert(![...doc.ids].some((id) => id.startsWith((locale === 'en' ? 'ru' : 'en') + '-')));
  }
}
