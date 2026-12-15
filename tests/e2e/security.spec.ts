import { test, guard, expect, article, route } from './fixtures';

test('article data and highlighting survive CSP, unapproved code is blocked', async ({
  browser,
}) => {
  // Isolate the intentional violation from the automatic zero-failure guard.
  const page = await browser.newPage({ colorScheme: 'light' });
  try {
    const failures: string[] = [];
    const diagnostics: string[] = [];
    await guard(page.context(), failures, diagnostics);
    await page.goto(route('en', article));
    const data = await page.locator('script[type="application/ld+json"]').innerText();
    expect(JSON.parse(data)['@graph'][0].headline).toBe(await page.locator('h1').innerText());
    const token = page.locator('pre.astro-code span[style]').first();
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      const hex = await token.evaluate(
        (node, mode) =>
          getComputedStyle(node)
            .getPropertyValue('--shiki-' + mode)
            .trim(),
        scheme,
      );
      expect(hex).toMatch(/^#[a-f0-9]{6}$/i);
      const rgb = hex
        .slice(1)
        .match(/../g)
        ?.map((pair) => parseInt(pair, 16));
      await expect(token).toHaveCSS('color', 'rgb(' + rgb?.join(', ') + ')');
    }
    expect(failures).toEqual([]);
    await page.evaluate(() => {
      const probe = document.createElement('script');
      probe.textContent = 'document.documentElement.dataset.executed = "yes"';
      document.head.append(probe);
    });
    await expect
      .poll(() => failures)
      .toEqual([expect.stringMatching(/^pheo-csp:script-src(-elem)? inline$/)]);
    expect(diagnostics).toHaveLength(1);
    const diagnostic = JSON.parse(diagnostics[0]?.replace('pheo-csp-detail:', '') ?? 'null');
    expect(diagnostic).toMatchObject({
      url: route('en', article),
      blockedURI: 'inline',
      disposition: 'enforce',
    });
    expect(diagnostic.directive).toMatch(/^script-src(-elem)?$/);
    expect(await page.locator('html').getAttribute('data-executed')).toBeNull();
  } finally {
    await page.context().close();
  }
});

test('the network guard distinguishes a link from an automatic request', async ({ browser }) => {
  const page = await browser.newPage();
  try {
    const failures: string[] = [];
    await guard(page.context(), failures);
    const external = 'https://example.invalid/probe.svg';
    await page.setContent('<a href="' + external + '">External site</a>');
    expect(failures).toEqual([]);
    await page.setContent('<img src="' + external + '" alt="">');
    expect(failures).toContain('unexpected external request: ' + external);
    await expect
      .poll(() => failures.some((failure) => failure.startsWith('requestfailed: ' + external)))
      .toBe(true);
  } finally {
    await page.context().close();
  }
});
