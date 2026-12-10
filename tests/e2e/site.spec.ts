import type { Page } from '@playwright/test';
import {
  test,
  expect,
  origin,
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

async function theme(page: Page, locale: Language, mode: Theme, override: Theme | null = null) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.locator('body')).toHaveCSS('background-color', colors[mode]);
  await expect(page.locator('body')).toHaveCSS('color', textColors[mode]);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    'content',
    themeColors[mode],
  );
  const button = page.locator('#theme-preference');
  const label = locale === 'en' ? /^Theme:/ : /^Тема:/;
  await expect(button).toHaveAttribute('aria-label', label);
  await expect(button).toHaveAttribute('title', label);
  await expect(button).toHaveAttribute('data-mode', mode);
  await expect(button.locator('svg')).toHaveCount(2);
  await expect(button.locator('[data-theme-icon="' + mode + '"]')).toBeVisible();
  await expect(
    button.locator('[data-theme-icon="' + (mode === 'dark' ? 'light' : 'dark') + '"]'),
  ).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('pheo.theme'))).toBe(override);
  expect(
    (await button.getAttribute('title'))?.includes(locale === 'en' ? '(Auto)' : '(Авто)'),
  ).toBe(override === null);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function home(page: Page, locale: Language, mode: Theme, override: Theme | null = null) {
  await expect(page).toHaveURL(route(locale));
  await expect(page.locator('h1')).toHaveText(
    locale === 'en' ? 'Vladimir Kuznetsov.' : 'Владимир Кузнецов.',
  );
  await expect(page.locator('#work h2')).toHaveText(
    locale === 'en' ? 'Selected projects' : 'Избранные проекты',
  );
  await expect(page.locator('.project')).toHaveCount(2);
  await expect(page.locator('.skill')).toHaveCount(4);
  const group = page.locator('#language-preference');
  await expect(group).toHaveAttribute('aria-label', locale === 'en' ? 'Language' : 'Язык');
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
      'E2E-01 explicit locale, preferences and history ' + locale + ' ' + device,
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
      'E2E-02 archive, article, language and anchors ' + locale + ' ' + device,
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
        await expect(page.locator('.note-title span')).toHaveText(/Laravel/);
        await expect(page.locator('.note-variant pre')).toHaveCount(4);
        await expect(page.locator('.note-toc li')).toHaveCount(5);
        for (const language of ['ru', 'en'] as const) {
          await switchLanguage(page, language);
          await expect(page).toHaveURL(route(language, article));
          await expect(page.locator('.note-variant')).toHaveCount(1);
          await expect(page.locator('.note-variant')).toHaveAttribute('lang', language);
          await expect(page.locator('.note-meta time').first()).toHaveAttribute(
            'datetime',
            '2024-07-29',
          );
          await theme(page, language, 'dark');
          await page.locator('#theme-preference').click();
          await theme(page, language, 'light', 'light');
          await page.locator('#theme-preference').click();
          await theme(page, language, 'dark');
        }
        await page.locator('.note-toc a').first().click();
        await expect(page).toHaveURL(/\/notes\/laravel-queues\/#.+/);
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
    test('E2E-10 mobile touch navigation and preferences ' + locale, async ({ page }) => {
      const opposite = other(locale);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect((await page.goto(route(locale)))?.ok()).toBe(true);
      await home(page, locale, 'light');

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
      await page.locator('.note-toc a').first().tap();
      await expect(page).toHaveURL(/\/notes\/laravel-queues\/#.+/);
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
for (const [index, scenario] of negotiation.entries()) {
  test('E2E-03 root negotiation case ' + index, async ({ page }) => {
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

test('E2E-04 blocked storage still supports language and theme', async ({ page }) => {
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
  await page.locator('#theme-preference').click();
  await expect(page.locator('body')).toHaveCSS('background-color', colors.light);
  await page.locator('#theme-preference').click();
  await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
});

test('E2E-05 all legacy anchors and query preservation', async ({ page }) => {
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

test('E2E-06 real cross-tab storage and auto/manual synchronization', async ({ context, page }) => {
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
  await expect(second.locator('#theme-preference')).toHaveAttribute('data-mode', 'light');
  await expect(second.locator('#theme-preference')).toHaveAttribute('title', /\(Авто\)/);
  await page.reload();
  await expect(page.locator('body')).toHaveCSS('background-color', colors.dark);
  await expect(page.locator('#theme-preference')).toHaveAttribute('title', /\(Auto\)/);
  await page.evaluate(() => localStorage.clear());
  await theme(second, 'ru', 'light');
});

for (const system of ['light', 'dark'] as const) {
  test('E2E-07 first observable theme frame ' + system, async ({ page }) => {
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
    test('E2E-08 static route navigation and no automatic preview request', async ({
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
          if (!javascript) await expect(page.locator('#theme-preference')).toBeHidden();
          await expect(page.locator('#language-preference')).toBeVisible();
          await switchLanguage(page, other(locale));
          await expect(page).toHaveURL(route(other(locale), path));
          if (path === article) {
            await expect(page.locator('.note-variant')).toHaveAttribute('lang', other(locale));
            await expect(page.locator('.note-variant pre')).toHaveCount(4);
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

    test('E2E-09 actual local HTTP 404 and recovery links', async ({ page, request }) => {
      const redirected = await request.get(origin + '/en', { maxRedirects: 0 });
      expect(redirected.status()).toBe(308);
      expect(redirected.headers()['location']).toBe('/en/');
      await page.setViewportSize({ width: 320, height: 844 });
      for (const destination of ['/en/', '/ru/', '/en/notes/', '/ru/notes/']) {
        const response = await page.goto(origin + '/p07-missing/');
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
