import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { Messages } from '../../src/i18n/index';
import { expect, colors, textColors, themeColors, route } from './fixtures';
import type { Language, Theme } from './fixtures';

export function translate(locale: Language): Messages {
  return JSON.parse(
    readFileSync(new URL('../../src/i18n/' + locale + '.json', import.meta.url), 'utf8'),
  );
}

async function background(page: Page, mode: Theme) {
  const body = page.locator('body');
  await expect(body).toHaveCSS('background-color', colors[mode]);
  await expect(body).toHaveCSS('background-image', /grain\.svg.*radial-gradient/);
  await expect(body).toHaveCSS('--background-glow', mode === 'dark' ? '#303030' : '#e9e9e9');
}

export async function staticTheme(page: Page, mode: Theme) {
  await background(page, mode);
  const color = await page
    .locator('head meta[name="theme-color"]')
    .evaluateAll((tags) =>
      tags
        .find((tag) => matchMedia(tag.getAttribute('media') || 'all').matches)
        ?.getAttribute('content'),
    );
  expect(color).toBe(themeColors[mode]);
}

export async function theme(
  page: Page,
  locale: Language,
  mode: Theme,
  override: Theme | null = null,
  storedPreference: string | null = override,
) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await background(page, mode);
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

export async function home(
  page: Page,
  locale: Language,
  mode: Theme,
  override: Theme | null = null,
) {
  const t = translate(locale);
  await expect(page).toHaveURL(route(locale));
  await expect(page.locator('h1')).toHaveText(t.name + '.');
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

export async function switchLanguage(page: Page, locale: Language, keyboard = false) {
  const link = page.locator('#language-preference a[hreflang="' + locale + '"]');
  if (keyboard) await link.press('Enter');
  else await link.click();
}
