import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, route, languages, colors } from './fixtures';

const reference = resolve('tests/visual/reference');
const approved = resolve('tests/visual/approved');
type ReferenceImage = {
  name: string;
  bytes: number;
  sha256: string;
  width: number;
  height: number;
};
const manifest = JSON.parse(readFileSync('tests/visual/reference-manifest.json', 'utf8')) as {
  profile: { browser: string };
  files: ReferenceImage[];
  approved: { files: ReferenceImage[] };
};
const approvedNames = new Set(manifest.approved.files.map((file) => file.name));
const pages = [
  ['home', ''],
  ['archive', 'notes/'],
  ['article', 'notes/laravel-queues/'],
] as const;

// Full-page Chromium captures share renderer resources; serialize the visual matrix.
test.describe.configure({ mode: 'default' });

test.beforeAll(() => {
  expect(manifest.files).toHaveLength(24);
  expect([...approvedNames].sort()).toEqual([
    'article-desktop-en-dark.png',
    'article-desktop-ru-dark.png',
    'article-mobile-en-dark.png',
    'article-mobile-ru-dark.png',
  ]);
  for (const [directory, files] of [
    [reference, manifest.files],
    [approved, manifest.approved.files],
  ] as const) {
    expect(readdirSync(directory).sort()).toEqual(files.map((file) => file.name).sort());
    for (const file of files) {
      const data = readFileSync(resolve(directory, file.name));
      expect(data.length).toBe(file.bytes);
      expect(createHash('sha256').update(data).digest('hex')).toBe(file.sha256);
      expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([file.width, file.height]);
    }
  }
});

test('revealing the theme control preserves header and main geometry', async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(route('en'));
    const button = page.locator('#theme-preference');
    await expect(button).toBeVisible();
    const landmarks = [
      page.locator('.site-header'),
      page.locator('.languages'),
      page.getByRole('main'),
    ];
    const geometry = () => Promise.all(landmarks.map((landmark) => landmark.boundingBox()));
    const initialized = await geometry();

    await button.evaluate((element) => element.setAttribute('hidden', ''));
    await expect(button).toBeHidden();
    expect(await geometry()).toEqual(initialized);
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
          test(name + ' matches the reference image', async ({ page, browser }, info) => {
            expect(browser.version()).toBe(manifest.profile.browser);
            expect((await page.goto(route(locale, path)))?.ok()).toBe(true);
            await expect(page.locator('html')).toHaveAttribute('lang', locale);
            await expect(page.locator('body')).toHaveCSS('background-color', colors[colorScheme]);
            await page.evaluate(() => document.fonts.ready);
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            ).toBe(true);
            const filename = [name, device, locale, colorScheme].join('-') + '.png';
            const actual = await page.screenshot({ fullPage: true, animations: 'disabled' });
            const expected = readFileSync(
              resolve(approvedNames.has(filename) ? approved : reference, filename),
            );
            if (!actual.equals(expected)) {
              await info.attach('actual', { body: actual, contentType: 'image/png' });
              await info.attach('expected', { body: expected, contentType: 'image/png' });
              // Decode test images outside the site's CSP-protected document.
              const comparison = await page.context().newPage();
              const difference = await comparison
                .evaluate(
                  async ({ actualUrl, expectedUrl }) => {
                    async function decode(url: string) {
                      const image = new Image();
                      image.src = url;
                      await image.decode();
                      const canvas = document.createElement('canvas');
                      canvas.width = image.width;
                      canvas.height = image.height;
                      const context = canvas.getContext('2d');
                      if (!context) throw new Error('Canvas context unavailable');
                      context.drawImage(image, 0, 0);
                      return {
                        width: image.width,
                        height: image.height,
                        pixels: context.getImageData(0, 0, image.width, image.height).data,
                      };
                    }
                    const a = await decode(actualUrl);
                    const b = await decode(expectedUrl);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(a.width, b.width);
                    canvas.height = Math.max(a.height, b.height);
                    const context = canvas.getContext('2d');
                    if (!context) throw new Error('Canvas context unavailable');
                    const diff = context.createImageData(canvas.width, canvas.height);
                    let changedPixels = 0;
                    for (let y = 0; y < canvas.height; y++) {
                      for (let x = 0; x < canvas.width; x++) {
                        const i = (y * canvas.width + x) * 4;
                        const ai = (y * a.width + x) * 4;
                        const bi = (y * b.width + x) * 4;
                        const inActual = x < a.width && y < a.height;
                        const inExpected = x < b.width && y < b.height;
                        const changed =
                          inActual !== inExpected ||
                          (inActual &&
                            (a.pixels[ai] !== b.pixels[bi] ||
                              a.pixels[ai + 1] !== b.pixels[bi + 1] ||
                              a.pixels[ai + 2] !== b.pixels[bi + 2] ||
                              a.pixels[ai + 3] !== b.pixels[bi + 3]));
                        if (!changed) continue;
                        changedPixels++;
                        diff.data[i] = 255;
                        diff.data[i + 3] = 255;
                      }
                    }
                    if (!changedPixels) return { changedPixels, image: null };
                    context.putImageData(diff, 0, 0);
                    return { changedPixels, image: canvas.toDataURL('image/png').split(',')[1] };
                  },
                  {
                    actualUrl: 'data:image/png;base64,' + actual.toString('base64'),
                    expectedUrl: 'data:image/png;base64,' + expected.toString('base64'),
                  },
                )
                .finally(() => comparison.close());
              if (difference.image) {
                await info.attach('diff', {
                  body: Buffer.from(difference.image, 'base64'),
                  contentType: 'image/png',
                });
              }
              expect(difference.changedPixels, 'Exact RGBA comparison').toBe(0);
            }
          });
        }
      });
    }
  }
}
