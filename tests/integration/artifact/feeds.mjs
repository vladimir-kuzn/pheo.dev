import assert from 'node:assert/strict';
import { extname } from 'node:path';
import { SaxesParser } from 'saxes';
import { one } from './helpers.mjs';

function xmlTree(source) {
  const parser = new SaxesParser({ xmlns: true });
  const document = { children: [], text: '' };
  const stack = [document];
  parser.on('error', (error) => {
    throw error;
  });
  parser.on('doctype', () => {
    throw Error('Unexpected XML DOCTYPE');
  });
  parser.on('opentag', (tag) => {
    const entry = {
      name: tag.local,
      uri: tag.uri,
      attrs: Object.fromEntries(Object.values(tag.attributes).map((a) => [a.name, a.value])),
      children: [],
      text: '',
    };
    stack.at(-1).children.push(entry);
    stack.push(entry);
  });
  parser.on('text', (value) => {
    stack.at(-1).text += value;
  });
  parser.on('cdata', (value) => {
    stack.at(-1).text += value;
  });
  parser.on('closetag', () => {
    stack.pop();
  });
  parser.write(source).close();
  return one(document.children, 'One XML root');
}
const children = (node, name, uri = '') =>
  node.children.filter((n) => n.name === name && n.uri === uri);
const child = (node, name, uri = '') => one(children(node, name, uri), 'XML child: ' + name);
const value = (node, name, uri = '') => child(node, name, uri).text;

export function validateFeeds({ files, file, read, locales, canonical, indexable, published }) {
  // XML with namespace-aware parsing and exact published inventory.
  assert.deepEqual(
    new Set(files.filter((path) => extname(path) === '.xml')),
    new Set(['/sitemap.xml', ...locales.map((locale) => '/' + locale + '/rss.xml')].map(file)),
    'Exact XML inventory',
  );
  const sm = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  const sitemap = xmlTree(read(file('/sitemap.xml')));
  assert.equal(sitemap.name, 'urlset');
  assert.equal(sitemap.uri, sm);
  const urls = children(sitemap, 'url', sm).map((node) => value(node, 'loc', sm));
  assert.deepEqual(new Set(urls), new Set([...indexable.keys()].map(canonical)));
  assert.equal(urls.length, indexable.size);
  for (const locale of locales) {
    const prefix = '/' + locale;
    const feed = xmlTree(read(file(prefix + '/rss.xml')));
    assert.equal(feed.name, 'rss');
    const channel = child(feed, 'channel');
    assert.equal(value(channel, 'language'), locale);
    assert.equal(value(channel, 'link'), canonical(prefix + '/notes/'));
    assert.equal(
      child(channel, 'link', 'http://www.w3.org/2005/Atom').attrs.href,
      canonical(prefix + '/rss.xml'),
    );
    const items = children(channel, 'item');
    const expectedItems = [...published].flatMap(([slug, versions]) => {
      const v = versions.find((v) => v.locale === locale);
      if (!v) return [];
      const url = canonical(prefix + '/notes/' + slug + '/');
      return [
        {
          link: url,
          guid: url,
          title: v.data.title,
          description: v.data.description,
          tags: v.data.tags,
          date: new Date(v.data.publishedAt + 'T00:00:00Z').toUTCString(),
        },
      ];
    });
    assert.deepEqual(
      items
        .map((item) => ({
          link: value(item, 'link'),
          guid: value(item, 'guid'),
          title: value(item, 'title'),
          description: value(item, 'description'),
          tags: children(item, 'category').map((tag) => tag.text),
          date: value(item, 'pubDate'),
        }))
        .sort((a, b) => a.guid.localeCompare(b.guid)),
      expectedItems.sort((a, b) => a.guid.localeCompare(b.guid)),
      'Feed identity: ' + prefix,
    );
  }
}
