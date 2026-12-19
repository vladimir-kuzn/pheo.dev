import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export async function checkImageLayout(artifact, article, imageUrl) {
  const { chromium } = await import('@playwright/test');
  const origin = 'http://127.0.0.1:4173';
  const pageUrl = origin + '/en/notes/fixture-image/';
  const figureUrl = origin + imageUrl;
  const browser = await chromium.launch();
  const { promise: imageResponse, resolve: releaseImage } = Promise.withResolvers();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url === pageUrl) return route.fulfill({ contentType: 'text/html', body: article });
      if (url === origin + '/assets/grain.svg')
        return route.fulfill({ path: resolve(artifact, 'assets/grain.svg') });
      if (url === figureUrl) {
        await imageResponse;
        return route.fulfill({ path: resolve(artifact, 'assets/review figure.png') });
      }
      return route.abort();
    });

    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    const image = page.getByRole('img', { name: 'Example image' });
    const nextHeading = page.getByRole('heading', { name: 'After the image' });
    const before = await nextHeading.boundingBox();
    const imageBefore = await image.boundingBox();
    assert(before && imageBefore && imageBefore.height > 100 && imageBefore.width < 390);
    assert.equal(await image.evaluate((img) => img.naturalWidth), 0);
    releaseImage();
    await page.waitForLoadState('load');
    assert.equal(await image.evaluate((img) => img.naturalWidth), 1200);
    assert.deepEqual(await nextHeading.boundingBox(), before);
    assert.deepEqual(await image.boundingBox(), imageBefore);
    console.log('PASS: article reserves image space at 390px before the response');
  } finally {
    releaseImage();
    await browser.close();
  }
}

export async function checkScrollRegions(artifact) {
  const { chromium, firefox, webkit, expect } = await import('@playwright/test');
  const url = 'http://127.0.0.1:4173/en/notes/markdown-playground/';
  const projectUrl = new URL(url).origin + '/en/projects/pheo-dev/';
  const projectBody = readFileSync(resolve(artifact, 'en/projects/pheo-dev/index.html'));
  const body = readFileSync(resolve(artifact, 'en/notes/markdown-playground/index.html'));
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const javaScriptEnabled of [false, true]) {
        const page = await browser.newPage({
          javaScriptEnabled,
          reducedMotion: 'reduce',
          viewport: { width: 320, height: 800 },
        });
        await page.route('**/*', (r) => {
          if (r.request().url() === projectUrl)
            return r.fulfill({ contentType: 'text/html', body: projectBody });
          if (r.request().url() === url) return r.fulfill({ contentType: 'text/html', body });
          const path = new URL(r.request().url()).pathname;
          if (path === '/assets/grain.svg' || path === '/assets/favicon.svg')
            return r.fulfill({ path: resolve(artifact, '.' + path) });
          return r.abort();
        });
        await page.goto(projectUrl);
        const projectCode = page
          .locator('.prose pre')
          .filter({ hasText: 'A long line that scrolls on a phone' });
        const projectTable = page.getByRole('group', { name: 'Table 1' });
        const projectRegions = [projectCode, projectTable];
        for (const region of projectRegions) await expect(region).toHaveAttribute('tabindex', '0');
        await page.setViewportSize({ width: 1280, height: 800 });
        for (const region of projectRegions) {
          if (javaScriptEnabled) await expect(region).not.toHaveAttribute('tabindex');
          else await expect(region).toHaveAttribute('tabindex', '0');
        }
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(url);
        const code = page.getByRole('group', { name: 'Code example 1' });
        const table = page.getByRole('group', { name: 'Table 1' });
        await expect(table.getByRole('table')).toHaveCSS('display', 'table');
        await expect(table.getByRole('columnheader')).toHaveCount(4);
        await expect(table.getByRole('cell')).toHaveCount(12);
        for (const region of [table, code]) {
          // The article has links between the two regions. Check each tab stop independently.
          await region.focus();
          await page.keyboard.press('Shift+Tab');
          await expect(region).not.toBeFocused();
          await page.keyboard.press('Tab');
          await expect(region).toBeFocused();
          await expect(region).toHaveCSS('outline-style', 'solid');
          await page.keyboard.down('ArrowRight');
          const label = await region.getAttribute('aria-label');
          await expect
            .poll(() => region.evaluate((n) => n.scrollLeft), {
              message: engine.name() + ' JS=' + javaScriptEnabled + ' scroll ' + label,
            })
            .toBeGreaterThan(0);
          await page.keyboard.up('ArrowRight');
          assert.equal(await page.evaluate(() => globalThis.scrollX), 0);
        }
        if (javaScriptEnabled) {
          await page.setViewportSize({ width: 1280, height: 800 });
          for (const region of [code, table]) {
            await expect(region).not.toHaveAttribute('tabindex');
            assert(await region.evaluate((n) => n.scrollWidth <= n.clientWidth));
          }
          await page.setViewportSize({ width: 320, height: 800 });
          for (const region of [code, table]) await expect(region).toHaveAttribute('tabindex', '0');
        }
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
  console.log(
    'PASS: keyboard scrolling and native table roles in three engines, with and without JS',
  );
}
