import { test, guard, expect, article, route } from './fixtures';

test('article data and highlighting survive CSP, unapproved code is blocked', async ({
  browser,
}) => {
  // Isolate the intentional violation from the automatic zero-failure guard.
  const page = await browser.newPage({ colorScheme: 'light' });
  try {
    const failures: string[] = [];
    await guard(page.context(), failures);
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
    expect(await page.locator('html').getAttribute('data-executed')).toBeNull();
  } finally {
    await page.context().close();
  }
});

test('analytics never loads outside the production hostname', async ({ page }) => {
  await page.goto(route('en'));
  expect(await page.evaluate(() => window.location.hostname)).toBe('127.0.0.1');
  expect(await page.locator('script[src*="googletagmanager.com"]').count()).toBe(0);
  await expect(page.locator('script[src*="mc.yandex.ru"]')).toHaveCount(0);
  expect(await page.evaluate(() => 'ym' in window || 'dataLayer' in window)).toBe(false);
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

test('production CSP allows the configured analytics scripts once each', async ({
  browser,
  request,
}) => {
  const html = await (await request.get(route('ru'))).text();
  const page = await browser.newPage();
  const scripts: string[] = [];
  try {
    // Replay the local artifact on its production origin without sending any traffic there.
    await page.route('**/*', async (intercept) => {
      const resource = intercept.request();
      if (resource.isNavigationRequest())
        return intercept.fulfill({ contentType: 'text/html', body: html });
      if (resource.resourceType() === 'script') scripts.push(resource.url());
      return intercept.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    });
    await page.goto('https://pheo.dev/ru/');
    const expected = [];
    if (process.env.GA_MEASUREMENT_ID)
      expected.push('https://www.googletagmanager.com/gtag/js?id=' + process.env.GA_MEASUREMENT_ID);
    if (process.env.PUBLIC_YANDEX_METRIKA_ID)
      expected.push(
        'https://mc.yandex.ru/metrika/tag.js?id=' + process.env.PUBLIC_YANDEX_METRIKA_ID,
      );
    expect(scripts.sort()).toEqual(expected.sort());
  } finally {
    await page.context().close();
  }
});
