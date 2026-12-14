import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parse } from 'parse5';
import { SaxesParser } from 'saxes';
import { parseDocument } from 'yaml';

const repo = process.cwd();
const root = resolve(process.env.TEST_DIST ?? 'dist');
const locales = ['en', 'ru'];
const domain = readFileSync('CNAME', 'utf8').trim();
const origin = 'https://' + domain;
const preview = '/assets/social-preview.png';
const read = (path) => readFileSync(path, 'utf8');
const file = (path) => resolve(root, '.' + path);
const canonical = (path) => origin + path;
const gzip = (value) => gzipSync(value, { level: 9 }).length;
function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    assert(!entry.isSymbolicLink(), 'Symlink in artifact: ' + entry.name);
    const target = resolve(path, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}
function nodes(node) {
  return [node, ...(node.childNodes ?? []).flatMap(nodes)];
}
function text(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
}
const attrs = (node) =>
  Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
const classHas = (node, name) => (attrs(node).class ?? '').split(/\s+/).includes(name);
function one(values, label) {
  assert.equal(values.length, 1, label);
  return values[0];
}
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

function decodeLink(value, from, link) {
  try {
    return decodeURIComponent(value);
  } catch (cause) {
    throw new Error('Malformed URL encoding: ' + from + ' ' + link, { cause });
  }
}

function containingTable(cell) {
  let parent = cell.parentNode;
  while (parent && parent.tagName !== 'table') parent = parent.parentNode;
  return parent;
}

function checkContents(all, prose, locale, path) {
  const headings = nodes(prose).filter((node) => /^h[1-6]$/.test(node.tagName));
  // The navigation heading must not mask a missing H2 in the article itself.
  if (headings.length) assert.equal(headings[0].tagName, 'h2', 'Article must start at H2: ' + path);
  for (const heading of headings)
    assert(attrs(heading).id?.startsWith(locale + '-'), 'Missing localized heading ID: ' + path);

  const toc = all.filter((node) => node.tagName === 'nav' && classHas(node, 'note-toc'));
  assert.equal(toc.length, headings.length >= 4 ? 1 : 0, 'Table of contents count: ' + path);
  if (!toc.length) return;
  const expected = headings
    .filter((node) => ['h2', 'h3'].includes(node.tagName))
    .map((node) => [attrs(node).id, text(node).trim()]);
  const entries = nodes(toc[0])
    .filter((node) => node.tagName === 'a')
    .map((node) => {
      const { href } = attrs(node);
      assert(href?.startsWith('#'), 'Expected local contents link: ' + path);
      return [decodeLink(href.slice(1), path, href), text(node).trim()];
    });
  assert.deepEqual(entries, expected, 'Table of contents mismatch: ' + path);
}

function readPage(path) {
  const source = read(path);
  const parseErrors = [];
  const tree = parse(source, {
    scriptingEnabled: false,
    sourceCodeLocationInfo: true,
    onParseError: (e) => parseErrors.push(e.code),
  });
  assert.deepEqual(parseErrors, [], 'HTML parse errors: ' + path);
  const all = nodes(tree).filter((n) => n.tagName);
  const find = (tag, predicate = () => true) =>
    all.filter((n) => n.tagName === tag && predicate(attrs(n)));
  const unique = (tag, predicate, label) => one(find(tag, predicate), path + ': ' + label);
  const meta = (key, optional = false) => {
    const matches = find(
      'meta',
      (a) => a.name?.toLowerCase() === key || a['http-equiv']?.toLowerCase() === key,
    );
    if (optional && !matches.length) return undefined;
    return attrs(one(matches, path + ': meta ' + key)).content;
  };
  const ids = new Set();
  const references = [];
  const headers = new Map(find('th', (a) => 'id' in a).map((n) => [attrs(n).id, n]));
  const links = [];
  const languages = [];
  const alternates = {};
  const metadata = {};
  const scripts = [];
  const jsonld = [];
  for (const n of all) {
    const a = attrs(n);
    if ('id' in a) {
      assert(!ids.has(a.id), 'Duplicate ID: ' + path + ' ' + a.id);
      ids.add(a.id);
    }
    for (const key of Object.keys(a)) {
      assert(
        !key.startsWith('data-i18n') && key !== 'data-note-view',
        'Runtime translation markup: ' + path,
      );
      assert(!key.startsWith('on'), 'Inline event handler: ' + path);
      if (
        [
          'aria-labelledby',
          'aria-describedby',
          'aria-controls',
          'aria-owns',
          'aria-activedescendant',
          'aria-details',
          'aria-errormessage',
          'aria-flowto',
        ].includes(key)
      )
        references.push(...a[key].split(/\s+/).filter(Boolean));
      if (['href', 'src'].includes(key)) links.push(a[key]);
    }
    if (['th', 'td'].includes(n.tagName) && 'headers' in a) {
      for (const id of a.headers.trim().split(/\s+/)) {
        const header = headers.get(id);
        assert(
          header && header !== n && containingTable(header) === containingTable(n),
          'Invalid table header: ' + path + ' ' + id,
        );
      }
    }
    if (n.tagName === 'a' && locales.includes(a.hreflang)) languages.push([a.href, a.hreflang]);
    if (n.tagName === 'link' && a.rel === 'alternate' && a.hreflang) {
      assert(!(a.hreflang in alternates), 'Duplicate hreflang: ' + path);
      alternates[a.hreflang] = a.href;
    }
    if (n.tagName === 'meta') {
      const key = a.property ?? a.name;
      if (key && /^(og:|article:|twitter:)/.test(key)) (metadata[key] ??= []).push(a.content);
    }
    if (n.tagName === 'script') {
      assert(!('src' in a), 'Unexpected external script: ' + path);
      if (a.type === 'application/ld+json') jsonld.push(JSON.parse(text(n)));
      else scripts.push(text(n));
    }
    if (
      ['img', 'script', 'iframe', 'audio', 'video', 'source', 'embed', 'object'].includes(n.tagName)
    ) {
      for (const key of ['src', 'data', 'poster'])
        if (a[key])
          assert.equal(
            new URL(a[key], origin).origin,
            origin,
            'External runtime resource: ' + a[key],
          );
    }
    if (
      n.tagName === 'link' &&
      /^(stylesheet|preload|modulepreload|prefetch|preconnect|dns-prefetch|icon)$/.test(a.rel ?? '')
    )
      assert.equal(new URL(a.href, origin).origin, origin, 'External runtime link: ' + a.href);
  }
  for (const id of references) assert(ids.has(id), 'Missing ARIA IDREF: ' + path + ' ' + id);
  const h1 = unique('h1', () => true, 'one H1');
  let previousHeading = 0;
  for (const heading of all.filter((n) => /^h[1-6]$/.test(n.tagName))) {
    const level = Number(heading.tagName[1]);
    assert(text(heading).trim(), 'Empty heading: ' + path);
    assert(level <= previousHeading + 1, 'Skipped heading level: ' + path);
    previousHeading = level;
  }
  const title = text(unique('title', () => true, 'one title')).trim();
  const description = meta('description');
  assert(title && description && text(h1).trim(), 'Empty page text: ' + path);
  assert.equal(scripts.length, path === file('/404.html') ? 0 : 1, 'Script count: ' + path);
  const lang = attrs(unique('html', () => true, 'one html')).lang;
  const variants = all.filter((n) => classHas(n, 'note-variant')).map((n) => attrs(n).lang);
  const section = (name) =>
    one(
      all.filter((n) => classHas(n, name)),
      path + ': ' + name,
    );
  const prose = variants.length ? section('prose') : undefined;
  if (prose) checkContents(all, prose, lang, path);
  const metadataNodes = prose ? nodes(section('note-meta')) : [];
  const doc = {
    source,
    ids,
    links,
    languages,
    alternates,
    metadata,
    scripts,
    jsonld,
    title,
    description,
    h1: text(h1).trim(),
    lang,
    canonical: attrs(unique('link', (a) => a.rel === 'canonical', 'one canonical')).href,
    robots: meta('robots', true),
    refresh: meta('refresh', true),
    prose: prose?.sourceCodeLocation,
    noteList: all.find((n) => classHas(n, 'note-list'))?.sourceCodeLocation,
    variants,
    dates: metadataNodes.filter((n) => n.tagName === 'time').map((n) => attrs(n).datetime),
    policy: meta('content-security-policy'),
    policyIndex: all.findIndex((node) => attrs(node)['http-equiv'] === 'Content-Security-Policy'),
    firstResource: all.findIndex((node) => ['link', 'script', 'style'].includes(node.tagName)),
    referrer: meta('referrer'),
    inlineStyles: find('style').map(text),
    styleAttributes: all.flatMap((node) =>
      node.attrs.filter((attr) => attr.name === 'style').map((attr) => attr.value),
    ),
  };
  assert(
    !scripts.some((s) => s.includes('require(') || s.includes('typescript.js')),
    'Build runtime leak: ' + path,
  );
  assert(!source.includes('typescript.js'), 'Build compiler leak: ' + path);
  return doc;
}

function checkPreview(doc, locale) {
  const alt = locale === 'en' ? 'pheo.dev on a graphite background' : 'pheo.dev на графитовом фоне';
  for (const [key, val] of Object.entries({
    'og:image': canonical(preview),
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:image': canonical(preview),
    'twitter:image:alt': alt,
  }))
    assert.deepEqual(doc.metadata[key], [val], doc.canonical + ': ' + key);
  assert(
    !doc.links.some((link) => new URL(link, origin).pathname === preview),
    'Preview must not be loaded by page',
  );
}

// I01: artifact boundaries and source-of-truth consistency.
assert.equal(domain, 'pheo.dev');
assert.equal(read(file('/robots.txt')), read('public/robots.txt'));
assert(
  read(file('/robots.txt'))
    .split(/\r?\n/)
    .includes('Sitemap: ' + canonical('/sitemap.xml')),
);
for (const name of ['README.md', 'README.ru.md'])
  assert.equal(read(name).split('\n')[0], '# ' + domain);
const files = walk(root);
const suffixes = new Set([
  '.html',
  '.xml',
  '.svg',
  '.txt',
  '.css',
  '.png',
  '.webp',
  '.jpg',
  '.jpeg',
  '.ico',
  '.woff',
  '.woff2',
]);
for (const path of files) {
  assert(
    path === file('/version.json') || suffixes.has(extname(path).toLowerCase()),
    'Unexpected production artifact: ' + path,
  );
  if (['.html', '.xml', '.txt', '.css', '.svg'].includes(extname(path).toLowerCase())) {
    const source = read(path);
    assert(
      !/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/.test(
        source,
      ),
      'Credential-shaped content in artifact: ' + path,
    );
  }
  assert(
    !relative(root, path)
      .split(sep)
      .some((p) => ['node_modules', 'src', '.astro', 'tests'].includes(p) || p.startsWith('.')),
    'Unexpected artifact path: ' + path,
  );
}
assert.deepEqual(
  JSON.parse(read(file('/version.json'))),
  {
    sha: process.env.GITHUB_SHA ?? 'local',
  },
  'Build revision in version.json',
);
const png = readFileSync(file(preview));
assert.deepEqual(png, readFileSync('public' + preview));
assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(png.subarray(12, 16).toString(), 'IHDR');
assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
assert(png.length < 100_000);

// I02: independently derive exact route inventory from source frontmatter.
const expected = new Set(['/', '/404.html', '/notes/', '/en/', '/ru/', '/en/notes/', '/ru/notes/']);
const published = new Map();
for (const path of walk(resolve(repo, 'src/content/notes')).filter((p) => p.endsWith('.md'))) {
  const [slug, filename] = relative(resolve(repo, 'src/content/notes'), path).split(sep);
  const locale = filename.replace(/\.md$/, '');
  assert(locales.includes(locale));
  const frontmatter = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(read(path));
  assert(frontmatter, 'Missing frontmatter: ' + path);
  const doc = parseDocument(frontmatter[1], { schema: 'core', merge: true });
  assert.deepEqual(doc.errors, []);
  const data = doc.toJS();
  if (data.draft) continue;
  data.title = data.title.trim();
  data.description = data.description.trim();
  data.tags = (data.tags ?? []).map((tag) => tag.trim().normalize('NFC'));
  expected.add('/' + locale + '/notes/' + slug + '/');
  expected.add('/notes/' + slug + '/');
  (published.get(slug) ?? published.set(slug, []).get(slug)).push({ locale, data });
}
const pages = new Map(
  files
    .filter((p) => extname(p) === '.html')
    .map((p) => {
      const route =
        '/' +
        relative(root, p)
          .split(sep)
          .join('/')
          .replace(/index\.html$/, '');
      return [route, readPage(p)];
    }),
);
assert.deepEqual(new Set(pages.keys()), expected, 'Exact HTML inventory');

// I03: canonical/legacy/404 structure and references.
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
    assert(target && pages.has(target) && !pages.get(target).refresh, 'Invalid redirect: ' + route);
    assert.equal(doc.canonical, canonical(target));
    if (route === '/') checkPreview(doc, 'en');
    else assert(!Object.keys(doc.metadata).length && !Object.keys(doc.alternates).length);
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
  for (const id of anchors) assert(doc.ids.has(id), 'Lost historical anchor: ' + id);
  assert(![...doc.ids].some((id) => id.startsWith((locale === 'en' ? 'ru' : 'en') + '-')));
}

// I04: XML with namespace-aware parsing and exact published inventory.
const sm = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const sitemap = xmlTree(read(file('/sitemap.xml')));
assert.equal(sitemap.name, 'urlset');
assert.equal(sitemap.uri, sm);
const urls = children(sitemap, 'url', sm).map((node) => value(node, 'loc', sm));
const indexable = new Map(
  [...pages].filter(([, doc]) => !doc.refresh && doc.robots !== 'noindex,follow'),
);
assert.deepEqual(new Set(urls), new Set([...indexable.keys()].map(canonical)));
assert.equal(urls.length, indexable.size);
for (const locale of [null, ...locales]) {
  const prefix = locale ? '/' + locale : '';
  const feed = xmlTree(read(file(prefix + '/rss.xml')));
  assert.equal(feed.name, 'rss');
  const channel = child(feed, 'channel');
  if (locale) {
    assert.equal(value(channel, 'language'), locale);
    assert.equal(value(channel, 'link'), canonical(prefix + '/notes/'));
    assert.equal(
      child(channel, 'link', 'http://www.w3.org/2005/Atom').attrs.href,
      canonical(prefix + '/rss.xml'),
    );
  }
  const items = children(channel, 'item');
  const expectedItems = [...published].flatMap(([slug, versions]) => {
    const v = locale
      ? versions.find((v) => v.locale === locale)
      : versions.find((v) => !v.data.translated);
    if (!v) return [];
    return [
      {
        link: canonical('/' + v.locale + '/notes/' + slug + '/'),
        guid: canonical((locale ? '/' + locale : '') + '/notes/' + slug + '/'),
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
  if (!locale) {
    const historicalItem = items.find(
      (item) => value(item, 'guid') === canonical('/notes/laravel-queues/'),
    );
    assert(historicalItem, 'Missing historical RSS GUID');
    assert.equal(value(historicalItem, 'link'), canonical('/ru/notes/laravel-queues/'));
  }
}

// I05: static discovery metadata and JSON-LD.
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
  checkPreview(doc, locale);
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

// I06: measure every published page, including articles outside the Lighthouse sample.
for (const [route, doc] of indexable) {
  const home = route === '/' + doc.lang + '/';
  const content = home ? null : doc.variants.length ? doc.prose : doc.noteList;
  // Remove only the variable inner markup, retaining the exact emitted shell bytes.
  const shell = content
    ? doc.source.slice(0, content.startTag.endOffset) + doc.source.slice(content.endTag.startOffset)
    : doc.source;
  const htmlGzip = gzip(doc.source);
  const shellGzip = home ? htmlGzip : gzip(shell);
  const jsGzip = gzip(doc.scripts.join('\n'));
  const cssGzip = gzip(doc.inlineStyles.join('\n'));
  console.log(JSON.stringify({ route, htmlGzip, shellGzip, jsGzip, cssGzip }));
  assert(jsGzip <= 3 * 1024, 'JS budget: ' + route);
  assert(cssGzip <= 4 * 1024, 'CSS budget: ' + route);
  if (home) assert(htmlGzip <= 15 * 1024, 'HTML budget: ' + route);
  else assert(shellGzip <= 12 * 1024, 'HTML shell budget: ' + route);
}

// Count files once across the artifact, including metadata images and lazy assets.
const image = /\.(?:svg|png|webp|jpe?g|ico)$/i;
const assets = files.filter((path) => image.test(path) || /\.(?:css|woff2?)$/i.test(path));
let assetBytes = 0;
for (const path of assets) {
  const bytes = statSync(path).size;
  if (image.test(path)) {
    assert(bytes <= 256 * 1024, 'Image budget: ' + relative(root, path) + ' ' + bytes);
  }
  assetBytes += bytes;
}
console.log(JSON.stringify({ assetFiles: assets.length, assetBytes }));

// I07: the policy is in force before resources are parsed and authorizes exact inline bytes.
const hashes = (values) =>
  new Set(
    values.map((value) => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"),
  );
for (const [route, page] of pages) {
  assert(page.firstResource < 0 || page.policyIndex < page.firstResource, 'Late CSP: ' + route);
  assert.equal(page.referrer, 'no-referrer', 'Referrer policy: ' + route);
  const directives = new Map(
    page.policy.split('; ').map((item) => {
      const [name, ...sources] = item.split(' ');
      return [name, new Set(sources)];
    }),
  );
  assert.equal(directives.size, 9, 'Unexpected CSP directives: ' + route);
  assert.equal(page.policy.split('; ').length, directives.size, 'Repeated CSP directive: ' + route);
  for (const directive of [
    'default-src',
    'base-uri',
    'object-src',
    'form-action',
    'script-src-attr',
  ]) {
    assert.deepEqual(
      directives.get(directive),
      new Set(["'none'"]),
      'CSP ' + directive + ': ' + route,
    );
  }
  assert.deepEqual(directives.get('img-src'), new Set(["'self'"]));
  for (const [directive, values] of [
    ['script-src', page.scripts],
    ['style-src', page.inlineStyles],
    ['style-src-attr', page.styleAttributes],
  ]) {
    const expected = hashes(values);
    if (!expected.size) expected.add("'none'");
    else if (directive === 'style-src-attr') expected.add("'unsafe-hashes'");
    assert.deepEqual(
      directives.get(directive),
      expected,
      'CSP ' + directive + ' mismatch: ' + route,
    );
  }
}
console.log('PASS: I01–I07 artifact, routes, references, feeds, budgets, version and CSP');
