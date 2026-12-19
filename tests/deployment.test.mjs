import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const workflow = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
const { deploy, production } = workflow.jobs;

test('only content and documentation PRs skip extended checks', () => {
  const scope = workflow.jobs.validate.steps.find((step) => step.id === 'scope');
  const cwd = mkdtempSync(join(tmpdir(), 'pheo-scope-'));
  const output = join(cwd, '.git', 'output');
  const env = { PATH: process.env.PATH, HOME: cwd, TMPDIR: tmpdir(), GITHUB_OUTPUT: output };
  const git = (...args) => execFileSync('git', args, { cwd, env });
  const commit = () => git('commit', '--allow-empty', '-qm', 'fixture');
  try {
    git('init', '-q');
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.org');
    commit();
    for (const [event, paths, full] of [
      [
        'pull_request',
        ['README.md', 'docs/previews/home.png', 'src/content/notes/demo/ru.md'],
        false,
      ],
      ['pull_request', ['docs/testing.md', 'src/build/a.ts'], true],
      ['pull_request', ['src/content/projects/pheo-dev/en.md'], false],
      ['pull_request', ['src/content/projects/pheo-dev/test.svg'], true],
      ['pull_request', ['src/content/relations.yaml'], true],
      ['pull_request', ['tests/fixtures/sample.md'], true],
      ['pull_request', ['.github/workflows/ci.yml'], true],
      ['push', ['README.md'], true],
      ['workflow_dispatch', ['docs/testing.md'], true],
    ]) {
      for (const path of paths) {
        mkdirSync(dirname(join(cwd, path)), { recursive: true });
        writeFileSync(join(cwd, path), event);
      }
      git('add', ...paths);
      commit();
      writeFileSync(output, '');
      execFileSync('bash', ['-ec', scope.run], { cwd, env: { ...env, GITHUB_EVENT_NAME: event } });
      assert.equal(readFileSync(output, 'utf8').trim(), 'full=' + full, event + ' ' + paths);
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('only deployment receives write permissions and previews are manual', () => {
  const previews = parse(readFileSync('.github/workflows/previews.yml', 'utf8'));
  assert.deepEqual(previews.on, { workflow_dispatch: null });
  for (const config of [workflow, previews]) {
    assert.deepEqual(config.permissions, { contents: 'read' });
    for (const job of Object.values(config.jobs)) {
      if (job !== deploy)
        assert.deepEqual(job.permissions ?? config.permissions, { contents: 'read' });
    }
  }
});

test('only pushes to main, pull requests and manual runs trigger CI/CD', () => {
  assert.deepEqual(workflow.on, {
    push: { branches: ['main'] },
    pull_request: null,
    workflow_dispatch: null,
  });
});

test('deployment credentials and jobs are restricted to verified main runs', () => {
  assert.match(workflow.concurrency.group, /refs\/heads\/main.*pages/);
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  assert.deepEqual(new Set(deploy.needs), new Set(['validate', 'browser', 'audit']));
  assert.equal(workflow.jobs.browser.needs, 'validate');
  assert.equal(
    deploy.if,
    "github.ref == 'refs/heads/main' && (github.event_name == 'push' || github.event_name == 'workflow_dispatch')",
  );
  assert.deepEqual(deploy.permissions, {
    contents: 'read',
    actions: 'read',
    pages: 'write',
    'id-token': 'write',
  });
  assert.equal(deploy.environment.name, 'github-pages');
  assert.match(deploy.env.PAGES_ARTIFACT, /github\.run_attempt/);
  const archive = deploy.steps.find((step) => step.id === 'pages_archive');
  const publication = deploy.steps.find((step) => step.id === 'deployment');
  assert.equal(archive.with.name, '${{ env.PAGES_ARTIFACT }}');
  assert.equal(publication.with.artifact_name, archive.with.name);
  assert.equal(publication.if, "steps.latest.outputs.deploy == 'true'");
  for (const job of [workflow.jobs.browser, deploy, production]) {
    const artifact = job.steps.find((step) => step.uses?.startsWith('actions/download-artifact@'));
    assert.equal(artifact.with['digest-mismatch'], 'error');
    assert.equal(artifact.with.name, 'static-site');
  }
  assert.equal(production.needs, 'deploy');
  assert.equal(production.if, "needs.deploy.outputs.published == 'true'");
});

test('Pages publication waits for the exact archive uploaded by this attempt', () => {
  const valid = { id: 123, expired: false };
  const wait = deploy.steps.find((step) => step.id === 'pages_ready').run;
  const stub = `sleep() { return 0; }
gh() {
  if [ "$MODE" = delayed ] && [ "$attempt" -eq 1 ]; then
    echo '{"artifacts":[]}'
  else
    printf '%s\\n' "$PAYLOAD"
  fi
}
`;
  for (const [mode, artifacts, expected] of [
    ['delayed', [valid], 0],
    ['wrong', [{ ...valid, id: 456 }], 1],
    ['duplicate', [valid, valid], 1],
    ['expired', [{ ...valid, expired: true }], 1],
    ['missing', [], 1],
  ]) {
    const result = spawnSync('bash', ['-eo', 'pipefail', '-c', stub + wait], {
      env: {
        PATH: process.env.PATH,
        MODE: mode,
        PAYLOAD: JSON.stringify({ artifacts }),
        ARTIFACT_ID: '123',
        PAGES_ARTIFACT: 'github-pages-2',
        GITHUB_REPOSITORY: 'owner/repo',
        GITHUB_RUN_ID: '1',
      },
      encoding: 'utf8',
    });
    assert.ifError(result.error);
    assert.equal(result.status, expected, mode + '\n' + result.stdout + result.stderr);
  }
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

test('production smoke discovers new HTML routes from the artifact', () => {
  const sha = 'a'.repeat(40);
  const workspace = mkdtempSync(join(tmpdir(), 'pheo-production-smoke-'));
  const html = {
    '/': 'index.html',
    '/en/notes/new-note/': 'en/notes/new-note/index.html',
    '/standalone.html': 'standalone.html',
  };
  const missing = '/build-smoke-missing-' + sha + '/';
  const responses = {
    ...Object.fromEntries(
      Object.entries(html).map(([path, filename]) => [path, [filename, 'text/html']]),
    ),
    [missing]: ['404.html', 'text/html', 404],
    '/version.json': ['version.json', 'application/json'],
    '/robots.txt': ['robots.txt', 'text/plain'],
    '/assets/favicon.svg': ['assets/favicon.svg', 'image/svg+xml'],
    '/assets/social-preview.png': ['assets/social-preview.png', 'image/png'],
    ...Object.fromEntries(
      ['en/rss.xml', 'ru/rss.xml', 'sitemap.xml'].map((name) => [
        '/' + name,
        [name, 'application/xml'],
      ]),
    ),
  };
  try {
    for (const [filename] of Object.values(responses)) {
      const path = join(workspace, 'dist', filename);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, filename === 'version.json' ? JSON.stringify({ sha }) : filename);
    }

    const stub = `
      import { readFileSync } from 'node:fs';
      import { mock } from 'node:test';
      mock.method(globalThis, 'fetch', async (input) => {
        const url = new URL(input);
        if (url.origin !== 'https://pheo.dev') return Response.redirect('https://pheo.dev/');
        const [file, type, status = 200] = ${JSON.stringify(responses)}[url.pathname];
        return new Response(readFileSync('dist/' + file), {
          status,
          headers: { 'content-type': type },
        });
      });
    `;
    const result = spawnSync(
      process.execPath,
      [
        '--import',
        'data:text/javascript,' + encodeURIComponent(stub),
        resolve('tools/production-smoke.mjs'),
      ],
      {
        cwd: workspace,
        env: { ...process.env, GITHUB_SHA: sha },
        encoding: 'utf8',
        timeout: 5000,
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    const { results } = JSON.parse(result.stdout);
    assert.deepEqual(
      new Map(
        results
          .filter((entry) => entry.mime === 'text/html')
          .map(({ path, status }) => [path, status]),
      ),
      new Map([...Object.keys(html).map((path) => [path, 200]), [missing, 404]]),
    );
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
});
