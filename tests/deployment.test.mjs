import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const workflow = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
const { deploy, production } = workflow.jobs;

test('deployment credentials and jobs are restricted to verified main runs', () => {
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.match(workflow.concurrency.group, /refs\/heads\/main.*pages/);
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  assert.deepEqual(deploy.needs, ['validate', 'browser', 'audit']);
  assert.equal(
    deploy.if,
    "github.ref == 'refs/heads/main' && (github.event_name == 'push' || github.event_name == 'workflow_dispatch')",
  );
  assert.deepEqual(deploy.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' });
  assert.equal(deploy.environment.name, 'github-pages');
  assert.equal(
    deploy.steps.find((step) => step.id === 'deployment').if,
    "steps.latest.outputs.deploy == 'true'",
  );
  for (const job of [workflow.jobs.browser, deploy, production]) {
    const artifact = job.steps.find((step) => step.uses?.startsWith('actions/download-artifact@'));
    assert.equal(artifact.with['digest-mismatch'], 'error');
    assert.equal(artifact.with.name, 'static-site');
  }
  assert.equal(production.needs, 'deploy');
  assert.equal(production.if, "needs.deploy.outputs.published == 'true'");
  assert.equal(production.permissions, undefined);
});

test('the deployed source must match main at both revision checks', () => {
  const current = 'a'.repeat(40);
  const stale = 'b'.repeat(40);
  const workspace = mkdtempSync(join(tmpdir(), 'pheo-deploy-guard-'));
  try {
    for (const id of ['revision', 'latest']) {
      const step = deploy.steps.find((candidate) => candidate.id === id);
      for (const build of [current, stale]) {
        const output = join(workspace, id + build);
        const result = spawnSync(
          'bash',
          ['-ec', 'gh() { printf "%s\\n" "$TEST_MAIN_SHA"; }\n' + step.run],
          {
            env: {
              PATH: process.env.PATH,
              REPOSITORY: 'owner/repo',
              GITHUB_REPOSITORY: 'owner/repo',
              GITHUB_SHA: build,
              BUILD_SHA: build,
              GITHUB_OUTPUT: output,
              TEST_MAIN_SHA: current,
            },
            encoding: 'utf8',
          },
        );
        assert.ifError(result.error);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(readFileSync(output, 'utf8'), 'deploy=' + (build === current) + '\n');
      }
    }
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
