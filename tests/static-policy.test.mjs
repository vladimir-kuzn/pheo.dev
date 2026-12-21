import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { protect } from '../src/build/static-policy.ts';
import { scriptJson } from '../src/utils/script-json.ts';

const entry = 'void "approved"';
const script = '<script>' + entry + '</script>';
const charset = '<meta charset="utf-8">';
const document = (head, body = '') => charset + head + '<body>' + body + '</body>';

test('only the approved entry has execution permission, JSON-LD stays data', () => {
  const value = { title: '</ScRiPt><!--<script>&"\u2028\u2029' };
  const encoded = scriptJson(value);
  assert.doesNotMatch(encoded, /[<>&\u2028\u2029]/);
  assert.deepEqual(JSON.parse(encoded), value);
  assert.throws(() => scriptJson(undefined), /JSON serializable/);
  const data = '<script type="application/ld+json">' + encoded + '</script>';
  const hash = createHash('sha256').update(entry).digest('base64');
  const body = '<a href="https://example.org/">External link</a><img src="/local.png">';
  assert.ok(
    protect(document(data + script, body), entry).includes("script-src 'sha256-" + hash + "';"),
  );
  assert.ok(protect(document(data), undefined).includes("script-src 'none';"));
  assert.throws(
    () => protect(document('<script type="application/ld+json">invalid</script>'), undefined),
    SyntaxError,
  );
});

test('analytics endpoints are narrowly allowed only for localized pages', () => {
  const html = protect(document(script), entry, { google: true });
  assert.match(html, /script-src [^;]*https:\/\/www\.googletagmanager\.com/);
  assert.match(html, /connect-src https:\/\/www\.google-analytics\.com/);
  assert.match(html, /img-src 'self' https:\/\/www\.google-analytics\.com/);
  assert.doesNotMatch(html, /yandex|frame-src/);
  const metrika = protect(document(script), entry, { metrika: true });
  assert.match(metrika, /script-src [^;]*https:\/\/mc\.yandex\.ru\/metrika\/;/);
  assert.ok(metrika.includes('connect-src https://mc.yandex.ru;'));
  assert.ok(metrika.includes("img-src 'self' https://mc.yandex.ru;"));
  assert.ok(metrika.includes('frame-src blob: https://mc.yandex.ru;'));
  assert.doesNotMatch(metrika, /google/);
  const root = protect(document(script), entry);
  assert.match(root, /connect-src 'none'/);
  assert.doesNotMatch(root, /googletagmanager|yandex|frame-src/);
  assert.match(protect(document(''), undefined), /script-src 'none'/);
});

test('missing, replaced, repeated, misplaced and unregistered scripts fail closed', () => {
  assert.throws(() => protect(document(''), entry), /Missing approved/);
  assert.throws(() => protect(script + charset, entry), /before CSP/);
  assert.throws(() => protect(document('', script), entry), /placement/);
  assert.throws(() => protect(document(script), undefined), /Unexpected executable/);
  for (const head of [
    script.replace('approved', 'changed'),
    script + script,
    script + '<SCRIPT>void 0</SCRIPT>',
    '<script type="module">' + entry + '</script>',
    '<script src=""></script>',
    '<script src="/local.js"></script>',
    '<script type="application/ld+json" src="//example.org/"></script>',
  ])
    assert.throws(() => protect(document(head), entry), /Unexpected (executable|source)/, head);
});

test('unexpected resource loads, event handlers and unsafe links fail the build', () => {
  for (const css of [
    '@import "//example.org/style";',
    'a{background:url(//example.org/i)}',
    'a{background:url(/assets/other.svg)}',
    'a{background:url(/assets/grain.svg?other)}',
    'a{background:url(/assets/grain.svg),url(//example.org/i)}',
    'a{background:image-set(url(/assets/grain.svg) 1x)}',
    '@import url(/assets/grain.svg);',
  ])
    assert.throws(
      () => protect(document(script + '<style>' + css + '</style>'), entry),
      /stylesheet resource/,
    );
  for (const [markup, diagnostic] of [
    ['<a OnClick="void 0">', /Inline event/],
    ['<img src="//example.org/image">', /Unexpected source/],
    ['<img src="data:,text">', /Unexpected source/],
    ['<img srcset="//example.org/image 2x">', /resource attribute/],
    ['<a href="java&#x09;script:void(0)">', /navigation URL/],
    ['<a href="data:,text">', /navigation URL/],
    ['<a href="/" ping="//example.org/">', /resource attribute/],
    ['<a href="https://pheo.dev@example.org/">', /navigation URL/],
    ['<link rel="icon" href="https://example.org/icon">', /resource link/],
    ['<link rel="preconnect" href="https://example.org/">', /link relation/],
    ['<iframe src="/local"></iframe>', /resource element/],
    ['<base href="https://example.org/">', /resource element/],
    [
      '<noscript><meta http-equiv="refresh" content="0;url=//example.org"></noscript>',
      /HTTP metadata/,
    ],
    ['<style>body{display:none}</style>', /style placement/],
    ['<p style="background:url(//example.org/image)">', /style attribute/],
  ])
    assert.throws(() => protect(document(script, markup), entry), diagnostic, markup);
});

test('the reviewed grain tile does not broaden the document policy', () => {
  for (const value of ['/assets/grain.svg', '"/assets/grain.svg"', "'/assets/grain.svg'"]) {
    const css = '<style>body{background-image:url(' + value + ')}</style>';
    const hash = createHash('sha256').update(css.slice(7, -8)).digest('base64');
    const html = protect(document(script + css), entry);
    assert.ok(html.includes("img-src 'self';"));
    assert.ok(html.includes("style-src 'sha256-" + hash + "';"));
  }
});
