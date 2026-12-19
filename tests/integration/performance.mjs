import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { assess, profiles } from './performance-budget.mjs';

const origin = 'http://127.0.0.1:4173';
const output = resolve('test-artifacts/lighthouse');
const root = resolve('dist');

const pages = [
  ['home', ''],
  ['archive', 'notes/'],
  ['article', 'notes/markdown-playground/'],
  ['project', 'projects/pheo-dev/'],
];
const gzip = (data) => gzipSync(data, { level: 9 }).length;

function bytesFor(url) {
  const { pathname } = new URL(url);
  const path = resolve(
    root,
    '.' + decodeURIComponent(pathname) + (pathname.endsWith('/') ? 'index.html' : ''),
  );
  assert(path.startsWith(root + '/'), 'Resource escapes build root: ' + url);
  return readFileSync(path);
}

function measure(url, filename, device) {
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/lighthouse/cli/index.js',
      url,
      '--config-path=tests/integration/lighthouse.config.mjs',
      '--throttling-method=simulate',
      '--output=json',
      '--quiet',
      '--output-path=' + filename,
      '--chrome-flags=--headless --lang=en-US --no-sandbox',
    ],
    {
      env: {
        ...process.env,
        LIGHTHOUSE_FORM_FACTOR: device,
        CHROME_PATH: chromium.executablePath(),
      },
      encoding: 'utf8',
      timeout: 90_000,
    },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const report = JSON.parse(readFileSync(filename, 'utf8'));
  assert.equal(report.finalDisplayedUrl, url);
  assert.equal(report.configSettings.formFactor, device);
  assert.equal(report.configSettings.screenEmulation.mobile, device === 'mobile');
  for (const [key, value] of Object.entries(profiles[device])) {
    assert.equal(report.configSettings.throttling[key], value, key);
  }
  assert.equal(report.configSettings.throttlingMethod, 'simulate');
  assert.equal(report.runtimeError, undefined);

  const requests = report.audits['network-requests'].details.items;
  for (const request of requests) {
    assert.equal(
      new URL(request.url).origin,
      origin,
      'Unexpected external request: ' + request.url,
    );
    assert(request.finished && request.statusCode < 400, 'Failed request: ' + request.url);
  }
  const unique = new Set(requests.map((request) => request.url));
  assert(unique.has(url), 'Missing document response');
  unique.add(origin + '/assets/favicon.svg');
  const resources = [...unique].map((resource) => {
    const bytes = bytesFor(resource);
    return { url: resource, raw: bytes.length, gzip: gzip(bytes) };
  });
  const html = resources.find((resource) => resource.url === url);
  return {
    lighthouse: report.lighthouseVersion,
    browser: report.environment.hostUserAgent,
    profile: report.configSettings,
    scores: Object.fromEntries(
      ['performance', 'accessibility', 'seo', 'best-practices'].map((id) => [
        id,
        report.categories[id].score,
      ]),
    ),
    lcp: report.audits['largest-contentful-paint'].numericValue,
    cls: report.audits['cumulative-layout-shift'].numericValue,
    tbt: report.audits['total-blocking-time'].numericValue,
    htmlRaw: html.raw,
    htmlGzip: html.gzip,
    initialGzip: resources.reduce((sum, resource) => sum + resource.gzip, 0),
    resources,
    network: [...new Set(requests.map((request) => new URL(request.url).pathname))],
  };
}

mkdirSync(output, { recursive: true });
const server = spawn(process.execPath, ['tests/support/static-server.mjs'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => {
      throw new Error('Static server exited before readiness: ' + code);
    }),
  ]);

  const failures = [];
  const summary = [];
  // Sample the larger localized home, article and project on mobile to limit Lighthouse runtime.
  const matrix = [
    ...['en', 'ru'].flatMap((locale) =>
      pages.map(([name, path]) => ['desktop', locale, name, path]),
    ),
    ...pages
      .filter(([name]) => name !== 'archive')
      .map(([name, path]) => ['mobile', 'ru', name, path]),
  ];
  for (const [device, locale, name, path] of matrix) {
    const url = origin + '/' + locale + '/' + path;
    const prefix = (device === 'desktop' ? '' : 'mobile-') + locale + '-' + name;
    const samples = [1, 2, 3].map((run) =>
      measure(url, resolve(output, prefix + '-' + run + '.json'), device),
    );
    const result = assess(samples, device, name);
    failures.push(...result.failures.map((key) => prefix + ' ' + key));
    summary.push({ device, locale, name, metrics: result.metrics, samples });
    console.log(
      JSON.stringify({
        device,
        locale,
        name,
        ...result.metrics,
        initialGzip: samples[0].initialGzip,
      }),
    );
  }
  writeFileSync(resolve(output, 'summary.json'), JSON.stringify({ summary, failures }, null, 2));
  assert.deepEqual(failures, [], 'Lighthouse or initial-size budget failures');
} finally {
  server.kill();
}
