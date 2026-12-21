import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'parse5';
import { decodeLink, one } from './helpers.mjs';
import { nodes, text, attrs, classHas } from '../../support/html.mjs';

function containingTable(cell) {
  let parent = cell.parentNode;
  while (parent && parent.tagName !== 'table') parent = parent.parentNode;
  return parent;
}

function checkContents(all, prose, path) {
  const headings = nodes(prose).filter((node) => /^h[1-6]$/.test(node.tagName));
  // The navigation heading must not mask a missing H2 in the article itself.
  if (headings.length) assert.equal(headings[0].tagName, 'h2', 'Article must start at H2: ' + path);
  for (const heading of headings) {
    assert.match(
      attrs(heading).id ?? '',
      /^(?!(?:en|ru)-)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
      'Invalid heading anchor: ' + path,
    );
    assert.doesNotMatch(text(heading), /\{#[^}]+\}$/, 'Visible heading marker: ' + path);
  }

  const toc = all.filter((node) => node.tagName === 'nav' && classHas(node, 'note-toc'));
  assert.equal(toc.length, headings.length >= 4 ? 1 : 0, 'Table of contents count: ' + path);
  const anchors = new Set(headings.map((node) => attrs(node).id));
  if (!toc.length) return anchors;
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
  return anchors;
}

function validateStructure(all, path, origin) {
  const ids = new Set();
  const references = [];
  const headers = new Map(
    all
      .filter((node) => node.tagName === 'th' && 'id' in attrs(node))
      .map((node) => [attrs(node).id, node]),
  );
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
  return ids;
}

function validateHeadings(all, path) {
  let previousHeading = 0;
  for (const heading of all.filter((n) => /^h[1-6]$/.test(n.tagName))) {
    const level = Number(heading.tagName[1]);
    assert(text(heading).trim(), 'Empty heading: ' + path);
    assert(level <= previousHeading + 1, 'Skipped heading level: ' + path);
    previousHeading = level;
  }
}

function extractReferences(all, path, locales) {
  const links = [];
  const languages = [];
  const alternates = {};
  const metadata = {};
  const scripts = [];
  const jsonld = [];
  for (const n of all) {
    const a = attrs(n);
    for (const key of Object.keys(a)) if (['href', 'src'].includes(key)) links.push(a[key]);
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
  }
  return { links, languages, alternates, metadata, scripts, jsonld };
}

export function readPage(path, { route, origin, locales, notFoundPath }) {
  const source = readFileSync(path, 'utf8');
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
  const ids = validateStructure(all, path, origin);
  const { links, languages, alternates, metadata, scripts, jsonld } = extractReferences(
    all,
    path,
    locales,
  );
  const h1 = unique('h1', () => true, 'one H1');
  validateHeadings(all, path);
  const title = text(unique('title', () => true, 'one title')).trim();
  const description = meta('description');
  assert(title && description && text(h1).trim(), 'Empty page text: ' + path);
  assert.equal(scripts.length, path === notFoundPath ? 0 : 1, 'Script count: ' + path);
  const lang = attrs(unique('html', () => true, 'one html')).lang;
  const variants = all.filter((n) => classHas(n, 'note-variant')).map((n) => attrs(n).lang);
  const section = (name) =>
    one(
      all.filter((n) => classHas(n, name)),
      path + ': ' + name,
    );
  const prose =
    variants.length || route.startsWith('/' + lang + '/projects/') ? section('prose') : undefined;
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
    headingIds: prose ? checkContents(all, prose, path) : undefined,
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
