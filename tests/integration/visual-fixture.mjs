import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const repo = process.cwd();
const fixture = resolve(repo, 'tests/fixtures/visual');
const workspace = mkdtempSync(resolve(tmpdir(), 'pheo-visual-fixture-'));
const artifact = resolve(workspace, 'dist');
const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TEST_DIST: artifact };

function run(script, args, cwd) {
  const result = spawnSync(process.execPath, [resolve(repo, script), ...args], {
    cwd,
    stdio: 'inherit',
    env,
  });
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return result.status;
}

try {
  for (const file of [
    'src',
    'public',
    'astro.config.mjs',
    'package.json',
    'tsconfig.json',
    'CNAME',
  ]) {
    cpSync(resolve(repo, file), resolve(workspace, file), { recursive: true });
  }
  symlinkSync(resolve(repo, 'node_modules'), resolve(workspace, 'node_modules'), 'dir');

  rmSync(resolve(workspace, 'src/content/notes'), { recursive: true });
  cpSync(resolve(fixture, 'content/notes'), resolve(workspace, 'src/content/notes'), {
    recursive: true,
  });
  for (const path of ['i18n/en.json', 'i18n/ru.json', 'data/site.ts']) {
    const source = path.endsWith('.ts') ? path + '.txt' : path;
    cpSync(resolve(fixture, source), resolve(workspace, 'src', path));
  }

  assert.equal(run('node_modules/astro/bin/astro.mjs', ['build'], workspace), 0);
  process.exitCode = process.argv.includes('--mutation')
    ? run('tests/integration/visual-mutation.mjs', [], repo)
    : run('node_modules/@playwright/test/cli.js', ['test', '--project=visual'], repo);
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
