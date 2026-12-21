import {
  test,
  expect,
  languages,
  type Language,
  article,
  projectPage,
  route,
  other,
} from './fixtures';
import { home, theme, switchLanguage } from './site-assertions';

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

for (const locale of languages) {
  for (const { path, second, footnote } of [
    { path: article, second: 'structure-example', footnote: 'code' },
    { path: projectPage, second: 'tables-without-js', footnote: 'limits' },
  ]) {
    test('Markdown and local navigation on ' + locale + '/' + path, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route(locale, path));
      const prose = page.locator('.prose');
      await prose.locator('p a[href="#' + second + '"]').click();
      await expect(prose.locator(':target')).toHaveAttribute('id', second);
      const translation = page.locator('#language-preference a[hreflang="' + other(locale) + '"]');
      await expect(translation).toHaveJSProperty('hash', '#' + second);
      await expect(page.locator('.note-toc a[href="#' + second + '"]')).toHaveCount(1);
      if (path === article) await expect(page.locator('.note-meta time')).toHaveCount(2);
      await expect(page.locator('.note-toc a')).toHaveText(
        await prose.locator('h2, h3').allTextContents(),
      );

      for (const selector of [
        'strong em',
        'del',
        'blockquote blockquote',
        'ol ul',
        'h4',
        'h5',
        'h6',
      ]) {
        await expect(prose.locator(selector).first()).toBeVisible();
      }
      await expect(prose.getByRole('checkbox', { checked: true })).toHaveCount(2);
      await expect(prose.getByRole('checkbox', { checked: false })).toHaveCount(1);
      await expect(prose.locator('th').nth(1)).toHaveCSS('text-align', 'center');
      await expect(prose.locator('td').nth(3)).toHaveCSS('text-align', 'right');
      await expect(prose.locator('img[alt=""]')).toHaveCount(1);
      const icon = prose.getByRole('img');
      await expect(icon).toHaveAttribute('width', '64');
      await expect(icon).toHaveAttribute('height', '64');
      await prose
        .locator('details')
        .filter({ has: page.locator('pre') })
        .locator('summary')
        .click();
      await expect(prose.locator('details pre')).toBeVisible();

      await prose.locator('[data-footnote-ref]').last().click();
      await expect(translation).toHaveJSProperty('hash', '');
      await expect(prose.locator('[data-footnotes] h2')).toHaveText(
        locale === 'ru' ? 'Сноски' : 'Footnotes',
      );
      await prose.locator('[data-footnote-backref]').last().click();
      await expect(prose.locator('[data-footnote-ref]').last()).toHaveJSProperty(
        'hash',
        '#user-content-fn-' + footnote,
      );
      await expect(prose.locator(':target')).toHaveAttribute(
        'id',
        'user-content-fnref-' + footnote + '-2',
      );
    });
  }
}

for (const { path, fragment, ru, en } of [
  { path: article, fragment: 'images-and-html', ru: 'Изображения и HTML', en: 'Images and HTML' },
  {
    path: projectPage,
    fragment: 'note-integration',
    ru: 'Как заметка попадает в портфолио',
    en: 'How a note gets into the portfolio',
  },
]) {
  test('changing only the locale preserves the target on ' + path, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const url = route('ru', path) + '#' + fragment;
    await page.goto(url);
    await expect(page.locator('.prose :target')).toHaveText(ru);
    await page.goto(url.replace('/ru/', '/en/'));
    await expect(page.locator('.prose :target')).toHaveText(en);
    await switchLanguage(page, 'ru');
    await expect(page).toHaveURL(url);
    await expect(page.locator('.prose :target')).toHaveText(ru);
  });
}
