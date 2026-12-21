import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  globSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const source = resolve(process.env.TEST_DIST ?? 'dist');
const workspace = mkdtempSync(join(tmpdir(), 'pheo-mutations-'));
const home = 'en/index.html';
const project = 'en/projects/pheo-dev/index.html';
const note = 'en/notes/markdown-playground/index.html';

function change(root, path, expression, replacement) {
  const target = join(root, path);
  const before = readFileSync(target, 'utf8');
  assert(expression.test(before), 'Mutation target not found: ' + path + ' ' + expression);
  const after = before.replace(expression, replacement);
  assert.notEqual(after, before, 'Mutation made no change');
  writeFileSync(target, after);
}

function check(root) {
  const result = spawnSync(process.execPath, ['tests/integration/artifact.mjs'], {
    env: { ...process.env, TEST_DIST: root },
    encoding: 'utf8',
    timeout: 30_000,
    maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return { status: result.status, output: result.stdout + result.stderr };
}

// Deliberately mutate copies of the accepted artifact, never dist or source.
// Match the expected diagnostic so an unrelated failure cannot kill a mutant.
const noise = Array.from({ length: 400 }, (_, index) =>
  createHash('sha256')
    .update('budget-noise-' + index)
    .digest('hex'),
).join('');
const cases = [
  [
    'wrong build revision',
    /Build revision in version.json/,
    (root) => writeFileSync(join(root, 'version.json'), '{"sha":"different"}'),
  ],
  [
    'mismatched CSP hash',
    /CSP style-src mismatch/,
    (root) => change(root, home, /<\/style>/, 'h1{color:#e50045}</style>'),
  ],
  [
    'JSON-LD granted execution permission',
    /CSP script-src mismatch/,
    (root) => {
      const data = readFileSync(join(root, home), 'utf8').match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i,
      );
      assert(data);
      const hash = createHash('sha256').update(data[1]).digest('base64');
      change(root, home, /script-src /, "$&'sha256-" + hash + "' ");
    },
  ],
  [
    'unexpected artifact',
    /Unexpected production artifact/,
    (root) => {
      writeFileSync(join(root, 'unexpected.env'), 'fixture');
    },
  ],
  [
    'credential-shaped content',
    /Credential-shaped content/,
    (root) => {
      writeFileSync(join(root, 'fixture.txt'), '-----BEGIN ' + 'PRIVATE KEY-----');
    },
  ],
  [
    'false route',
    /Exact HTML inventory/,
    (root) => {
      cpSync(join(root, home), join(root, 'unexpected.html'));
    },
  ],
  [
    'duplicate ID',
    /Duplicate ID/,
    (root) => {
      change(root, home, /<\/body>/, '<div id="main"></div></body>');
    },
  ],
  [
    'invalid ARIA reference',
    /Missing ARIA IDREF/,
    (root) => {
      change(
        root,
        home,
        /<\/body>/,
        '<span aria-describedby="missing-fixture-target">Fixture</span></body>',
      );
    },
  ],
  [
    'empty heading',
    /Empty heading/,
    (root) => change(root, note, /<\/body>/, '<h2 id="en-heading"></h2></body>'),
  ],
  [
    'invalid heading hierarchy',
    /Skipped heading level/,
    (root) => {
      change(root, home, /<\/body>/, '<h6>Fixture heading</h6></body>');
    },
  ],
  [
    'navigation heading hides initial H3',
    /Article must start at H2/,
    (root) =>
      change(
        root,
        note,
        /<h2 id="typography">Text and typography<\/h2>/,
        '<h3 id="typography">Text and typography</h3>',
      ),
  ],
  [
    'contents link points at another existing heading',
    /Table of contents mismatch/,
    (root) => change(root, note, /href="#typography"/, 'href="#text-example"'),
  ],
  [
    'numeric anchor outside the contents list',
    /Invalid heading anchor/,
    (root) => change(root, note, /id="level-4"/, 'id="5"'),
  ],
  [
    'translation has a different heading anchor',
    /Translation anchors differ/,
    (root) => change(root, note, /id="level-6"/, 'id="different"'),
  ],
  [
    'wrong contents label',
    /Table of contents mismatch/,
    (root) => change(root, note, /href="#typography">/, '$&Other '),
  ],
  [
    'missing table of contents',
    /Table of contents count/,
    (root) => change(root, note, /<nav class="note-toc"/, '<nav class="missing"'),
  ],
  [
    'table header points to another table',
    /Invalid table header/,
    (root) =>
      change(
        root,
        note,
        /<div class="prose">/,
        '$&<table><tr><th id="en-col">Col</th></tr></table><table><tr><td headers="en-col">1</td></tr></table>',
      ),
  ],
  [
    'malformed internal fragment',
    /Malformed URL encoding: \/en\/notes\/markdown-playground\/ #bad%FF/,
    (root) => change(root, note, /<\/body>/, '<a href="#bad%FF">Broken</a></body>'),
  ],
  [
    'canonical page hidden from search',
    /Indexing blocked:/,
    (root) => change(root, home, /<title>/, '<meta name="Robots" content="NOINDEX"><title>'),
  ],
  [
    'localized author identity',
    /Person ID:/,
    (root) => change(root, note, /#person"/, '#en-person"'),
  ],
  [
    'profile points to a different website',
    /Profile website:/,
    (root) => change(root, home, /"isPartOf":\{"@id":"[^"]+"/, '"isPartOf":{"@id":"#other"'),
  ],
  [
    'duplicate website hidden by type lookup',
    /Duplicate JSON-LD type:/,
    (root) => change(root, home, /"@graph":\[/, '$&{"@type":"WebSite"},'),
  ],
  [
    'consistent HTML dates disagree with frontmatter',
    /Article dates:/,
    (root) => change(root, note, /1900-01-01/g, '1900-01-02'),
  ],
  [
    'feed heading drifts from its source',
    /Feed identity:/,
    (root) => change(root, 'en/rss.xml', /<item><title>/, '$&Other '),
  ],
  [
    'missing fragment',
    /Broken fragment/,
    (root) => {
      change(root, note, /<\/body>/, '<a href="#missing-fixture-target">Fixture</a></body>');
    },
  ],
  [
    'wrong canonical',
    /Canonical mismatch/,
    (root) => {
      change(
        root,
        home,
        /(<link[^>]*rel="canonical"[^>]*href=")https:\/\/pheo\.dev\/en\/(")/,
        '$1https://pheo.dev/ru/$2',
      );
    },
  ],
  [
    'wrong alternate',
    /hreflang:/,
    (root) => {
      change(
        root,
        home,
        /(<link[^>]*hreflang="ru"[^>]*href=")https:\/\/pheo\.dev\/ru\/(")/,
        '$1https://pheo.dev/ru/notes/$2',
      );
    },
  ],
  [
    'external runtime image',
    /External runtime resource/,
    (root) => {
      change(
        root,
        home,
        /<\/body>/,
        '<img src="https://example.invalid/mutation.png" alt="Fixture"></body>',
      );
    },
  ],
  [
    'inline event handler',
    /Inline event handler/,
    (root) => {
      change(root, home, /<\/body>/, '<button onclick="void 0">Fixture</button></body>');
    },
  ],
  [
    'malformed XML',
    /unexpected close tag|unmatched closing tag|unclosed tag/i,
    (root) => {
      change(root, 'sitemap.xml', /<\/urlset>/, '</broken>');
    },
  ],
  [
    'missing no-JS fallback',
    /Invalid redirect:/,
    (root) => {
      change(root, 'index.html', /<noscript>[\s\S]*?<\/noscript>/, '');
    },
  ],
  [
    'wrong theme palette',
    /Theme palette: \/en\/ --theme-bg-light/,
    (root) => change(root, home, /--theme-bg-light:#ffffff/, '--theme-bg-light:#fafafa'),
  ],
  [
    'locale negotiation on an explicit route',
    /Unexpected locale negotiation: \/en\//,
    (root) => change(root, home, /<script>/i, '$&void navigator.languages;'),
  ],
  [
    'missing root redirect',
    /Missing root redirect: \//,
    (root) => change(root, 'index.html', /location\.replace\(/, 'void('),
  ],
  [
    'extra inline script',
    /Script count:/,
    (root) => {
      change(root, home, /<\/body>/, '<script>void 0</script></body>');
    },
  ],
  [
    'JS budget',
    /JS budget:/,
    (root) => {
      change(root, home, /(<script>[\s\S]*?)(<\/script>)/i, '$1/*' + noise.slice(0, 9000) + '*/$2');
    },
  ],
  [
    'article CSS budget',
    /CSS budget: \/en\/notes\/markdown-playground\//,
    (root) => change(root, note, /<\/style>/, '/*' + noise + '*/</style>'),
  ],
  [
    'archive JS budget',
    /JS budget: \/en\/notes\//,
    (root) => change(root, 'en/notes/index.html', /<script>/i, '$&/*' + noise + '*/'),
  ],
  ...[note, project, 'en/notes/index.html'].map((path) => [
    'shell budget ' + path,
    /HTML shell budget:/,
    (root) => change(root, path, /<\/body>/, '<!--' + noise + '--></body>'),
  ]),
  ...[
    '/assets/social-preview.png',
    '../laravel-queues/social-preview.png?v=1',
    './social-preview.png',
  ].map((src) => [
    'preview embedded in article: ' + src,
    /Preview must not be loaded by page: \/en\/notes\/markdown-playground\//,
    (root) =>
      change(
        root,
        note,
        /<\/article>/,
        '<img src="' + src + '" alt="Preview" width="1200" height="630">$&',
      ),
  ]),
  [
    'preview from another article in the same language',
    /Preview does not match page: \/en\/notes\/laravel-queues\//,
    (root) =>
      cpSync(
        join(root, 'en/notes/markdown-playground/social-preview.png'),
        join(root, 'en/notes/laravel-queues/social-preview.png'),
      ),
  ],
  [
    'swapped English and Russian previews',
    /Preview does not match page:/,
    (root) => {
      for (const path of globSync('*/*/social-preview.png', { cwd: join(source, 'en') })) {
        if (!existsSync(join(source, 'ru', path))) continue;
        cpSync(join(source, 'en', path), join(root, 'ru', path));
        cpSync(join(source, 'ru', path), join(root, 'en', path));
      }
    },
  ],
  [
    'truncated preview with intact PNG header',
    /Cannot decode preview: .*freshcraft.*social-preview.png/,
    (root) => truncateSync(join(root, 'en/projects/freshcraft/social-preview.png'), 33),
  ],
  [
    'preview without text',
    /Missing preview title: \/en\/notes\/markdown-playground\//,
    (root) =>
      cpSync(
        'src/build/social-preview-background.png',
        join(root, 'en/notes/markdown-playground/social-preview.png'),
      ),
  ],
  [
    'English label on Russian project preview',
    /Untranslated preview label: \/ru\/projects\/pheo-dev\//,
    (root) =>
      cpSync(
        join(root, 'en/projects/pheo-dev/social-preview.png'),
        join(root, 'ru/projects/pheo-dev/social-preview.png'),
      ),
  ],
  [
    'localized preview budget',
    /Image budget: en\/projects\/pheo-dev\/social-preview.png/,
    (root) =>
      writeFileSync(
        join(root, 'en/projects/pheo-dev/social-preview.png'),
        Buffer.alloc(256 * 1024 + 1),
      ),
  ],
  [
    'image budget',
    /Image budget: large.png/,
    (root) => writeFileSync(join(root, 'large.png'), Buffer.alloc(256 * 1024 + 1)),
  ],
  [
    'HTML budget',
    /HTML budget:/,
    (root) => {
      change(root, home, /<\/body>/, '<!--' + noise + '--></body>');
    },
  ],
];

try {
  const baseline = check(source);
  assert.equal(baseline.status, 0, baseline.output);
  for (const [name, diagnostic, mutate] of cases) {
    const copy = join(workspace, 'dist');
    try {
      cpSync(source, copy, { recursive: true });
      mutate(copy);
      const result = check(copy);
      assert.notEqual(result.status, 0, 'Survived mutation: ' + name);
      assert.match(
        result.output,
        diagnostic,
        'Wrong failure for mutation: ' + name + '\n' + result.output,
      );
      console.log('PASS mutation: ' + name);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }
  // The same bytes must remain permissible inside the article or the growing archive.
  const expanded = join(workspace, 'expanded');
  cpSync(source, expanded, { recursive: true });
  for (const path of [note, project])
    change(expanded, path, /<div class="prose">/, '$&<p>' + noise + '</p>');
  change(expanded, 'en/notes/index.html', /<div class="note-list">/, '$&<p>' + noise + '</p>');
  const accepted = check(expanded);
  assert.equal(accepted.status, 0, accepted.output);

  const final = check(source);
  assert.equal(final.status, 0, final.output);
  console.log(
    'PASS: ' + cases.length + ' isolated artifact mutations rejected; baseline still passes',
  );
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
