import assert from 'node:assert/strict';

// Report the weakest tested page/profile rather than hiding regressions in an average.
export function lighthouseBadge(report) {
  assert.deepEqual(report.failures, [], 'Lighthouse checks must pass');
  const expected = new Set([
    'desktop/en/home',
    'desktop/en/archive',
    'desktop/en/article',
    'desktop/ru/home',
    'desktop/ru/archive',
    'desktop/ru/article',
    'mobile/ru/home',
    'mobile/ru/article',
  ]);
  const scores = [];
  for (const { device, locale, name, metrics } of report.summary) {
    assert(expected.delete([device, locale, name].join('/')), 'Unexpected Lighthouse result');
    const score = metrics.performance;
    assert(Number.isFinite(score) && score >= 0 && score <= 1, 'Invalid performance score');
    scores.push(score);
  }
  assert.equal(expected.size, 0, 'Missing Lighthouse results');
  const score = Math.round(Math.min(...scores) * 100);
  return {
    schemaVersion: 1,
    label: 'Lighthouse perf.',
    message: score + '/100',
    color: score >= 90 ? 'brightgreen' : score >= 50 ? 'orange' : 'red',
  };
}
