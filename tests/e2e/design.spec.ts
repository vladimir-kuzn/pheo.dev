import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import {
  article,
  projectPage,
  expect,
  guard,
  languages,
  route,
  routes,
  test,
  type Language,
  type Theme,
} from './fixtures';

const output = resolve(process.env.DESIGN_OUTPUT ?? 'test-artifacts/design');
const widths = [320, 360, 390, 540, 640, 768, 1024, 1280, 1440, 1920, 2560];

function report(name: string, data: unknown) {
  mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output, name + '.json'), JSON.stringify(data, null, 2));
}

async function backgroundReady(page: Page) {
  // Returning from print/forced colors starts a new CSS image load. Let it finish
  // before navigation or context teardown so the network guard sees real failures.
  await page.evaluate(async () => {
    const image = new Image();
    image.src = '/assets/grain.svg';
    await image.decode();
  });
}

async function dimensions(page: Page, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  return measure(page);
}

function measure(page: Page) {
  return page.evaluate(() => ({
    width: innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
}

async function doubleText(page: Page) {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.evaluate(() => {
    // Measure all nodes before changing inherited sizes.
    const nodes = document.querySelectorAll('header, header *, main, main *, footer, footer *');
    const sizes = Array.from(nodes)
      .filter((el) => el instanceof HTMLElement)
      .map((el) => ({ el, size: parseFloat(getComputedStyle(el).fontSize) }));
    for (const { el, size } of sizes) el.style.fontSize = size * 2 + 'px';
  });
  return measure(page);
}

async function keyboardFocus(page: Page) {
  const targets = await page.locator('a[href], button:not([disabled])').evaluateAll((nodes) =>
    nodes
      .filter((el) => el.getClientRects().length && el.tabIndex >= 0)
      .map((el, index) => {
        el.dataset.focusProbe = String(index);
        return String(index);
      }),
  );
  expect(targets.length).toBeGreaterThan(0);
  const seen = new Set<string>();
  for (let step = 0; step < targets.length + 20 && seen.size < targets.length; step++) {
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!(el instanceof HTMLElement) || !el.dataset.focusProbe) return null;
      const style = getComputedStyle(el);
      return {
        id: el.dataset.focusProbe,
        visible: el.matches(':focus-visible'),
        outline: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
      };
    });
    if (!focus) continue;
    const label = 'Tab target ' + focus.id + ' on ' + page.url();
    expect(focus.visible, label).toBe(true);
    expect(['none', 'hidden'], label).not.toContain(focus.outline);
    expect(focus.width, label).toBeGreaterThanOrEqual(2);
    seen.add(focus.id);
  }
  expect(seen).toEqual(new Set(targets));
  return seen.size;
}

async function printPages(page: Page, locale: Language, theme: Theme) {
  for (const path of ['', article, projectPage]) {
    expect((await page.goto(route(locale, path)))?.ok()).toBe(true);
    for (const mode of ['auto', 'light', 'dark']) {
      await page.evaluate((value) => {
        if (value === 'auto') delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = value;
      }, mode);
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(page.locator('body')).toHaveCSS('background-image', 'none');
      await expect(page.locator('body')).toHaveCSS('color', 'rgb(0, 0, 0)');
      await expect(page.locator('.site-header')).toBeHidden();
      await expect(page.locator('.site-footer')).toBeHidden();
      await expect(page.locator('main h1')).toBeVisible();
      expect(
        await page
          .locator('html')
          .evaluate((el) => getComputedStyle(el).getPropertyValue('--ink').trim()),
      ).toBe('#000');
      if (path === article) {
        const blocks = page.locator('.prose .astro-code');
        expect(await blocks.count()).toBeGreaterThan(0);
        for (const block of await blocks.all()) {
          const palette = await block.evaluate((el) => {
            const style = getComputedStyle(el);
            const sample = document.createElement('span');
            sample.style.color = style.getPropertyValue('--shiki-light');
            sample.style.backgroundColor = style.getPropertyValue('--shiki-light-bg');
            el.append(sample);
            const expected = getComputedStyle(sample);
            const colors = {
              actual: [style.color, style.backgroundColor],
              expected: [expected.color, expected.backgroundColor],
            };
            sample.remove();
            return colors;
          });
          expect(palette.actual).toEqual(palette.expected);
        }
      }
      const name = path === projectPage ? 'project' : path ? 'article' : 'home';
      await page.pdf({
        path: resolve(output, `print-${locale}-${theme}-${mode}-${name}.pdf`),
        format: 'A4',
        printBackground: true,
      });
      await page.emulateMedia({ media: 'screen' });
      await backgroundReady(page);
    }
  }
}

for (const locale of languages) {
  for (const theme of ['light', 'dark'] as const) {
    test.describe(`${locale} ${theme}`, () => {
      test('responsive widths, text resize, sequential keyboard focus and print', async ({
        browser,
      }) => {
        const results = [];
        const issues = [];
        const focus = [];
        const failures: string[] = [];
        const context = await browser.newContext({
          locale,
          colorScheme: theme,
          deviceScaleFactor: 1,
        });
        try {
          await guard(context, failures);
          const page = await context.newPage();
          for (const path of routes) {
            const url = route(locale, path);
            const state = { locale, theme, route: path };
            expect((await page.goto(url))?.ok(), url).toBe(true);
            for (const width of widths) {
              const size = await dimensions(page, width);
              const record = { ...state, ...size };
              expect(size.width).toBe(width);
              results.push(record);
              if (Math.max(size.document, size.body) > width) issues.push({ overflow: record });
              if (width === 320 || width === 2560) {
                const name = path.slice(0, -1).replaceAll('/', '-') || 'home';
                await page.screenshot({
                  path: resolve(output, `${locale}-${theme}-${name}-${width}.png`),
                  fullPage: true,
                  animations: 'disabled',
                });
              }
            }
            // Equivalent layout viewport at 400% zoom on a 1280px display.
            if ((await dimensions(page, 320, 256)).document > 320)
              issues.push({ reflow: [locale, theme, path] });
            const size = await doubleText(page);
            results.push({ textResize: 200, ...state, ...size });
            if (Math.max(size.document, size.body) > 640)
              issues.push({ textResizeOverflow: [locale, theme, path, size] });
            await page.reload();
            if ((await dimensions(page, 844, 390)).document > 844)
              issues.push({ landscape: [locale, theme, path] });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            for (const forcedColors of ['none', 'active'] as const) {
              await page.emulateMedia({ forcedColors });
              await page.reload();
              if (forcedColors === 'active') {
                await expect(page.locator('body')).toHaveCSS('background-image', 'none');
              }
              const label = `Tab through ${url} ${theme} forced colors ${forcedColors}`;
              const targets = await test.step(label, () => keyboardFocus(page));
              focus.push({ ...state, forcedColors, targets });
            }
            await page.emulateMedia({ forcedColors: 'none' });
            await backgroundReady(page);
          }
          await test.step(`Print ${locale} ${theme}`, () => printPages(page, locale, theme));
        } finally {
          await context.close();
        }
        report(`focus-${locale}-${theme}`, focus);
        issues.push(...failures);
        report(`responsive-${locale}-${theme}`, { results, issues });
        expect(focus).toHaveLength(routes.length * 2);
        expect(results).toHaveLength(routes.length * (widths.length + 1));
        expect(issues).toEqual([]);
      });
    });
  }
}

function luminance(gray: number) {
  const value = gray / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [390, 1440]) {
    test(`grain follows the document and preserves contrast at ${width}px in ${colorScheme}`, async ({
      page,
      context,
    }) => {
      const period = 2560;
      const height = 640;
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto(route('en', article));
      const body = page.locator('body');
      // Browsers may serialize identical layer values as a single repeated value.
      await expect(body).toHaveCSS('background-attachment', /^scroll(?:, scroll)*$/);
      await expect(body).toHaveCSS('background-repeat', /^repeat(?:, repeat)*$/);
      await expect(body).toHaveCSS(
        'background-blend-mode',
        'overlay, normal, normal, normal, normal, normal',
      );
      await expect(body).toHaveCSS(
        'background-size',
        '128px 128px, 100% 2560px, 100% 2560px, 100% 2560px, 100% 2560px, 100% 2560px',
      );

      const foregrounds = await body.evaluate((el) => {
        const style = getComputedStyle(el);
        return ['--ink', '--muted', '--accent'].map((role) => {
          const color = style.getPropertyValue(role).trim();
          const component = color.length === 4 ? color.charAt(1).repeat(2) : color.slice(1, 3);
          return parseInt(component, 16);
        });
      });
      // Isolate the real background from text and extend the article beyond one repeat.
      await page.locator('.shell').evaluate((shell) => {
        shell.style.visibility = 'hidden';
        shell.style.minHeight = '3200px';
      });

      const decoder = await context.newPage();
      try {
        let minimum = 255;
        let maximum = 0;
        let first: Buffer = Buffer.alloc(0);
        for (const offset of [0, 640, 1280, 1920, period]) {
          await page.evaluate((y) => window.scrollTo(0, y), offset);
          await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(offset);
          const screenshot = await page.screenshot({ animations: 'disabled' });
          if (offset === 0) first = screenshot;
          if (offset === 640) expect(screenshot.equals(first)).toBe(false);
          if (offset === period) expect(screenshot.equals(first)).toBe(true);

          const range = await decoder.evaluate(async (base64) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + base64;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas context unavailable');
            ctx.drawImage(image, 0, 0);
            const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
            let min = 255;
            let max = 0;
            let chroma = 0;
            for (let i = 0; i < data.length; i += 4) {
              const red = data[i];
              const green = data[i + 1];
              const blue = data[i + 2];
              if (red === undefined || green === undefined || blue === undefined)
                throw new Error('Incomplete RGB pixel');
              min = Math.min(min, red, green, blue);
              max = Math.max(max, red, green, blue);
              chroma = Math.max(chroma, Math.abs(red - green), Math.abs(red - blue));
            }
            const center = new Set<number>();
            for (let y = 0; y < 32; y++) {
              for (let x = canvas.width / 2 - 10; x < canvas.width / 2 + 10; x++) {
                const sample = data[(y * canvas.width + x) * 4];
                if (sample === undefined) throw new Error('Missing center sample');
                center.add(sample);
              }
            }
            return { min, max, chroma, center: [...center] };
          }, screenshot.toString('base64'));
          // Multiple translucent layers can accumulate two levels of compositor
          // rounding between channels. Contrast uses the worst channel above.
          expect(range.chroma).toBeLessThanOrEqual(2);
          // The unlit center at the top must stay pure, without grain lifting black
          // or darkening white. Grain appears only inside the gradient midtones.
          if (offset === 0) expect(range.center).toEqual([colorScheme === 'dark' ? 0 : 255]);
          minimum = Math.min(minimum, range.min);
          maximum = Math.max(maximum, range.max);
        }
        const worst = luminance(colorScheme === 'dark' ? maximum : minimum);
        for (const foreground of foregrounds) {
          const text = luminance(foreground);
          const ratio = (Math.max(text, worst) + 0.05) / (Math.min(text, worst) + 0.05);
          expect(
            ratio,
            `Foreground ${foreground} on the worst rendered background`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      } finally {
        await decoder.close();
      }
    });
  }
}

test.describe('touch layout', () => {
  test.use({
    viewport: { width: 320, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
  });
  test('long content scrolls locally and preference controls fit', async ({ page }) => {
    await page.goto(route('ru', article));
    await page.locator('.prose').evaluate((prose) => {
      const p = document.createElement('p');
      p.textContent = 'Сверхдлинноеслово'.repeat(30);
      prose.append(p);
    });
    await expect(page.locator('.prose table')).toHaveCSS('display', 'table');
    for (const selector of ['.prose > pre:first-of-type', '.prose .table-scroll']) {
      expect(
        await page.locator(selector).evaluate((el) => {
          el.scrollLeft = 20;
          return (
            el.scrollWidth > el.clientWidth &&
            getComputedStyle(el).overflowX === 'auto' &&
            el.scrollLeft > 0
          );
        }),
        selector,
      ).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await page.goto(route('ru'));
    for (const selector of ['#theme-preference', '#language-preference a']) {
      const controls = await page.locator(selector).all();
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) {
        const box = await control.boundingBox();
        expect(box?.width, selector).toBeGreaterThanOrEqual(24);
        expect(box?.height, selector).toBeGreaterThanOrEqual(24);
      }
    }
    report(
      'touch-targets',
      await page.locator('a, button').evaluateAll((nodes) =>
        nodes
          .filter((el) => el.getClientRects().length)
          .map((el) => ({
            text: el.textContent?.trim(),
            width: el.getBoundingClientRect().width,
            height: el.getBoundingClientRect().height,
          })),
      ),
    );
  });
});

async function checkDiagram(diagram: Locator, columns: number[]) {
  await expect(diagram.locator('figcaption')).toBeVisible();
  const rows = await diagram.locator('.flow-row').evaluateAll((elements) =>
    elements.map((row) => {
      const connector = (pseudo: string) => {
        const style = getComputedStyle(row, pseudo);
        return style.content !== 'none' && parseFloat(style.borderLeftWidth) > 0
          ? parseFloat(style.height)
          : 0;
      };
      const { top, bottom } = row.getBoundingClientRect();
      return {
        top,
        bottom,
        above: connector('::before'),
        below: connector('::after'),
        cards: Array.from(row.children, (card) => {
          const { top, left, right } = card.getBoundingClientRect();
          const arrow = getComputedStyle(card, '::before');
          return {
            top,
            left,
            right,
            overflow: card.scrollWidth > card.clientWidth,
            arrow: arrow.content !== 'none' && parseFloat(arrow.borderTopWidth) > 0,
          };
        }),
      };
    }),
  );
  expect(rows.map((row) => row.cards.length)).toEqual(columns);
  for (const [i, row] of rows.entries()) {
    for (const card of row.cards) {
      expect(card.overflow).toBe(false);
      expect(card.arrow).toBe(i > 0);
    }
    const [left, right] = row.cards;
    if (left && right) {
      expect(right.top).toBe(left.top);
      expect(right.left).toBeGreaterThan(left.right);
    }
    const previous = rows[i - 1];
    if (previous) {
      expect(previous.below).toBeGreaterThan(0);
      expect(row.above).toBeGreaterThan(0);
      expect(row.top - previous.bottom).toBeCloseTo(previous.below + row.above, 1);
    }
  }
}

for (const locale of languages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    for (const width of [320, 1440]) {
      test(`FreshCraft diagrams ${locale} ${colorScheme} ${width}px`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        expect((await page.goto(route(locale, 'projects/freshcraft/')))?.ok()).toBe(true);
        await page.evaluate(() => document.fonts.ready);
        const diagrams = page.locator('.prose figure.flow');
        await expect(diagrams).toHaveCount(2);
        await checkDiagram(diagrams.nth(0), [2, 1, 1, 1, 2]);
        await checkDiagram(diagrams.nth(1), [1, 1, 2, 1, 2]);
        // Only the reference platform has the pinned Chromium font metrics.
        if (process.platform === 'linux' && process.arch === 'x64') {
          for (const [index, name] of ['architecture', 'payments'].entries()) {
            await expect(diagrams.nth(index)).toHaveScreenshot(
              `freshcraft-${name}-${locale}-${colorScheme}-${width}.png`,
              { threshold: 0, maxDiffPixels: 0 },
            );
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
        for (const id of ['architecture', 'payments', 'gaming-services', 'async-processing']) {
          await expect(page.locator('#' + id)).toBeVisible();
          await expect(page.locator('a[href="#' + id + '"]').first()).toBeVisible();
        }
        await info.attach('freshcraft-' + locale + '-' + colorScheme + '-' + width, {
          body: await page.screenshot({ fullPage: true, animations: 'disabled' }),
          contentType: 'image/png',
        });
      });
    }
  }
}
