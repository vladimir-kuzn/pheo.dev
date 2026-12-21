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
      // Check the emitted palette, not the serializer's whitespace or declaration order.
      for (const [property, color] of [
        ['--theme-bg-light', '#ffffff'],
        ['--theme-bg-dark', '#000000'],
      ]) {
        const pattern = '[;{]\\s*' + property + '\\s*:\\s*' + color + '\\s*[;}]';
        const declaration = new RegExp(pattern, 'i');
        assert(
          doc.inlineStyles.some((style) => declaration.test(style)),
          'Theme palette: ' + route + ' ' + property,
        );
      }
      // Only the root may negotiate or replace the document URL automatically.
      const forbidden = [
        /\bnavigator\s*\.\s*languages\b/,
        /\blocation\s*\.\s*replace\b/,
        /data-note-view/,
      ];
      assert(
        !doc.scripts.some((script) => forbidden.some((pattern) => pattern.test(script))),
        'Unexpected locale negotiation: ' + route,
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
        doc.scripts.some((script) => /\blocation\s*\.\s*replace\b/.test(script)),
        'Missing root redirect: ' + route,
      );
      assert(
        !doc.scripts.some((script) => /pheo\.theme|data-theme/.test(script)),
        'Unexpected root theme initialization: ' + route,
      );
      const target = doc.refresh?.split('url=')[1];
      assert(
        target && pages.has(target) && !pages.get(target).refresh,
        'Invalid redirect: ' + route,
      );
      assert.equal(doc.canonical, canonical(target));
      checkPreview(doc, 'en', { canonical, preview });
    }
    for (const link of doc.links) {
      const url = new URL(link, canonical(route));
      if (url.origin !== origin) continue;
      const decoded = decodeLink(url.pathname, route, link);
      assert(
        !decoded.endsWith('/social-preview.png'),
        'Preview must not be loaded by page: ' + route + ' ' + link,
      );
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
  for (const [route, doc] of pages) {
    if (!doc.headingIds || doc.lang !== 'en') continue;
    const translation = pages.get(route.replace(/^\/en\//, '/ru/'));
    if (translation) {
      assert.deepEqual(
        translation.headingIds,
        doc.headingIds,
        'Translation anchors differ: ' + route,
      );
    }
  }

  for (const locale of locales) {
    for (const [path, anchors] of Object.entries({
      'notes/laravel-queues': ['components', 'jobs', 'queues', 'workers', 'supervisor'],
      'notes/markdown-playground': [
        'text-example',
        'structure-example',
        'images-and-html',
        'source',
      ],
      'projects/pheo-dev': ['note-integration', 'ci', 'tables-without-js', 'relations'],
    })) {
      const route = '/' + locale + '/' + path + '/';
      for (const id of anchors)
        assert(pages.get(route)?.ids.has(id), 'Missing anchor: ' + route + '#' + id);
    }
  }
}
