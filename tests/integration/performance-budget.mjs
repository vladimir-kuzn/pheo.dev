import assert from 'node:assert/strict';

// Only the simulated throttling inputs are used by Lantern.
export const profiles = {
  desktop: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 },
  mobile: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
};

export function assess(samples, device, page) {
  assert.equal(samples.length, 3);
  assert(Object.hasOwn(profiles, device), 'Unknown Lighthouse profile: ' + device);
  for (const sample of samples) {
    for (const key of ['lcp', 'cls', 'tbt', 'htmlGzip', 'initialGzip']) {
      assert(Number.isFinite(sample[key]) && sample[key] >= 0, 'Invalid sample: ' + key);
    }
    for (const key of ['performance', 'accessibility', 'seo', 'best-practices']) {
      assert(Number.isFinite(sample.scores[key]), 'Invalid score: ' + key);
    }
  }
  const median = (values) => values.toSorted((a, b) => a - b)[1];
  const metrics = {
    performance: median(samples.map((s) => s.scores.performance)),
    accessibility: Math.min(...samples.map((s) => s.scores.accessibility)),
    seo: Math.min(...samples.map((s) => s.scores.seo)),
    bestPractices: Math.min(...samples.map((s) => s.scores['best-practices'])),
    lcp: median(samples.map((s) => s.lcp)),
    cls: median(samples.map((s) => s.cls)),
    tbt: median(samples.map((s) => s.tbt)),
  };
  const home = page === 'home';
  const checks = {
    performance: metrics.performance >= 0.95,
    accessibility: metrics.accessibility === 1,
    seo: metrics.seo === 1,
    bestPractices: metrics.bestPractices >= 0.95,
    lcp: metrics.lcp <= (device === 'mobile' ? 2500 : 1500),
    cls: metrics.cls <= 0.01,
    tbt: metrics.tbt <= (device === 'mobile' ? 100 : 50),
    html: !home || samples.every((s) => s.htmlGzip <= 15 * 1024),
    // The artifact validator checks the archive/article shell separately from growing editorial content.
    initial: samples.every((s) =>
      home ? s.initialGzip <= 30 * 1024 : s.initialGzip - s.htmlGzip <= 128 * 1024,
    ),
  };
  return { metrics, failures: Object.keys(checks).filter((key) => !checks[key]) };
}
