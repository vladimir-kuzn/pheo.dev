import { AxeBuilder } from '@axe-core/playwright';
import { article, colors, expect, languages, origin, route, routes, test } from './fixtures';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const pages = languages.flatMap((locale) => routes.map((path) => route(locale, path)));
const missing = origin + '/p07-missing/';

for (const width of [320, 390]) {
  test(`200% browser default text size reflows at ${width} CSS pixels`, async ({
    context,
    page,
  }) => {
    const session = await context.newCDPSession(page);
    await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await page.setViewportSize({ width, height: 800 });
    for (const url of [...pages, missing]) {
      expect((await page.goto(url))?.status()).toBe(url === missing ? 404 : 200);
      await expect(page.locator('body')).toHaveCSS('font-size', '30px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(width);
      if (url !== missing) {
        const skip = page.locator('.skip');
        expect(
          await skip.evaluate((link) => link.getBoundingClientRect().bottom),
          url,
        ).toBeLessThanOrEqual(0);
        await page.keyboard.press('Tab');
        await expect(skip).toBeFocused();
        await expect(skip).toBeInViewport({ ratio: 1 });
      }
    }
  });
}

for (const mobile of [false, true]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe((mobile ? 'mobile' : 'desktop') + ' ' + colorScheme, () => {
      test.use({
        colorScheme,
        isMobile: mobile,
        hasTouch: mobile,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      });

      for (const url of [...pages, missing]) {
        test('A11Y axe ' + new URL(url).pathname, async ({ page }, info) => {
          expect((await page.goto(url))?.status()).toBe(url === missing ? 404 : 200);
          await expect(page.locator('body')).toHaveCSS('background-color', colors[colorScheme]);
          await page.evaluate(() => document.fonts.ready);
          const result = await new AxeBuilder({ page }).withTags(tags).analyze();
          await info.attach('axe', {
            body: JSON.stringify(result),
            contentType: 'application/json',
          });
          expect(
            result.violations.map(({ id, nodes }) => ({
              id,
              targets: nodes.map((node) => node.target),
            })),
          ).toEqual([]);
        });
      }
    });
  }
}

for (const javaScriptEnabled of [false, true]) {
  test.describe('keyboard / reflow with JavaScript ' + javaScriptEnabled, () => {
    test.use({ javaScriptEnabled, colorScheme: 'dark', viewport: { width: 320, height: 844 } });

    for (const url of pages) {
      test(new URL(url).pathname, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
        await page.goto(url);
        const skip = page.locator('.skip');
        await page.keyboard.press('Tab');
        await expect(skip).toBeFocused();
        await expect(skip).toBeInViewport();
        await expect(skip).not.toHaveCSS('outline-style', 'none');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#main$/);
        await expect(page.locator('main h1')).toBeInViewport();
        await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          320,
        );
        if (url.endsWith(article)) {
          const code = page.locator('.prose pre');
          expect(
            await code.evaluateAll((blocks) =>
              blocks.some(
                (block) =>
                  block.scrollWidth > block.clientWidth &&
                  getComputedStyle(block).overflowX === 'auto',
              ),
            ),
          ).toBe(true);
        }
      });
    }
  });
}
