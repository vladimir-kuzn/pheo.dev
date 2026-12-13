import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assess } from './integration/performance-budget.mjs';

const sample = {
  scores: { performance: 1, accessibility: 1, seo: 1, 'best-practices': 1 },
  lcp: 200,
  cls: 0,
  tbt: 0,
  htmlGzip: 15 * 1024,
  initialGzip: 30 * 1024,
};

for (const [device, lcp, tbt] of [
  ['desktop', 1500, 50],
  ['mobile', 2500, 100],
]) {
  test(device + ' gates median TBT independently of performance score and LCP', () => {
    const limit = { ...sample, lcp, tbt, cls: 0.01 };
    const slow = { ...limit, tbt: tbt + 1 };
    const late = { ...limit, lcp: lcp + 1 };
    const failures = (samples) => assess(samples, device, 'home').failures;
    assert.deepEqual(failures([slow, sample, limit]), []);
    assert.deepEqual(failures([slow, sample, slow]), ['tbt']);
    assert.deepEqual(failures([late, late, sample]), ['lcp']);
    assert.throws(() => failures([limit, { ...sample, tbt: null }, limit]), /Invalid sample: tbt/);
  });
}

test('size limits apply on every navigation and allow larger editorial content', () => {
  const failures = (page, change) =>
    assess([sample, { ...sample, ...change }, sample], 'desktop', page).failures;
  assert.deepEqual(failures('home', { htmlGzip: sample.htmlGzip + 1 }), ['html']);
  assert.deepEqual(failures('home', { initialGzip: sample.initialGzip + 1 }), ['initial']);
  for (const page of ['article', 'archive']) {
    const htmlGzip = 200 * 1024;
    const initialGzip = htmlGzip + 128 * 1024;
    assert.deepEqual(failures(page, { htmlGzip, initialGzip }), []);
    assert.deepEqual(failures(page, { htmlGzip, initialGzip: initialGzip + 1 }), ['initial']);
  }
});
