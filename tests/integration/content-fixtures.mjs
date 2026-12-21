import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyProject, createWorkspace, removeWorkspace, runNode } from '../support/workspace.mjs';
import { checkImageLayout, checkScrollRegions } from './content/browser.mjs';
import { articleImages, checkAnchors, checkRenderedContent } from './content/assertions.mjs';

const mode = process.argv[2];
assert(
  process.argv.length <= 3 && [undefined, '--browser'].includes(mode),
  'Expected no arguments or --browser',
);
const repo = process.cwd();
const workspace = createWorkspace('pheo-content-fixtures');
const notes = resolve(workspace, 'src/content/notes');
const imagePath = '/assets/review%20figure.png';
const imageUrl = imagePath + '?version=1';
const svgPath = '/assets/diagram.svg';
const fluidSvgPath = '/assets/fluid-diagram.svg';
const generatedImageUrl = 'https://pheo.dev/generated/diagram.svg';

function run(script, args = []) {
  return runNode(resolve(repo, script), args, {
    cwd: workspace,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TEST_DIST: resolve(workspace, 'dist') },
  });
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
  `## Example {#first}

See [the first heading](#first), [the next heading](#second),
[the page landmark](#main) and [the emoji heading](#rocket).

## Example {#second}

A second heading and a footnote.[^citation]

## Café {#coffee}

## 🚀 {#rocket}

See [the authored target](#custom) and [the Russian heading](#world).

<h3 id="custom">Authored</h3>

## Мир {#world}

## Main {#overview}

<span aria-labelledby="custom main" aria-details="custom">Related</span>

[^citation]: Local reference.
`
}
`,
  );
}

function writeDiagram(path, attributes) {
  writeFileSync(
    resolve(workspace, 'public' + path),
    `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect width="100%" height="100%"/></svg>`,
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
    ['## Missing', /Expected .*anchor.*Missing/],
    ['## Two {#first} {#second}', /Multiple anchors/],
    ['## Bad {#1}', /Invalid heading anchor/],
    ['## Bad {#ru-example}', /Invalid heading anchor/],
    ['## Bad {#Mixed_Case}', /Invalid heading anchor/],
    ['## Bad {#пример}', /Invalid heading anchor/],
    ['## One {#same}\n\n## Two {#same}', /Duplicate ID "same"/],
    ['## One {#same}\n\n<span id="same">Two</span>', /Duplicate ID "same"/],
    ['## Example {#footnote-label}\n\nA.[^a]\n\n[^a]: Note', /Duplicate ID "footnote-label"/],
    ['<span id="main">Page</span>', /Duplicate ID "main"/],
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

  const boundary = await render('## **Example** {#reading-time}\n\n' + 'word '.repeat(199));
  assert.equal(boundary.metadata.frontmatter.readingMinutes, 1);
  assert.match(boundary.code, /<h2 id="reading-time"><strong>Example<\/strong><\/h2>/);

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
  const normalized = await render('![Diagram](https://pheo.dev/en/../assets/diagram.svg)');
  assert.match(normalized.code, /width="960" height="540"/);
  const remote = await render('![Remote](https://example.invalid/assets/diagram.svg)');
  assert.doesNotMatch(remote.code, /\b(?:width|height)=/);
}

async function checkFixtures() {
  copyProject(repo, workspace, ['README.md', 'README.ru.md']);

  writeFileSync(
    resolve(workspace, 'src/content/relations.yaml'),
    'freshcraft: [fixture-en-only, fixture-draft-translation, fixture-all-draft]\npheo-dev: [fixture-en-only, fixture-ru-only]\n',
  );
  const projectSource = resolve(workspace, 'src/content/projects/pheo-dev/en.md');
  const original = readFileSync(projectSource, 'utf8');
  writeFileSync(
    projectSource,
    original +
      '\n![Project diagram](' +
      svgPath +
      ')\n\n```js\nconst example = "A long line that scrolls on a phone";\n```\n',
  );
  note('fixture-reordered', 'en', { body: '## One {#one}\n\n## Two {#two}' });
  note('fixture-reordered', 'ru', { translated: true, body: '## Два {#two}\n\n## Один {#one}' });
  note('fixture-en-only', 'en');
  note('fixture-ru-only', 'ru');
  note('fixture-draft-translation', 'en');
  note('fixture-draft-translation', 'ru', { draft: true, translated: true });
  note('fixture-all-draft', 'ru', { draft: true });
  cpSync(
    resolve(workspace, 'public/assets/social-preview.png'),
    resolve(workspace, 'public/assets/review figure.png'),
  );
  note('fixture-image', 'en', {
    body: `## Start {#start}\n\n![Example image](${imageUrl})\n\n## After the image {#end}\n\nMore text.\n`,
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
      '## A & **B** `inline` [Link](#main) {#formatted}',
      '### Résumé {#summary}',
      '#### Detail {#detail}',
      '##### Example {#example}',
      '![](/assets/diagram.svg)',
      '<time datetime="2000-01-01">A historical date</time>',
      '<table><tr><th id="region">Region</th><th id="year">Year</th></tr>' +
        '<tr><td headers="region">North</td><td headers="year">2026</td></tr></table>',
      '[Other article](/ru/notes/laravel-queues/#components)',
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
  const artifact = resolve(workspace, 'dist');
  checkAnchors(artifact);
  const imageArticle = checkRenderedContent(artifact, imageUrl);
  if (mode === '--browser') {
    await checkImageLayout(artifact, imageArticle, imageUrl);
    await checkScrollRegions(artifact);
  }

  const diagramArticle = resolve(artifact, 'en/notes/fixture-diagram/index.html');
  const projectPage = resolve(artifact, 'en/projects/pheo-dev/index.html');
  function projectDiagram() {
    const image = articleImages(projectPage).find((image) => image.src === svgPath);
    assert(image);
    return [image.width, image.height];
  }
  assert.deepEqual(projectDiagram(), ['640', '480']);
  const initialDiagrams = articleImages(diagramArticle);
  assert.equal(initialDiagrams.length, 4);
  for (const diagram of initialDiagrams.slice(0, 2)) {
    assert.equal(diagram.width, '640');
    assert.equal(diagram.height, '480');
  }
  const undimensionedImages = [
    [fluidSvgPath, 'Fluid diagram'],
    [generatedImageUrl, 'Generated diagram'],
  ];
  for (const [index, [src, alt]] of undimensionedImages.entries()) {
    const diagram = initialDiagrams[index + 2];
    assert.equal(diagram.src, src);
    assert.equal(diagram.alt, alt);
    assert.equal(diagram.width, undefined);
    assert.equal(diagram.height, undefined);
  }
  assert.equal(
    readFileSync(resolve(artifact, 'generated/diagram.svg'), 'utf8'),
    readFileSync(resolve(artifact, 'assets/diagram.svg'), 'utf8'),
  );
  writeDiagram(svgPath, 'viewBox="10,  20, 960, 540"');
  const rebuilt = run('node_modules/.bin/astro', ['build']);
  assert.equal(rebuilt.status, 0, rebuilt.output);
  assert.deepEqual(projectDiagram(), ['960', '540']);
  const [updatedDiagram] = articleImages(diagramArticle);
  assert(updatedDiagram);
  assert.equal(updatedDiagram.src, svgPath);
  assert.equal(updatedDiagram.width, '960');
  assert.equal(updatedDiagram.height, '540');
  assert(
    readFileSync(resolve(artifact, 'assets/diagram.svg'), 'utf8').includes(
      'viewBox="10,  20, 960, 540"',
    ),
  );

  const missingImage = resolve(artifact, 'assets/review figure.png');
  rmSync(missingImage);
  try {
    const missing = run('tests/integration/artifact.mjs');
    assert.notEqual(missing.status, 0, missing.output);
    assert(
      missing.output.includes('Missing link: /en/notes/fixture-image/ ' + imageUrl),
      missing.output,
    );
  } finally {
    cpSync(resolve(workspace, 'public/assets/review figure.png'), missingImage);
  }

  for (const [slug, prepare, diagnostic] of [
    [
      'fixture-script',
      () => note('fixture-script', 'en', { body: '<script>void 0</script>' }),
      /CSP \/en\/notes\/fixture-script\/: Unexpected script attributes or placement/,
    ],
    [
      'fixture-scheme',
      () => note('fixture-scheme', 'en', { body: '[Not a web page](data:,text)' }),
      /CSP \/en\/notes\/fixture-scheme\/: Unsupported navigation URL/,
    ],
    [
      'fixture-ambiguous',
      () => {
        note('fixture-ambiguous', 'en');
        note('fixture-ambiguous', 'ru');
      },
      /Note fixture-ambiguous must have exactly one published original/,
    ],
  ]) {
    try {
      prepare();
      const rejected = run('node_modules/.bin/astro', ['build']);
      assert.notEqual(rejected.status, 0, rejected.output);
      assert.match(rejected.output, diagnostic);
    } finally {
      rmSync(resolve(notes, slug), { recursive: true, force: true });
    }
  }

  const extraTranslation = resolve(workspace, 'src/content/projects/pheo-dev/fr.md');
  try {
    writeFileSync(extraTranslation, original);
    const rejected = run('node_modules/.bin/astro', ['build']);
    assert.notEqual(rejected.status, 0, rejected.output);
    assert.match(rejected.output, /Unexpected project file: pheo-dev\/fr\.md/);
  } finally {
    rmSync(extraTranslation, { force: true });
  }
  await checkMarkdownDiagnostics();
  console.log('PASS: isolated locales, drafts, escaping, anchors, images and reading time');
}

try {
  await checkFixtures();
} finally {
  removeWorkspace(workspace);
}
