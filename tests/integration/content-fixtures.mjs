import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const repo = process.cwd();
const workspace = mkdtempSync(resolve(tmpdir(), 'pheo-content-fixtures-'));
const notes = resolve(workspace, 'src/content/notes');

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

function note(slug, locale, { draft = false, translated = false } = {}) {
  const dir = resolve(notes, slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    resolve(dir, locale + '.md'),
    `---
title: 'Synthetic & "quoted" <title>'
description: 'Synthetic & "quoted" <summary>'
publishedAt: 2024-02-29
tags: [Fixture]
draft: ${draft}
translated: ${translated}
---

## Example

See [the first heading](#example).

## Example

A second heading and a footnote.[^citation]

[^citation]: Local reference.
`,
  );
}

try {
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

  const built = run('node_modules/.bin/astro', ['build']);
  assert.equal(built.status, 0, built.output);
  const validated = run('tests/integration/artifact.mjs');
  assert.equal(validated.status, 0, validated.output);

  note('fixture-ambiguous', 'en');
  note('fixture-ambiguous', 'ru');
  const rejected = run('node_modules/.bin/astro', ['build']);
  assert.notEqual(rejected.status, 0, rejected.output);
  assert.match(rejected.output, /Note fixture-ambiguous must have exactly one published original/);

  console.log('PASS: isolated EN-only, RU-only, draft, escaping, anchor and ambiguous fixtures');
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
