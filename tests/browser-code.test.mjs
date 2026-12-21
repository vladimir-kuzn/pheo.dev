import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { documentCode, redirectCode, scriptForRoute } from '../src/build/browser-code.ts';
import { protect } from '../src/build/static-policy.ts';

const source = (name) => readFileSync(new URL('../src/browser/' + name, import.meta.url), 'utf8');
const sources = {
  theme: source('theme.ts'),
  language: source('language-links.ts'),
  scroll: source('note-scroll.ts'),
  redirect: source('redirect.ts'),
  analytics: source('analytics.ts'),
  metrika: source('metrika.ts'),
};

test('expected executable code is deterministic and specific to the route kind', () => {
  assert.equal(scriptForRoute(sources, '/404.html'), undefined);
  const redirect = scriptForRoute(sources, '/');
  assert.equal(redirect, redirectCode(sources));
  for (const locale of ['en', 'ru']) {
    const home = scriptForRoute(sources, '/' + locale + '/');
    const archive = scriptForRoute(sources, '/' + locale + '/notes/');
    const article = scriptForRoute(sources, '/' + locale + '/notes/example/');
    assert.equal(home, documentCode(sources, locale, false));
    if (process.env.GA_MEASUREMENT_ID) {
      assert.ok(home.includes(process.env.GA_MEASUREMENT_ID));
      assert.match(home, /googletagmanager/);
    } else {
      assert.doesNotMatch(home, /googletagmanager/);
    }
    const counter = process.env.PUBLIC_YANDEX_METRIKA_ID;
    assert.equal(home.includes('mc.yandex.ru/metrika/tag.js'), Boolean(counter));
    if (counter) assert.ok(home.includes('"id":' + counter));
    assert.doesNotMatch(redirect, /mc\.yandex|googletagmanager/);
    assert.equal(archive, home);
    assert.equal(article, documentCode(sources, locale, true));
    assert.equal(scriptForRoute(sources, '/' + locale + '/projects/pheo-dev/'), article);
    assert.notEqual(article, home);
    assert.notEqual(redirect, home);
    assert.throws(
      () => protect('<meta charset="utf-8"><script>' + home + '</script><body></body>', article),
      /Unexpected executable script/,
    );
  }
  assert.notEqual(scriptForRoute(sources, '/en/'), scriptForRoute(sources, '/ru/'));
  for (const route of ['/unknown/', '/en/other/', '/en/notes/Bad/', '/ru/notes/example'])
    assert.throws(() => scriptForRoute(sources, route), /Unsupported HTML route/);
});
