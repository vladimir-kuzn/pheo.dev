import {
  test,
  expect,
  origin,
  missingPage,
  languages,
  article,
  projectPage,
  routes,
  colors,
  route,
  other,
} from './fixtures';
import { staticTheme, switchLanguage } from './site-assertions';

for (const javascript of [true, false]) {
  test.describe('JS ' + javascript, () => {
    test.use({ javaScriptEnabled: javascript, colorScheme: 'dark' });
    test('static routes work without fetching the social preview automatically', async ({
      page,
      context,
      request,
    }) => {
      const requests: string[] = [];
      context.on('request', (req) => requests.push(req.url()));
      await page.goto(origin + '/');
      await expect(page).toHaveURL(route('en'));
      for (const locale of languages) {
        for (const path of routes) {
          const previewPath =
            path === article || path === projectPage
              ? `/${locale}/${path}social-preview.png`
              : '/assets/social-preview.png';
          expect((await page.goto(route(locale, path)))?.ok()).toBe(true);
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await expect(page.locator('h1')).toBeVisible();
          await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
          await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
            'content',
            'https://pheo.dev' + previewPath,
          );
          if (!javascript) {
            await expect(page.locator('#theme-preference')).toBeHidden();
            await staticTheme(page, 'dark');
          }
          await expect(page.locator('#language-preference')).toBeVisible();
          await switchLanguage(page, other(locale));
          await expect(page).toHaveURL(route(other(locale), path));
          if (path === article) {
            await expect(page.locator('.note-variant')).toHaveAttribute('lang', other(locale));
          }
        }
      }
      expect(
        requests.filter((url) => new URL(url).pathname.endsWith('/social-preview.png')),
      ).toEqual([]);
      for (const path of [
        '/assets/social-preview.png',
        `/ru/${article}social-preview.png`,
        `/en/${projectPage}social-preview.png`,
      ]) {
        const response = await request.get(origin + path);
        expect(response.ok()).toBe(true);
        expect(response.headers()['content-type']).toBe('image/png');
        const bytes = await response.body();
        expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
        if (javascript) {
          const dimensions = await page.evaluate(async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          }, path);
          expect(dimensions).toEqual([1200, 630]);
        }
      }
    });

    if (!javascript) {
      test('static theme color follows system changes without scripts', async ({ page }) => {
        for (const url of [route('ru'), missingPage]) {
          await page.goto(url);
          for (const colorScheme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme });
            await staticTheme(page, colorScheme);
          }
        }
      });
    }

    test('missing pages return HTTP 404 with working recovery links', async ({ page, request }) => {
      const redirected = await request.get(origin + '/en', { maxRedirects: 0 });
      expect(redirected.status()).toBe(308);
      expect(redirected.headers()['location']).toBe('/en/');
      await page.setViewportSize({ width: 320, height: 844 });
      for (const destination of ['/en/', '/ru/', '/en/notes/', '/ru/notes/']) {
        const response = await page.goto(missingPage);
        expect(response?.status()).toBe(404);
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
          'content',
          'noindex,follow',
        );
        await expect(page.locator('h1')).toHaveText('404 — Page not found');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.locator('a[href="' + destination + '"]').click();
        await expect(page).toHaveURL(origin + destination);
      }
    });
  });
}

for (const path of routes) {
  test('long note text reflows at 320px on /en/' + path, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    expect((await page.goto(route('en', path)))?.ok()).toBe(true);
    const identifier = String.raw`Vendor\Package\Infrastructure\RateLimiting\DistributedRateLimiter::increment()`;
    const selectors =
      path === article
        ? ['.note-title span', '.note-meta p', '.note-toc a']
        : path === projectPage
          ? ['.note-title', '.note-meta p', '.prose h2']
          : ['.note-row h2, .note-row h3', '.note-row p'];

    if (path === 'notes/') selectors.push('.archive h1');

    for (const selector of selectors) {
      const field = page.locator(selector).first();
      await expect(field).toBeVisible();
      const overflows = await field.evaluate((element, text) => {
        const children = [...element.childNodes];
        element.textContent = text;
        const overflows = document.documentElement.scrollWidth > innerWidth;
        element.replaceChildren(...children);
        return overflows;
      }, identifier);
      expect.soft(overflows, selector + ' causes horizontal page overflow').toBe(false);
    }
  });
}

test('print keeps light code and paper colors under both dark theme paths', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(route('en', article));
  const code = page.locator('pre.astro-code');
  const palette = () =>
    page.locator('pre.astro-code, pre.astro-code span[style]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node);
        return [style.color, style.backgroundColor];
      }),
    );
  const light = await palette();
  expect(light.length).toBeGreaterThan(await code.count());
  expect(light[0]).toEqual(['rgb(36, 41, 46)', 'rgb(255, 255, 255)']);

  for (const system of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme: system });
    if (system === 'light') await page.locator('#theme-preference').click();
    await expect(code.first()).toHaveCSS('background-color', 'rgb(36, 41, 46)');
    const dark = await palette();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await expect(page.locator('.note-meta')).toHaveCSS('color', 'rgb(68, 68, 68)');
    await expect(page.locator('.site-header')).toBeHidden();
    await expect(page.locator('.site-footer')).toBeHidden();
    expect(await palette()).toEqual(light);
    await page.emulateMedia({ media: 'screen' });
    expect(await palette()).toEqual(dark);
  }
});
