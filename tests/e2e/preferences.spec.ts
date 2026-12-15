import {
  test,
  expect,
  origin,
  type Language,
  languages,
  routes,
  colors,
  themeColors,
  route,
  other,
} from './fixtures';
import { theme, switchLanguage } from './site-assertions';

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

for (const locale of languages) {
  test('explicit locale and manual theme apply on every page type: ' + locale, async ({ page }) => {
    const opposite = other(locale);
    await page.addInitScript((language) => {
      let reads = 0;
      Object.defineProperty(navigator, 'languages', {
        get: () => {
          reads++;
          return [language];
        },
      });
      Object.defineProperty(window, '__languageReads', { get: () => reads });
    }, opposite);
    await page.goto(route(locale));
    await page.evaluate((language) => {
      localStorage.setItem('pheo.language', language);
      localStorage.setItem('pheo.theme', 'dark');
    }, opposite);

    for (const path of routes) {
      const target = route(locale, path) + '?from=test';
      expect((await page.goto(target))?.ok()).toBe(true);
      await expect(page).toHaveURL(target);
      await theme(page, locale, 'dark', 'dark');
      expect(await page.evaluate(() => Reflect.get(window, '__languageReads'))).toBe(0);
      expect(await page.evaluate(() => localStorage.getItem('pheo.language'))).toBe(opposite);
      await page.evaluate(() => localStorage.removeItem('pheo.language'));
      await switchLanguage(page, opposite);
      await expect(page).toHaveURL(route(opposite, path));
      await theme(page, opposite, 'dark', 'dark');
      expect(await page.evaluate(() => localStorage.getItem('pheo.language'))).toBe(opposite);
    }
  });
}
