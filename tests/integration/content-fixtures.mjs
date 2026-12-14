import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mode = process.argv[2];
assert(
  process.argv.length <= 3 && [undefined, '--browser', '--browser-only'].includes(mode),
  'Expected no arguments, --browser or --browser-only',
);
const repo = process.cwd();
const workspace = mkdtempSync(resolve(tmpdir(), 'pheo-content-fixtures-'));
const notes = resolve(workspace, 'src/content/notes');
const imagePath = '/assets/review%20figure.png';
const imageUrl = imagePath + '?version=1';
const svgPath = '/assets/diagram.svg';
const fluidSvgPath = '/assets/fluid-diagram.svg';
const generatedImageUrl = 'https://pheo.dev/generated/diagram.svg';

function run(script, args = []) {
  const result = spawnSync(process.execPath, [resolve(repo, script), ...args], {
    cwd: workspace,
    encoding: 'utf8',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TEST_DIST: resolve(workspace, 'dist') },
  });
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return { status: result.status, output: result.stdout + result.stderr };
}

function note(slug, locale, { draft = false, translated = false, updatedAt = null, body } = {}) {
  const dir = resolve(notes, slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    resolve(dir, locale + '.md'),
    `---
title: 'Synthetic & "quoted" <title>'
description: 'Synthetic & "quoted" <summary>'
publishedAt: 2024-02-29
${updatedAt ? 'updatedAt: ' + updatedAt + '\n' : ''}tags: [" Fixture ", "Cafe\u0301"]
draft: ${draft}
translated: ${translated}
---

${
  body ??
  `## Example

See [the first heading](#example).

See [the next heading](#example-1), [the published anchor](#${locale}-example-1),
[the page landmark](#main), [the non-ASCII heading](#caf%C3%A9),
[the locale-named heading](#${locale}-example)
and [the emoji heading](#heading-2).

## Example

A second heading and a footnote.[^citation]

## Café

## ${locale.toUpperCase()} Example

## 🚀

## Heading

## Heading-1

## 🌙

See [the authored target](#custom) and [the Russian heading](#%D0%BC%D0%B8%D1%80).

## Custom

<h3 id="custom">Authored</h3>

<h3 id="rate%25">Rate</h3>

## Мир

## Footnote label

<span aria-labelledby="custom main" aria-details="custom">Related</span>

[^citation]: Local reference.
`
}
`,
  );
}

async function checkImageLayout(artifact, article) {
  const { chromium } = await import('@playwright/test');
  const origin = 'http://127.0.0.1:4173';
  const pageUrl = origin + '/en/notes/fixture-image/';
  const figureUrl = origin + imageUrl;
  const browser = await chromium.launch();
  const { promise: imageResponse, resolve: releaseImage } = Promise.withResolvers();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url === pageUrl) return route.fulfill({ contentType: 'text/html', body: article });
      if (url === figureUrl) {
        await imageResponse;
        return route.fulfill({ path: resolve(artifact, 'assets/review figure.png') });
      }
      return route.abort();
    });

    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    const image = page.getByRole('img', { name: 'Example image' });
    const nextHeading = page.getByRole('heading', { name: 'After the image' });
    const before = await nextHeading.boundingBox();
    const imageBefore = await image.boundingBox();
    assert(before && imageBefore && imageBefore.height > 100 && imageBefore.width < 390);
    assert.equal(await image.evaluate((img) => img.naturalWidth), 0);
    releaseImage();
    await page.waitForLoadState('load');
    assert.equal(await image.evaluate((img) => img.naturalWidth), 1200);
    assert.deepEqual(await nextHeading.boundingBox(), before);
    assert.deepEqual(await image.boundingBox(), imageBefore);
    console.log('PASS: article reserves image space at 390px before the response');
  } finally {
    releaseImage();
    await browser.close();
  }
}

function writeDiagram(path, attributes) {
  writeFileSync(
    resolve(workspace, 'public' + path),
    `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect width="100%" height="100%"/></svg>`,
  );
}

async function checkScrollRegions(artifact) {
  const { chromium, firefox, webkit, expect } = await import('@playwright/test');
  const url = 'http://127.0.0.1:4173/en/notes/fixture-scroll/';
  const body = readFileSync(resolve(artifact, 'en/notes/fixture-scroll/index.html'));
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const javaScriptEnabled of [false, true]) {
        const page = await browser.newPage({
          javaScriptEnabled,
          viewport: { width: 320, height: 800 },
        });
        await page.route('**/*', (r) =>
          r.request().url() === url ? r.fulfill({ contentType: 'text/html', body }) : r.abort(),
        );
        await page.goto(url);
        const code = page.getByRole('group', { name: 'Code example 1' });
        const table = page.getByRole('group', { name: 'Table 1' });
        await expect(table.getByRole('table')).toHaveCSS('display', 'table');
        await expect(table.getByRole('columnheader')).toHaveCount(12);
        await expect(table.getByRole('cell')).toHaveCount(12);
        await page.getByRole('link', { name: 'Start here' }).focus();
        for (const region of [code, table]) {
          await page.keyboard.press('Tab');
          await expect(region).toBeFocused();
          await expect(region).toHaveCSS('outline-style', 'solid');
          await page.keyboard.down('ArrowRight');
          const label = await region.getAttribute('aria-label');
          await expect
            .poll(() => region.evaluate((n) => n.scrollLeft), {
              message: engine.name() + ' JS=' + javaScriptEnabled + ' scroll ' + label,
            })
            .toBeGreaterThan(0);
          await page.keyboard.up('ArrowRight');
          assert.equal(await page.evaluate(() => globalThis.scrollX), 0);
        }
        if (javaScriptEnabled) {
          await page.setViewportSize({ width: 1280, height: 800 });
          for (const region of [code, table]) {
            await expect(region).not.toHaveAttribute('tabindex');
            assert(await region.evaluate((n) => n.scrollWidth <= n.clientWidth));
          }
          await page.setViewportSize({ width: 320, height: 800 });
          for (const region of [code, table]) await expect(region).toHaveAttribute('tabindex', '0');
        }
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
  console.log(
    'PASS: keyboard scrolling and native table roles in three engines, with and without JS',
  );
}

async function checkMarkdownDiagnostics() {
  const { default: config } = await import(pathToFileURL(resolve(workspace, 'astro.config.mjs')));
  const renderer = await config.markdown.processor.createRenderer({ syntaxHighlight: false });
  const fileURL = pathToFileURL(resolve(notes, 'fixture-diagram/en.md'));
  const render = (source) => renderer.render(source, { fileURL });
  await assert.rejects(
    render('<p id="same">One</p>\n\n<p id="same">Two</p>'),
    /Duplicate ID "same".*fixture-diagram\/en\.md/,
  );

  for (const [source, reason] of [
    ['<p id="">Empty</p>', /Invalid ID ""/],
    ['<h2 id="two words">Title</h2>', /Invalid ID "two words"/],
    ['<img alt="Diagram">', /Missing image source/],
    ['<img src="/assets/diagram.svg">', /requires descriptive alt/],
    ['![ ](/assets/diagram.svg)', /requires descriptive alt/],
    ['<img src="/assets/diagram.svg" alt="  ">', /requires descriptive alt/],
  ]) {
    await assert.rejects(render(source), (error) => {
      assert.match(error.message, reason);
      assert.match(error.message, /fixture-diagram\/en\.md/);
      return true;
    });
  }

  const linked = '/assets/linked.svg';
  symlinkSync(resolve(workspace, 'public' + svgPath), resolve(workspace, 'public' + linked));
  assert.match((await render(`![Linked](${linked})`)).code, /width="960" height="540"/);
  const outside = '/assets/outside.svg';
  symlinkSync(
    resolve(notes, 'fixture-diagram/relative.svg'),
    resolve(workspace, 'public' + outside),
  );
  for (const [source, url, reason] of [
    ['![Invalid](/assets/bad%FF.png)', '/assets/bad%FF.png', 'URI malformed'],
    ['![Invalid][img]\n\n[img]: /assets/bad%FF.png', '/assets/bad%FF.png', 'URI malformed'],
    ['![Invalid](/assets%2Fdiagram.svg)', '/assets%2Fdiagram.svg', 'Encoded path separator'],
    ['![Invalid](/assets%5Cdiagram.svg)', '/assets%5Cdiagram.svg', 'Encoded path separator'],
    [`<img alt="Outside" width="1" height="1" src="${outside}">`, outside, 'outside public/'],
  ]) {
    await assert.rejects(render(source), (error) => {
      assert(error.message.includes(url), error.message);
      assert(error.message.includes('fixture-diagram/en.md'), error.message);
      assert(error.message.includes(reason), error.message);
      return true;
    });
  }
  const normalized = await render('![Diagram](https://pheo.dev/notes/../assets/diagram.svg)');
  assert.match(normalized.code, /width="960" height="540"/);
  const remote = await render('![Remote](https://example.invalid/assets/diagram.svg)');
  assert.doesNotMatch(remote.code, /\b(?:width|height)=/);
}

async function checkFixtures() {
  for (const file of [
    'src',
    'public',
    'astro.config.mjs',
    'package.json',
    'tsconfig.json',
    'CNAME',
    'README.md',
    'README.ru.md',
  ]) {
    cpSync(resolve(repo, file), resolve(workspace, file), { recursive: true });
  }
  symlinkSync(resolve(repo, 'node_modules'), resolve(workspace, 'node_modules'), 'dir');

  note('fixture-en-only', 'en');
  note('fixture-ru-only', 'ru');
  note('fixture-draft-translation', 'en');
  note('fixture-draft-translation', 'ru', { draft: true, translated: true });
  note('fixture-all-draft', 'ru', { draft: true });
  note('fixture-scroll', 'en', {
    body: [
      '[Start here](#main)',
      '~~~text\n' + '1234567890'.repeat(7) + '\n~~~',
      ['| Col '.repeat(12) + '|', '| --- '.repeat(12) + '|', '| 100 '.repeat(12) + '|'].join('\n'),
    ].join('\n\n'),
  });
  cpSync(
    resolve(workspace, 'public/assets/social-preview.png'),
    resolve(workspace, 'public/assets/review figure.png'),
  );
  note('fixture-image', 'en', {
    body: `## Start\n\n![Example image](${imageUrl})\n\n## After the image\n\nMore text.\n`,
  });
  writeDiagram(svgPath, 'viewBox="0 0 640 480"');
  writeDiagram(fluidSvgPath, 'width="100%" height="100%"');
  const generatedPages = resolve(workspace, 'src/pages/generated');
  mkdirSync(generatedPages);
  writeFileSync(
    resolve(generatedPages, 'diagram.svg.ts'),
    `export const GET = () => new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><rect width="100%" height="100%"/></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } },
    );\n`,
  );
  const lintDecoration = (label) => {
    note('fixture-decoration', 'en', {
      body: `![${label}](/assets/diagram.svg)\n\n![Diagram](/assets/diagram.svg)`,
    });
    return run('node_modules/.bin/markdownlint', [
      '--config',
      resolve(repo, '.markdownlint.json'),
      'src/content/notes/fixture-decoration/en.md',
    ]);
  };
  const unlabeled = lintDecoration('');
  assert.notEqual(unlabeled.status, 0);
  assert.match(unlabeled.output, /MD045/);
  const linted = lintDecoration('<!-- decorative -->');
  assert.equal(linted.status, 0, linted.output);
  note('fixture-outline', 'en', {
    updatedAt: '2024-03-01',
    body: [
      '## A & **B** `inline` [Link](#main)',
      '### Résumé',
      '#### Detail',
      '##### Example',
      '![](/assets/diagram.svg)',
      '<time datetime="2000-01-01">A historical date</time>',
      '<table><tr><th id="region">Region</th><th id="year">Year</th></tr>' +
        '<tr><td headers="region">North</td><td headers="year">2026</td></tr></table>',
      '[Other article](/ru/notes/laravel-queues/#ru-основные-компоненты)',
    ].join('\n\n'),
  });
  note('fixture-diagram', 'en', {
    body:
      `![Public diagram](${svgPath})\n\n![Relative diagram](./relative.svg)\n\n` +
      `![Fluid diagram](${fluidSvgPath})\n\n` +
      `![Generated diagram](${generatedImageUrl})\n`,
  });
  cpSync(resolve(workspace, 'public' + svgPath), resolve(notes, 'fixture-diagram/relative.svg'));
  const code = 'word '.repeat(450);
  const shortFence = '`'.repeat(3);
  const backticks = '`'.repeat(4);
  note('fixture-reading', 'en', {
    body:
      'word '.repeat(201) +
      `\n\n~~~text\n${code}\n~~~\n\n> ~~~text\n> ${code}\n> ~~~\n\n` +
      `${backticks}text\n${code}\n${shortFence}\n${code}\n${backticks}\n\n` +
      `    ${code}\n\n~~~text\n${code}\n`,
  });

  const built = run('node_modules/.bin/astro', ['build']);
  assert.equal(built.status, 0, built.output);
  const validated = run('tests/integration/artifact.mjs');
  assert.equal(validated.status, 0, validated.output);
  for (const locale of ['en', 'ru']) {
    const article = readFileSync(
      resolve(workspace, 'dist', locale, 'notes', 'fixture-' + locale + '-only', 'index.html'),
      'utf8',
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
      assert(article.includes('href="#' + fragment + '">' + label + '</a>'), label);
    }
    assert(article.includes('<h2 id="' + locale + '-example">Example</h2>'));
    assert(
      article.includes(
        '<h2 id="' + locale + '-' + locale + '-example">' + locale.toUpperCase() + ' Example</h2>',
      ),
    );
    const toc = article.match(/<nav class="note-toc".*?<\/nav>/s)?.[0];
    assert(toc);
    assert(article.includes('aria-labelledby="' + locale + '-custom main"'));
    assert(article.includes('aria-details="' + locale + '-custom"'));
    assert(article.includes('aria-describedby="' + locale + '-footnote-label"'));
    for (const [id, label] of [
      [locale + '-heading-2', '🚀'],
      [locale + '-heading', 'Heading'],
      [locale + '-heading-1', 'Heading-1'],
      [locale + '--1', '🌙'],
      [locale + '-custom-1', 'Custom'],
      [locale + '-мир', 'Мир'],
      [locale + '-footnote-label-1', 'Footnote label'],
    ]) {
      assert(toc.includes('href="#' + id + '">' + label + '</a>'), label);
      assert(article.includes('<h2 id="' + id + '">' + label + '</h2>'), label);
    }
    assert(article.includes('<h3 id="' + locale + '-custom">Authored</h3>'));
    assert(toc.includes('href="#' + locale + '-custom">Authored</a>'));
    assert(toc.includes('href="#' + locale + '-rate%2525">Rate</a>'));
  }

  const artifact = resolve(workspace, 'dist');
  const decoration = readFileSync(
    resolve(artifact, 'en/notes/fixture-decoration/index.html'),
    'utf8',
  );
  assert.match(decoration, /<img [^>]*alt=""/);
  assert.match(decoration, /<img [^>]*alt="Diagram"/);
  assert.doesNotMatch(decoration, /decorative/);
  const outline = readFileSync(resolve(artifact, 'en/notes/fixture-outline/index.html'), 'utf8');
  assert.match(outline, /<img [^>]*alt=""/);
  assert.match(outline, /<td headers="en-region">North/);
  assert.match(outline, /<td headers="en-year">2026/);
  assert.match(outline, /<time datetime="2024-03-01">/);
  const imageArticle = readFileSync(resolve(artifact, 'en/notes/fixture-image/index.html'), 'utf8');
  const image = imageArticle.match(/<img [^>]+>/)?.[0];
  assert(image);
  assert(image.includes('src="' + imageUrl + '"'));
  assert(image.includes('alt="Example image"'));
  assert(image.includes('width="1200"'));
  assert(image.includes('height="630"'));
  assert.match(imageArticle, /· 1 min read/);
  const readingArticle = readFileSync(
    resolve(artifact, 'en/notes/fixture-reading/index.html'),
    'utf8',
  );
  assert.match(readingArticle, /· 2 min read/);
  if (mode === '--browser' || mode === '--browser-only') {
    await checkImageLayout(artifact, imageArticle);
    await checkScrollRegions(artifact);
    // The required static gate already ran the rebuild and rejection cases.
    if (mode === '--browser-only') return;
  }

  const diagramArticle = resolve(artifact, 'en/notes/fixture-diagram/index.html');
  const initialDiagrams = readFileSync(diagramArticle, 'utf8').match(/<img [^>]+>/g);
  assert.equal(initialDiagrams?.length, 4);
  for (const diagram of initialDiagrams.slice(0, 2)) {
    assert(diagram.includes('width="640"'));
    assert(diagram.includes('height="480"'));
  }
  const undimensionedImages = [
    [fluidSvgPath, 'Fluid diagram'],
    [generatedImageUrl, 'Generated diagram'],
  ];
  for (const [index, [src, alt]] of undimensionedImages.entries()) {
    const diagram = initialDiagrams[index + 2];
    assert(diagram.includes('src="' + src + '"'));
    assert(diagram.includes('alt="' + alt + '"'));
    assert.doesNotMatch(diagram, /\b(?:width|height)=/);
  }
  assert.equal(
    readFileSync(resolve(artifact, 'generated/diagram.svg'), 'utf8'),
    readFileSync(resolve(artifact, 'assets/diagram.svg'), 'utf8'),
  );
  writeDiagram(svgPath, 'viewBox="10,  20, 960, 540"');
  const rebuilt = run('node_modules/.bin/astro', ['build']);
  assert.equal(rebuilt.status, 0, rebuilt.output);
  const updatedDiagram = readFileSync(diagramArticle, 'utf8').match(/<img [^>]+>/)?.[0];
  assert(updatedDiagram);
  assert(updatedDiagram.includes('src="' + svgPath + '"'));
  assert(updatedDiagram.includes('width="960"'));
  assert(updatedDiagram.includes('height="540"'));
  assert(
    readFileSync(resolve(artifact, 'assets/diagram.svg'), 'utf8').includes(
      'viewBox="10,  20, 960, 540"',
    ),
  );

  rmSync(resolve(artifact, 'assets/review figure.png'));
  const missing = run('tests/integration/artifact.mjs');
  assert.notEqual(missing.status, 0, missing.output);
  assert(
    missing.output.includes('Missing link: /en/notes/fixture-image/ ' + imageUrl),
    missing.output,
  );

  note('fixture-script', 'en', { body: '<script>void 0</script>' });
  const unapproved = run('node_modules/.bin/astro', ['build']);
  assert.notEqual(unapproved.status, 0, unapproved.output);
  assert.match(
    unapproved.output,
    /CSP \/en\/notes\/fixture-script\/: Unexpected script attributes or placement/,
  );
  rmSync(resolve(notes, 'fixture-script'), { recursive: true });

  note('fixture-scheme', 'en', { body: '[Not a web page](data:,text)' });
  const scheme = run('node_modules/.bin/astro', ['build']);
  assert.notEqual(scheme.status, 0, scheme.output);
  assert.match(scheme.output, /CSP \/en\/notes\/fixture-scheme\/: Unsupported navigation URL/);
  rmSync(resolve(notes, 'fixture-scheme'), { recursive: true });

  note('fixture-ambiguous', 'en');
  note('fixture-ambiguous', 'ru');
  const rejected = run('node_modules/.bin/astro', ['build']);
  assert.notEqual(rejected.status, 0, rejected.output);
  assert.match(rejected.output, /Note fixture-ambiguous must have exactly one published original/);

  await checkMarkdownDiagnostics();
  console.log('PASS: isolated locales, drafts, escaping, anchors, images and reading time');
}

try {
  await checkFixtures();
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
