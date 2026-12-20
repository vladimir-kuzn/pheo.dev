import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const hashes = (values) =>
  new Set(
    values.map((value) => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"),
  );

export function validateSecurity(pages) {
  // The policy is in force before resources are parsed and authorizes exact inline bytes.
  for (const [route, page] of pages) {
    assert(page.firstResource < 0 || page.policyIndex < page.firstResource, 'Late CSP: ' + route);
    assert.equal(page.referrer, 'no-referrer', 'Referrer policy: ' + route);
    const directives = new Map(
      page.policy.split('; ').map((item) => {
        const [name, ...sources] = item.split(' ');
        return [name, new Set(sources)];
      }),
    );
    assert.equal(directives.size, 10, 'Unexpected CSP directives: ' + route);
    assert.equal(
      page.policy.split('; ').length,
      directives.size,
      'Repeated CSP directive: ' + route,
    );
    for (const directive of [
      'default-src',
      'base-uri',
      'object-src',
      'form-action',
      'script-src-attr',
    ]) {
      assert.deepEqual(
        directives.get(directive),
        new Set(["'none'"]),
        'CSP ' + directive + ': ' + route,
      );
    }
    const analytics =
      Boolean(process.env.GA_MEASUREMENT_ID) &&
      (route.startsWith('/en/') || route.startsWith('/ru/'));
    assert.equal(
      page.scripts.some((script) => script.includes('googletagmanager.com/gtag/js')),
      analytics,
      'Analytics bootstrap: ' + route,
    );
    const analyticsHosts = [
      'https://www.google-analytics.com',
      'https://region1.google-analytics.com',
    ];
    assert.deepEqual(
      directives.get('img-src'),
      new Set(["'self'", ...(analytics ? analyticsHosts : [])]),
    );
    assert.deepEqual(
      directives.get('connect-src'),
      new Set(analytics ? [...analyticsHosts, 'https://analytics.google.com'] : ["'none'"]),
    );
    for (const [directive, values] of [
      ['script-src', page.scripts],
      ['style-src', page.inlineStyles],
      ['style-src-attr', page.styleAttributes],
    ]) {
      const expected = hashes(values);
      if (directive === 'script-src' && analytics) expected.add('https://www.googletagmanager.com');
      if (!expected.size) expected.add("'none'");
      else if (directive === 'style-src-attr') expected.add("'unsafe-hashes'");
      assert.deepEqual(
        directives.get(directive),
        expected,
        'CSP ' + directive + ' mismatch: ' + route,
      );
    }
  }
}
