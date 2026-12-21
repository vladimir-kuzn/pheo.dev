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
      ['first', 'the first heading'],
      ['second', 'the next heading'],
      ['main', 'the page landmark'],
      ['rocket', 'the emoji heading'],
      ['custom', 'the authored target'],
      ['world', 'the Russian heading'],
    ]) {
      assertElement(all, 'a', { href: '#' + fragment }, label);
    }
    const toc = all.find((node) => node.tagName === 'nav' && classHas(node, 'note-toc'));
    assert(toc);
    assertElement(all, 'span', { 'aria-labelledby': 'custom main' });
    assertElement(all, 'span', { 'aria-details': 'custom' });
    assert(all.some((node) => attrs(node)['aria-describedby'] === 'footnote-label'));
    for (const [id, label] of [
      ['first', 'Example'],
      ['second', 'Example'],
      ['coffee', 'Café'],
      ['rocket', '🚀'],
      ['custom', 'Authored'],
      ['world', 'Мир'],
      ['overview', 'Main'],
      ['footnote-label', locale === 'ru' ? 'Сноски' : 'Footnotes'],
    ]) {
      assertElement(nodes(toc), 'a', { href: '#' + id }, label);
      assertElement(all, id === 'custom' ? 'h3' : 'h2', { id }, label);
    }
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
  assertElement(outline, 'h2', { id: 'formatted' }, 'A & B inline Link');
  assertElement(outline, 'img', { alt: '' });
  assertElement(outline, 'td', { headers: 'region' }, 'North');
  assertElement(outline, 'td', { headers: 'year' }, '2026');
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
