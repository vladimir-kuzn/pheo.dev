import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { Messages } from '../../src/i18n/index';
import { site } from '../../src/data/site';
import {
  test,
  guard,
  expect,
  origin,
  missingPage,
  languages,
  type Language,
  type Theme,
  article,
  routes,
  colors,
  textColors,
  themeColors,
  legacyAnchors,
  route,
  other,
} from './fixtures';

function translate(locale: Language): Messages {
  return JSON.parse(
    readFileSync(new URL('../../src/i18n/' + locale + '.json', import.meta.url), 'utf8'),
  );
}

async function staticTheme(page: Page, mode: Theme) {
  await expect(page.locator('body')).toHaveCSS('background-color', colors[mode]);
  const color = await page
    .locator('head meta[name="theme-color"]')
    .evaluateAll((tags) =>
      tags
        .find((tag) => matchMedia(tag.getAttribute('media') || 'all').matches)
        ?.getAttribute('content'),
    );
  expect(color).toBe(themeColors[mode]);
}

async function theme(
  page: Page,
  locale: Language,
  mode: Theme,
  override: Theme | null = null,
  storedPreference: string | null = override,
) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.locator('body')).toHaveCSS('background-color', colors[mode]);
  await expect(page.locator('body')).toHaveCSS('color', textColors[mode]);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    'content',
    themeColors[mode],
  );
  const button = page.locator('#theme-preference');
  const t = translate(locale);
  const label =
    (mode === 'dark' ? t.themeDark : t.themeLight) +
    (override === null ? ' (' + t.automaticPreference + ')' : '') +
    '. ' +
    (mode === 'dark' ? t.switchToLight : t.switchToDark);
  await expect(button).toHaveAttribute('aria-label', label);
  await expect(button).toHaveAccessibleName(label);
  await expect(button).toHaveAttribute('title', label);
  await expect(button).toHaveAttribute('data-mode', mode);
  await expect(button.locator('svg')).toHaveCount(2);
  await expect(button.locator('[data-theme-icon="' + mode + '"]')).toBeVisible();
  await expect(
    button.locator('[data-theme-icon="' + (mode === 'dark' ? 'light' : 'dark') + '"]'),
  ).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('pheo.theme'))).toBe(storedPreference);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function home(page: Page, locale: Language, mode: Theme, override: Theme | null = null) {
  const t = translate(locale);
  await expect(page).toHaveURL(route(locale));
  await expect(page.locator('h1')).toHaveText(t.name + '.');
  await expect(page.locator('#work h2')).toHaveText(t.projects);
  await expect(page.locator('#about a[href^="mailto:"]')).toHaveAttribute(
    'href',
    'mailto:' + site.email,
  );
  const cards = page.locator('#work .project');
  await expect(cards).toHaveCount(5);
  await expect(cards.locator('h3')).toHaveText([
    'FreshCraft',
    'Rent In Hand',
    'Everstyle',
    'Server Webhooks',
    'pheo.dev',
  ]);
  const links = [
    ['FreshCraft', 'https://freshcraft.org/', t.freshcraft],
    ['Rent In Hand', 'https://rentinhand.ru/', t.rentInHand],
    ['Server Webhooks', 'https://modrinth.com/project/qdAcOGwb', t.serverWebhooks],
    ['pheo.dev', site.source, t.pheo],
  ] as const;
  for (const [name, url, description] of links) {
    const card = page.locator('#work a.project').filter({
      has: page.getByRole('heading', { name, exact: true }),
    });
    await expect(card).toHaveAttribute('href', url);
    await expect(card.locator('.arrow')).toHaveCount(1);
    await expect(card.locator('p').first()).toHaveText(description);
  }
  const everstyle = page.locator('#work article.project');
  await expect(everstyle.getByRole('heading')).toHaveText('Everstyle');
  await expect(everstyle.locator('p').first()).toHaveText(t.everstyle);
  await expect(everstyle.locator('a, .arrow')).toHaveCount(0);
  await expect(everstyle).not.toHaveAttribute('href', /.+/);
  const group = page.locator('#language-preference');
  await expect(group).toHaveAttribute('aria-label', t.language);
  await expect(group.locator('a')).toHaveCount(2);
  await expect(group.locator('a[aria-current="page"]')).toHaveCount(1);
  await expect(group.locator('a[hreflang="' + locale + '"]')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('.preferences select')).toHaveCount(0);
  await theme(page, locale, mode, override);
}

async function switchLanguage(page: Page, locale: Language, keyboard = false) {
  const link = page.locator('#language-preference a[hreflang="' + locale + '"]');
  if (keyboard) await link.press('Enter');
  else await link.click();
}

for (const locale of languages) {
  for (const device of ['desktop', 'mobile'] as const) {
    test(
      'explicit locale survives preference changes and history navigation ' + locale + ' ' + device,
      async ({ page, browserName }) => {
        await page.setViewportSize(
          device === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        );
        test.info().annotations.push({
          type: 'viewport',
          description:
            device === 'mobile' && browserName === 'firefox'
              ? 'Firefox narrow viewport; isMobile unsupported'
              : device,
        });
        const opposite = other(locale);
        const toggle = page.locator('#theme-preference');
        expect((await page.goto(route(locale)))?.ok()).toBe(true);
        await home(page, locale, 'light');
        await page.evaluate((value) => localStorage.setItem('pheo.language', value), opposite);
        await page.reload();
        await home(page, locale, 'light');
        await page.emulateMedia({ colorScheme: 'dark' });
        await home(page, locale, 'dark');
        await switchLanguage(page, opposite);
        await toggle.click();
        await home(page, opposite, 'light', 'light');
        await page.reload();
        await home(page, opposite, 'light', 'light');
        await page.emulateMedia({ colorScheme: 'light' });
        await theme(page, opposite, 'light', 'light');
        await toggle.press('Enter');
        await home(page, opposite, 'dark', 'dark');
        await page.reload();
        await home(page, opposite, 'dark', 'dark');
        await switchLanguage(page, locale, true);
        await toggle.click();
        await home(page, locale, 'light');
        await page.reload();
        await home(page, locale, 'light');
        await page.emulateMedia({ colorScheme: 'dark' });
        await home(page, locale, 'dark');
        await toggle.click();
        await theme(page, locale, 'light', 'light');
        await toggle.click();
        await theme(page, locale, 'dark');
        await page.evaluate((value) => {
          Object.defineProperty(navigator, 'languages', { configurable: true, get: () => [value] });
          window.dispatchEvent(new Event('languagechange'));
        }, opposite);
        await home(page, locale, 'dark');
        expect(await page.evaluate(() => localStorage.getItem('pheo.language'))).toBe(locale);
        await switchLanguage(page, opposite);
        await home(page, opposite, 'dark');
        await page.goBack();
        await home(page, locale, 'dark');
        await page.goForward();
        await home(page, opposite, 'dark');
        await page.locator('nav a[href="#work"]').click();
        await expect(page).toHaveURL(/#work$/);
      },
    );

    test(
      'archive links, article language and contents navigation ' + locale + ' ' + device,
      async ({ page }) => {
        await page.setViewportSize(
          device === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        );
        await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
        await page.goto(route(locale));
        await page.locator('.section-heading a').click();
        await expect(page).toHaveURL(route(locale, 'notes/'));
        await expect(page.locator('.note-row').first()).toBeVisible();
        await page.locator('a.note-row[href="/' + locale + '/' + article + '"]').click();
        await expect(page).toHaveURL(route(locale, article));
        await expect(page.locator('.note-title')).toBeVisible();
        for (const language of ['ru', 'en'] as const) {
          await switchLanguage(page, language);
          await expect(page).toHaveURL(route(language, article));
          await expect(page.locator('.note-variant')).toHaveCount(1);
          await expect(page.locator('.note-variant')).toHaveAttribute('lang', language);
          await expect(page.locator('.note-meta time').first()).toHaveAttribute(
            'datetime',
            /^\d{4}-\d{2}-\d{2}$/,
          );
          await theme(page, language, 'dark');
          await page.locator('#theme-preference').click();
          await theme(page, language, 'light', 'light');
          await page.locator('#theme-preference').click();
          await theme(page, language, 'dark');
        }
        await page.locator('.back-link').click();
        await expect(page).toHaveURL(route('en', 'notes/'));
        await page.locator('.brand').click();
        await expect(page).toHaveURL(route('en'));
      },
    );
  }
}

test.describe('mobile touch', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'Firefox does not support isMobile');
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
  });

  for (const locale of languages) {
    test('touch navigation and preferences ' + locale, async ({ page }) => {
      const opposite = other(locale);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect((await page.goto(route(locale)))?.ok()).toBe(true);
      await home(page, locale, 'light');

      // Check the hit area, including its invisible extension, rather than the painted icon.
      for (const control of await page.locator('.languages a, .theme-toggle').all()) {
        expect(
          await control.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const dx = element.matches('button') ? 21 : 15;
            const x = box.x + box.width / 2;
            const y = box.y + box.height / 2;
            return [-dx, dx].every((offsetX) =>
              [-21, 21].every((offsetY) =>
                element.contains(document.elementFromPoint(x + offsetX, y + offsetY)),
              ),
            );
          }),
        ).toBe(true);
      }

      await page.evaluate(() => {
        document.addEventListener(
          'touchstart',
          () => {
            document.documentElement.dataset.touchObserved = 'true';
          },
          { once: true },
        );
      });
      await page.locator('#theme-preference').tap();
      await expect(page.locator('html')).toHaveAttribute('data-touch-observed', 'true');
      await home(page, locale, 'dark', 'dark');
      await page.reload();
      await home(page, locale, 'dark', 'dark');

      const languageLink = (language: Language) =>
        page.locator('#language-preference a[hreflang="' + language + '"]');
      await languageLink(opposite).tap();
      await home(page, opposite, 'dark', 'dark');
      expect(await page.evaluate(() => localStorage.getItem('pheo.language'))).toBe(opposite);

      await page.locator('.section-heading a').tap();
      await expect(page).toHaveURL(route(opposite, 'notes/'));
      await page.locator('a.note-row[href="/' + opposite + '/' + article + '"]').tap();
      await expect(page).toHaveURL(route(opposite, article));
      await expect(page.locator('.note-variant')).toHaveAttribute('lang', opposite);

      await languageLink(locale).tap();
      await expect(page).toHaveURL(route(locale, article));
      await theme(page, locale, 'dark', 'dark');
      await page.locator('.back-link').tap();
      await expect(page).toHaveURL(route(locale, 'notes/'));
      await page.locator('.brand').tap();
      await home(page, locale, 'dark', 'dark');
    });
  }
});

const negotiation: { tags: string[]; saved: string | null; expected: Language }[] = [
  { tags: ['ru-RU'], saved: null, expected: 'ru' },
  { tags: ['en-US'], saved: null, expected: 'en' },
  { tags: ['fr-FR', 'ru-RU'], saved: null, expected: 'ru' },
  { tags: ['de-DE'], saved: null, expected: 'en' },
  { tags: ['ru-RU'], saved: 'en', expected: 'en' },
  { tags: ['en-US'], saved: 'ru', expected: 'ru' },
  { tags: ['ru-RU'], saved: 'corrupt', expected: 'ru' },
];
for (const scenario of negotiation) {
  const preference = scenario.saved ?? 'none';
  test(`root selects ${scenario.expected} for ${scenario.tags.join(', ')} with saved language ${preference}`, async ({
    page,
  }) => {
    await page.addInitScript(
      (tags) => Object.defineProperty(navigator, 'languages', { get: () => tags }),
      scenario.tags,
    );
    if (scenario.saved !== null) {
      await page.goto(route('en'));
      await page.evaluate((value) => localStorage.setItem('pheo.language', value), scenario.saved);
    }
    await page.goto(origin + '/?from=test#about');
    await expect(page).toHaveURL(route(scenario.expected) + '?from=test#about');
    await expect(page.locator('html')).toHaveAttribute('lang', scenario.expected);
    const explicit = other(scenario.expected);
    await page.goto(route(explicit));
    await expect(page).toHaveURL(route(explicit));
    await switchLanguage(page, explicit);
    await expect(page).toHaveURL(route(explicit));
    expect(await page.evaluate(() => localStorage.getItem('pheo.language'))).toBe(explicit);
    await page.goto(origin + '/');
    await expect(page).toHaveURL(route(explicit));
  });
}

test('language and theme controls work with storage blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
    Object.defineProperty(navigator, 'languages', { get: () => ['ru-RU'] });
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(origin + '/');
  await expect(page).toHaveURL(route('ru'));
  await switchLanguage(page, 'en');
  await expect(page).toHaveURL(route('en'));
  await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
  await page.locator('#theme-preference').press('Space');
  await expect(page.locator('body')).toHaveCSS('background-color', colors.light);
  await page.locator('#theme-preference').press('Enter');
  await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
});

test('legacy article redirects preserve headings and query strings', async ({ page }) => {
  for (const locale of languages) {
    for (const anchor of legacyAnchors[locale]) {
      await page.goto(origin + '/' + article + '#' + encodeURIComponent(anchor));
      await expect(page).toHaveURL(route(locale, article) + '#' + encodeURIComponent(anchor));
      await expect(page.locator('[id="' + anchor + '"]')).toBeVisible();
    }
  }
  await page.goto(origin + '/' + article + '#ru-not-a-known-fragment');
  await expect(page).toHaveURL(route('en', article) + '#ru-not-a-known-fragment');
  await page.goto(origin + '/notes/?from=old');
  await expect(page).toHaveURL(route('en', 'notes/') + '?from=old');
});

test('tabs synchronize manual and automatic themes', async ({ context, page }) => {
  const second = await context.newPage();
  await page.goto(route('en'));
  await second.goto(route('ru'));
  await theme(page, 'en', 'light');
  await theme(second, 'ru', 'light');
  await page.locator('#theme-preference').click();
  await theme(page, 'en', 'dark', 'dark');
  await theme(second, 'ru', 'dark', 'dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await theme(page, 'en', 'dark', 'dark');
  await page.locator('#theme-preference').click();
  await theme(page, 'en', 'light', 'light');
  await theme(second, 'ru', 'light', 'light');
  await page.locator('#theme-preference').click();
  await theme(page, 'en', 'dark');
  await theme(second, 'ru', 'light');
  await page.evaluate(() => localStorage.setItem('pheo.theme', 'invalid'));
  await theme(second, 'ru', 'light', null, 'invalid');
  await page.reload();
  await theme(page, 'en', 'dark', null, 'invalid');
  await page.evaluate(() => localStorage.clear());
  await theme(second, 'ru', 'light');
});

for (const system of ['light', 'dark'] as const) {
  test('first frame respects the stored override on system theme ' + system, async ({ page }) => {
    const override = system === 'light' ? 'dark' : 'light';
    await page.emulateMedia({ colorScheme: system });
    await page.addInitScript((value) => {
      localStorage.setItem('pheo.theme', value);
      const promise = new Promise((resolve) =>
        requestAnimationFrame(() =>
          resolve({
            override: document.documentElement.dataset.theme,
            meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
          }),
        ),
      );
      Object.defineProperty(window, '__firstThemeFrame', { value: promise });
    }, override);
    expect((await page.goto(route('en')))?.ok()).toBe(true);
    expect(await page.evaluate(() => Reflect.get(window, '__firstThemeFrame'))).toEqual({
      override,
      meta: themeColors[override],
    });
    await theme(page, 'en', override, override);
  });
}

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
      if (!javascript) {
        await page.goto(origin + '/notes/');
        await expect(page).toHaveURL(route('en', 'notes/'));
        await page.goto(origin + '/' + article);
        await expect(page).toHaveURL(route('en', article));
      }
      for (const locale of languages) {
        for (const path of routes) {
          expect((await page.goto(route(locale, path)))?.ok()).toBe(true);
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await expect(page.locator('h1')).toBeVisible();
          await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
          await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
            'content',
            'https://pheo.dev/assets/social-preview.png',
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
      expect(requests.filter((url) => url.includes('/assets/social-preview.png'))).toEqual([]);
      const response = await request.get(origin + '/assets/social-preview.png');
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toBe('image/png');
      const bytes = await response.body();
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
      if (javascript) {
        const dimensions = await page.evaluate(async () => {
          const image = new Image();
          image.src = '/assets/social-preview.png';
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        });
        expect(dimensions).toEqual([1200, 630]);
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
