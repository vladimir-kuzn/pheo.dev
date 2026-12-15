import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attrs, classHas, elements, nodes, text } from '../../support/html.mjs';

function assertElement(all, tag, attributes, label) {
  assert(
    all.some(
      (node) =>
        node.tagName === tag &&
        Object.entries(attributes).every(([key, value]) => attrs(node)[key] === value) &&
        (label === undefined || text(node) === label),
    ),
    'Missing ' + tag + ' ' + JSON.stringify(attributes) + ' ' + (label ?? ''),
  );
}

export function checkAnchors(artifact) {
  for (const locale of ['en', 'ru']) {
    const all = elements(
      readFileSync(
        resolve(artifact, locale, 'notes', 'fixture-' + locale + '-only', 'index.html'),
        'utf8',
      ),
    );
    for (const [fragment, label] of [
      [locale + '-example', 'the first heading'],
      [locale + '-example-1', 'the next heading'],
      [locale + '-example-1', 'the published anchor'],
      ['main', 'the page landmark'],
      [locale + '-caf%C3%A9', 'the non-ASCII heading'],
      [locale + '-' + locale + '-example', 'the locale-named heading'],
      [locale + '-heading-2', 'the emoji heading'],
      [locale + '-custom', 'the authored target'],
      [locale + '-%D0%BC%D0%B8%D1%80', 'the Russian heading'],
    ]) {
      assertElement(all, 'a', { href: '#' + fragment }, label);
    }
    assertElement(all, 'h2', { id: locale + '-example' }, 'Example');
    assertElement(
      all,
      'h2',
      { id: locale + '-' + locale + '-example' },
      locale.toUpperCase() + ' Example',
    );
    const toc = all.find((node) => node.tagName === 'nav' && classHas(node, 'note-toc'));
    assert(toc);
    assertElement(all, 'span', { 'aria-labelledby': locale + '-custom main' });
    assertElement(all, 'span', { 'aria-details': locale + '-custom' });
    assert(all.some((node) => attrs(node)['aria-describedby'] === locale + '-footnote-label'));
    for (const [id, label] of [
      [locale + '-heading-2', '🚀'],
      [locale + '-heading', 'Heading'],
      [locale + '-heading-1', 'Heading-1'],
      [locale + '--1', '🌙'],
      [locale + '-custom-1', 'Custom'],
      [locale + '-мир', 'Мир'],
      [locale + '-footnote-label-1', 'Footnote label'],
    ]) {
      assertElement(nodes(toc), 'a', { href: '#' + id }, label);
      assertElement(all, 'h2', { id }, label);
    }
    assertElement(all, 'h3', { id: locale + '-custom' }, 'Authored');
    assertElement(nodes(toc), 'a', { href: '#' + locale + '-custom' }, 'Authored');
    assertElement(nodes(toc), 'a', { href: '#' + locale + '-rate%2525' }, 'Rate');
  }
}

export function checkRenderedContent(artifact, imageUrl) {
  const readArticle = (slug) =>
    readFileSync(resolve(artifact, 'en/notes', slug, 'index.html'), 'utf8');
  const decoration = readArticle('fixture-decoration');
  assertElement(elements(decoration), 'img', { alt: '' });
  assertElement(elements(decoration), 'img', { alt: 'Diagram' });
  assert.doesNotMatch(decoration, /decorative/);
  const outline = elements(readArticle('fixture-outline'));
  assertElement(outline, 'img', { alt: '' });
  assertElement(outline, 'td', { headers: 'en-region' }, 'North');
  assertElement(outline, 'td', { headers: 'en-year' }, '2026');
  assertElement(outline, 'time', { datetime: '2024-03-01' });
  const imageArticle = readArticle('fixture-image');
  const image = elements(imageArticle).find((node) => node.tagName === 'img');
  assert(image);
  const { src, alt, width, height } = attrs(image);
  assert.deepEqual(
    { src, alt, width, height },
    { src: imageUrl, alt: 'Example image', width: '1200', height: '630' },
  );
  assert.match(imageArticle, /· 1 min read/);
  assert.match(readArticle('fixture-reading'), /· 2 min read/);
  return imageArticle;
}

export function articleImages(path) {
  return elements(readFileSync(path, 'utf8'))
    .filter((node) => node.tagName === 'img')
    .map(attrs);
}
