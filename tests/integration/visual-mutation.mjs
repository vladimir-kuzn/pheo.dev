import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const workspace = mkdtempSync(resolve(tmpdir(), 'pheo-visual-mutation-'));
try {
  const artifact = resolve(workspace, 'dist');
  cpSync(process.env.TEST_DIST ?? 'dist', artifact, { recursive: true });
  const home = resolve(artifact, 'en/index.html');
  const source = readFileSync(home, 'utf8');
  const style = /<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/.exec(source)?.[1];
  assert(style);
  const updated = style + 'h1{color:#e50045}';
  const hash = (value) => createHash('sha256').update(value).digest('base64');
  assert(source.includes('sha256-' + hash(style)));
  writeFileSync(
    home,
    source.replace(style, updated).replace('sha256-' + hash(style), 'sha256-' + hash(updated)),
  );

  // Embedded PNGs can exceed spawnSync's stdout buffer. Keep the report with the fixture.
  const reportPath = resolve(workspace, 'report.json');
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/@playwright/test/cli.js',
      'test',
      '--project=visual',
      '--grep=desktop en light home matches the reference image',
      '--reporter=json',
      '--output=test-artifacts/visual-mutation',
    ],
    {
      stdio: ['ignore', 'ignore', 'inherit'],
      env: { ...process.env, TEST_DIST: artifact, PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath },
    },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 1, 'The visual mutation must fail the comparison');
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  assert.deepEqual(report.errors, []);
  assert.equal(report.stats.unexpected, 1);
  assert.equal(report.stats.expected, 0);
  const caseResult = report.suites[0].suites[0].specs[0].tests[0].results[0];
  assert.match(caseResult.error.message, /Exact RGBA comparison/);
  for (const name of ['actual', 'expected', 'diff']) {
    const attachment = caseResult.attachments.find((attachment) => attachment.name === name);
    assert.equal(attachment?.contentType, 'image/png', 'Missing PNG attachment: ' + name);
    const png = attachment.path
      ? readFileSync(attachment.path)
      : Buffer.from(attachment.body, 'base64');
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name);
  }
  console.log('PASS: visual mutation rejected with actual, expected and diff PNGs');
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
