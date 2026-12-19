import assert from 'node:assert/strict';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { copyProject, createWorkspace, removeWorkspace, runNode } from '../support/workspace.mjs';

const mode = process.argv[2];
assert(
  process.argv.length <= 3 && [undefined, '--mutation', '--with-mutation'].includes(mode),
  'Expected no arguments, --mutation or --with-mutation',
);
const repo = process.cwd();
const fixture = resolve(repo, 'tests/fixtures/visual');
const workspace = createWorkspace('pheo-visual-fixture');
const artifact = resolve(workspace, 'dist');
const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TEST_DIST: artifact };

function run(script, args, cwd) {
  return runNode(resolve(repo, script), args, {
    cwd,
    env,
    stdio: 'inherit',
    timeout: 300_000,
  }).status;
}

try {
  copyProject(repo, workspace);

  for (const [collection, slugs] of Object.entries({
    notes: ['markdown-playground'],
    projects: ['pheo-dev'],
  })) {
    const path = 'src/content/' + collection;
    rmSync(resolve(workspace, path), { recursive: true });
    for (const slug of slugs)
      cpSync(resolve(repo, path, slug), resolve(workspace, path, slug), { recursive: true });
  }
  // Only the secondary card is under test. Keep it independent of other live projects.
  const secondary = resolve(workspace, 'src/content/projects/everstyle');
  mkdirSync(secondary);
  for (const language of ['en', 'ru'])
    writeFileSync(resolve(secondary, language + '.md'), '---\ntitle: Everstyle\n---\n');
  writeFileSync(
    resolve(workspace, 'src/content/relations.yaml'),
    'pheo-dev: [markdown-playground]\n',
  );
  for (const path of ['i18n/en.json', 'i18n/ru.json', 'data/site.ts']) {
    const source = path.endsWith('.ts') ? path + '.txt' : path;
    cpSync(resolve(fixture, source), resolve(workspace, 'src', path));
  }

  assert.equal(run('node_modules/astro/bin/astro.mjs', ['build'], workspace), 0);
  if (mode !== '--mutation') {
    assert.equal(
      run('node_modules/@playwright/test/cli.js', ['test', '--project=visual'], repo),
      0,
    );
  }
  // The mutation runner copies the pristine fixture before editing it.
  if (mode === '--mutation' || mode === '--with-mutation') {
    assert.equal(run('tests/integration/visual-mutation.mjs', [], repo), 0);
  }
} finally {
  removeWorkspace(workspace);
}
