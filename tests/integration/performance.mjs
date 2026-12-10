import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const origin = 'http://127.0.0.1:4173';
const output = resolve('test-artifacts/lighthouse');
const root = resolve('dist');
const locales = ['en', 'ru'];
const pages = [
  ['home', ''],
  ['archive', 'notes/'],
  ['article', 'notes/laravel-queues/'],
];
const gzip = (data) => gzipSync(data, { level: 9 }).length;
const median = (values) => values.toSorted((a, b) => a - b)[1];

function bytesFor(url) {
  const { pathname } = new URL(url);
  const path = resolve(
    root,
    '.' + decodeURIComponent(pathname) + (pathname.endsWith('/') ? 'index.html' : ''),
  );
  assert(path.startsWith(root + '/'), 'Resource escapes build root: ' + url);
  return readFileSync(path);
}

function measure(url, filename) {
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
      env: { ...process.env, CHROME_PATH: chromium.executablePath() },
      encoding: 'utf8',
      timeout: 90_000,
    },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const report = JSON.parse(readFileSync(filename, 'utf8'));
  assert.equal(report.finalDisplayedUrl, url);
  assert.equal(report.configSettings.formFactor, 'desktop');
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
  const html = bytesFor(url);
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
    htmlRaw: html.length,
    htmlGzip: gzip(html),
    initialGzip: [...unique].reduce((sum, resource) => sum + gzip(bytesFor(resource)), 0),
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
  for (const locale of locales) {
    for (const [name, path] of pages) {
      const url = origin + '/' + locale + '/' + path;
      const samples = [1, 2, 3].map((run) =>
        measure(url, resolve(output, `${locale}-${name}-${run}.json`)),
      );
      const metrics = {
        performance: median(samples.map((sample) => sample.scores.performance)),
        accessibility: Math.min(...samples.map((sample) => sample.scores.accessibility)),
        seo: Math.min(...samples.map((sample) => sample.scores.seo)),
        bestPractices: Math.min(...samples.map((sample) => sample.scores['best-practices'])),
        lcp: median(samples.map((sample) => sample.lcp)),
        cls: median(samples.map((sample) => sample.cls)),
        tbt: median(samples.map((sample) => sample.tbt)),
      };
      for (const [key, met] of Object.entries({
        performance: metrics.performance >= 0.95,
        accessibility: metrics.accessibility === 1,
        seo: metrics.seo === 1,
        bestPractices: metrics.bestPractices >= 0.95,
        lcp: metrics.lcp <= 1500,
        cls: metrics.cls <= 0.01,
        html: name !== 'home' || samples.every((sample) => sample.htmlGzip <= 15 * 1024),
        initial: name !== 'home' || samples.every((sample) => sample.initialGzip <= 30 * 1024),
      })) {
        if (!met) failures.push(locale + '/' + name + ' ' + key);
      }
      summary.push({ locale, name, metrics, samples });
      console.log(
        JSON.stringify({ locale, name, ...metrics, initialGzip: samples[0].initialGzip }),
      );
    }
  }
  writeFileSync(resolve(output, 'summary.json'), JSON.stringify({ summary, failures }, null, 2));
  assert.deepEqual(failures, [], 'Lighthouse or initial-size budget failures');
} finally {
  server.kill();
}
