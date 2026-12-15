import assert from 'node:assert/strict';
import test from 'node:test';
import { lighthouseBadge } from '../tools/readme-badge.mjs';

function report() {
  return {
    failures: [],
    summary: [
      ...['en', 'ru'].flatMap((locale) =>
        ['home', 'archive', 'article'].map((name) => ({
          device: 'desktop',
          locale,
          name,
          metrics: { performance: 1 },
        })),
      ),
      ...['home', 'article'].map((name) => ({
        device: 'mobile',
        locale: 'ru',
        name,
        metrics: { performance: 0.97 },
      })),
    ],
  };
}

test('README badge uses the lowest median across the complete test matrix', () => {
  assert.deepEqual(lighthouseBadge(report()), {
    schemaVersion: 1,
    label: 'Lighthouse perf.',
    message: '97/100',
    color: 'brightgreen',
  });
});

test('README badge rejects missing, duplicate, invalid or failed measurements', () => {
  const missing = report();
  missing.summary.pop();
  assert.throws(() => lighthouseBadge(missing), /Missing Lighthouse results/);
  const duplicate = report();
  duplicate.summary.push(duplicate.summary[0]);
  assert.throws(() => lighthouseBadge(duplicate), /Unexpected Lighthouse result/);
  const invalid = report();
  invalid.summary[0].metrics.performance = NaN;
  assert.throws(() => lighthouseBadge(invalid), /Invalid performance score/);
  const failed = report();
  failed.failures.push('performance');
  assert.throws(() => lighthouseBadge(failed), /Lighthouse checks must pass/);
});
