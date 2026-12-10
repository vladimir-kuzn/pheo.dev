import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, route, languages, colors } from './fixtures';

const reference = resolve('tests/visual/reference');
const manifest = JSON.parse(readFileSync('tests/visual/reference-manifest.json', 'utf8')) as {
  profile: { browser: string };
  files: { name: string; bytes: number; sha256: string; width: number; height: number }[];
};
const pages = [
  ['home', ''],
  ['archive', 'notes/'],
  ['article', 'notes/laravel-queues/'],
] as const;

test.beforeAll(() => {
  expect(manifest.files).toHaveLength(24);
  expect(readdirSync(reference).sort()).toEqual(manifest.files.map((file) => file.name).sort());
  for (const file of manifest.files) {
    const data = readFileSync(resolve(reference, file.name));
    expect(data.length).toBe(file.bytes);
    expect(createHash('sha256').update(data).digest('hex')).toBe(file.sha256);
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([file.width, file.height]);
  }
});

for (const device of ['desktop', 'mobile'] as const) {
  for (const locale of languages) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test.describe(device + ' ' + locale + ' ' + colorScheme, () => {
        test.use({
          viewport:
            device === 'desktop' ? { width: 1440, height: 900 } : { width: 390, height: 844 },
          locale: locale === 'ru' ? 'ru-RU' : 'en-US',
          colorScheme,
          isMobile: device === 'mobile',
          hasTouch: device === 'mobile',
          deviceScaleFactor: 1,
        });
        for (const [name, path] of pages) {
          test('V01 ' + name, async ({ page, browser }, info) => {
            expect(browser.version()).toBe(manifest.profile.browser);
            expect((await page.goto(route(locale, path)))?.ok()).toBe(true);
            await expect(page.locator('html')).toHaveAttribute('lang', locale);
            await expect(page.locator('body')).toHaveCSS('background-color', colors[colorScheme]);
            await page.evaluate(() => document.fonts.ready);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            const filename = [name, device, locale, colorScheme].join('-') + '.png';
            await expect(page).toHaveScreenshot(filename, {
              fullPage: true,
              animations: 'disabled',
              maxDiffPixels: 0,
              threshold: 0,
            });
            const actual = await page.screenshot({ fullPage: true, animations: 'disabled' });
            const expected = readFileSync(resolve(reference, filename));
            if (!actual.equals(expected)) {
              await info.attach('actual', { body: actual, contentType: 'image/png' });
              await info.attach('expected', { body: expected, contentType: 'image/png' });
            }
            expect(createHash('sha256').update(actual).digest('hex')).toBe(
              createHash('sha256').update(expected).digest('hex'),
            );
          });
        }
      });
    }
  }
}
