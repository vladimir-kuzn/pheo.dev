import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, extname, sep } from 'node:path';
import { parseDocument } from 'yaml';
import { readPage } from './artifact/html.mjs';
import { validateRoutes } from './artifact/routes.mjs';
import { validateFeeds } from './artifact/feeds.mjs';
import { validateSeo } from './artifact/seo.mjs';
import { validateBudgets } from './artifact/budgets.mjs';
import { validateSecurity } from './artifact/security.mjs';

const repo = process.cwd();
const root = resolve(process.env.TEST_DIST ?? 'dist');
const locales = ['en', 'ru'];
const domain = readFileSync('CNAME', 'utf8').trim();
const origin = 'https://' + domain;
const preview = '/assets/social-preview.png';
const read = (path) => readFileSync(path, 'utf8');
const file = (path) => resolve(root, '.' + path);
const canonical = (path) => origin + path;

function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    assert(!entry.isSymbolicLink(), 'Symlink in artifact: ' + entry.name);
    const target = resolve(path, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

// Artifact boundaries and source-of-truth consistency.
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

// Independently derive exact route inventory from source frontmatter.
const expected = new Set(['/', '/404.html', '/en/', '/ru/', '/en/notes/', '/ru/notes/']);
for (const dir of readdirSync(resolve(repo, 'src/content/projects'), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const slug = dir.name;
  for (const locale of locales) expected.add('/' + locale + '/projects/' + slug + '/');
}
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
      return [route, readPage(p, { route, origin, locales, notFoundPath: file('/404.html') })];
    }),
);
assert.deepEqual(new Set(pages.keys()), expected, 'Exact HTML inventory');

const relations = parseDocument(read('src/content/relations.yaml')).toJS();
for (const [project, slugs] of Object.entries(relations)) {
  for (const locale of locales) {
    const projectPath = `/${locale}/projects/${project}/`;
    const links = pages.get(projectPath).links;
    for (const slug of slugs) {
      const versions = published.get(slug);
      const version =
        versions?.find((v) => v.locale === locale) ?? versions?.find((v) => !v.data.translated);
      if (!version) {
        assert(
          !links.some((link) => link.endsWith('/notes/' + slug + '/')),
          'Draft linked: ' + slug,
        );
        continue;
      }
      const path = `/${version.locale}/notes/${slug}/`;
      assert(links.includes(path), projectPath + ' missing ' + path);
      if (version.locale === locale)
        assert(pages.get(path).links.includes(projectPath), path + ' missing ' + projectPath);
    }
  }
}

const indexable = new Map(
  [...pages].filter(([, doc]) => !doc.refresh && doc.robots !== 'noindex,follow'),
);

validateRoutes({ pages, locales, canonical, origin, preview, file, root });
validateFeeds({ files, file, read, locales, canonical, indexable, published });
validateSeo({ pages, indexable, locales, domain, canonical, preview, origin, read, published });
validateBudgets({ indexable, files, root });
validateSecurity(pages);
console.log('PASS: artifact, routes, references, feeds, budgets, version and CSP');
