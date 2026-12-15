import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const workflow = parse(readFileSync('.github/workflows/dependabot-auto-merge.yml', 'utf8'));
const policy = workflow.jobs.evaluate.steps.find(({ id }) => id === 'policy').run;

test('only allowlisted, single, stable direct development patch updates qualify', () => {
  const valid = {
    DEPENDENCY: '@types/node',
    DEPENDENCY_TYPE: 'direct:development',
    UPDATE_TYPE: 'version-update:semver-patch',
    ECOSYSTEM: 'npm_and_yarn',
    DIRECTORY: '/',
    GROUP: '',
    MAINTAINER_CHANGES: 'false',
    PREVIOUS_VERSION: '26.6.11',
    NEW_VERSION: '26.6.12',
  };
  const cases = [
    [{}, true],
    [{ DEPENDENCY: 'eslint' }, true],
    [{ DEPENDENCY: 'stylelint' }, true],
    [{ DEPENDENCY: 'prettier' }, true],
    [{ DEPENDENCY: 'markdownlint-cli' }, true],
    [{ DEPENDENCY: 'astro' }, false],
    [{ DEPENDENCY: '@playwright/test' }, false],
    [{ DEPENDENCY: 'lighthouse' }, false],
    [{ DEPENDENCY: 'typescript' }, false],
    [{ DEPENDENCY: 'eslint, prettier' }, false],
    [{ DEPENDENCY: 'eslint-plugin-astro' }, false],
    [{ DEPENDENCY_TYPE: 'direct:production' }, false],
    [{ DEPENDENCY_TYPE: 'indirect' }, false],
    [{ UPDATE_TYPE: 'version-update:semver-minor' }, false],
    [{ UPDATE_TYPE: 'version-update:semver-major' }, false],
    [{ NEW_VERSION: '26.7.0' }, false],
    [{ NEW_VERSION: '27.0.0' }, false],
    [{ NEW_VERSION: '26.6.12-rc.1' }, false],
    [{ NEW_VERSION: '26.6.10' }, false],
    [{ NEW_VERSION: '26.6.11' }, false],
    [{ ECOSYSTEM: 'pip' }, false],
    [{ DIRECTORY: '/tests' }, false],
    [{ GROUP: 'tools' }, false],
    [{ MAINTAINER_CHANGES: 'true' }, false],
    [{ MAINTAINER_CHANGES: '' }, false],
  ];
  const directory = mkdtempSync(join(tmpdir(), 'pheo-auto-merge-'));
  try {
    const output = join(directory, 'output');
    for (const [changes, expected] of cases) {
      writeFileSync(output, '');
      const result = spawnSync('bash', ['-eo', 'pipefail', '-c', policy], {
        env: { ...process.env, ...valid, ...changes, GITHUB_OUTPUT: output },
        encoding: 'utf8',
      });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(readFileSync(output, 'utf8'), expected ? 'eligible=true\n' : '');
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('auto-merge uses trusted metadata and never checks out pull request code', () => {
  assert.deepEqual(workflow.permissions, { contents: 'read', 'pull-requests': 'read' });
  assert.deepEqual(workflow.on.pull_request_target.branches, ['main']);
  assert.match(workflow.jobs.evaluate.if, /github.actor == 'dependabot\[bot\]'/);
  assert.match(workflow.jobs.merge.if, /vars.DEPENDABOT_AUTO_MERGE == 'true'/);
  assert.equal(workflow.jobs.merge.environment, 'dependabot-auto-merge');
  for (const job of Object.values(workflow.jobs)) {
    assert(!job.steps.some(({ uses }) => uses?.startsWith('actions/checkout@')));
  }
  const merge = workflow.jobs.merge.steps.at(-1);
  assert.equal(merge.env.GH_TOKEN, '${{ secrets.DEPENDABOT_MERGE_TOKEN }}');
  assert.match(merge.run, /--auto --squash --match-head-commit/);
  assert.doesNotMatch(merge.run, /--admin/);
});
