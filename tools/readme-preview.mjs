import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { lighthouseBadge } from './readme-badge.mjs';

const origin = 'http://127.0.0.1:4173';
const output = resolve('test-artifacts/readme');
const sha = process.env.GITHUB_SHA ?? 'local';
assert.deepEqual(JSON.parse(readFileSync('dist/version.json', 'utf8')), { sha });
const badge = lighthouseBadge(
  JSON.parse(readFileSync('test-artifacts/lighthouse/summary.json', 'utf8')),
);

mkdirSync(output, { recursive: true });
const server = spawn(process.execPath, ['tests/support/static-server.mjs'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  await Promise.race([
    once(server.stdout, 'data', { signal: AbortSignal.timeout(15_000) }),
    once(server, 'exit').then(([code]) => {
      throw new Error('Static server exited before readiness: ' + code);
    }),
  ]);
  browser = await chromium.launch();
  for (const locale of ['en', 'ru']) {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 2,
        locale: locale === 'ru' ? 'ru-RU' : 'en-US',
        colorScheme,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        const url = origin + '/' + locale + '/';
        assert((await page.goto(url))?.ok(), 'Preview navigation failed: ' + url);
        assert.equal(page.url(), url);
        await page.getByRole('main').waitFor();
        await page.locator('#theme-preference').waitFor({ state: 'visible' });
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        const root = page.locator('html');
        assert.equal(
          await root.evaluate(
            (html) => html.ownerDocument.defaultView.getComputedStyle(html).colorScheme,
          ),
          colorScheme,
        );
        await root.evaluate((html) => html.ownerDocument.fonts.ready.then(() => undefined));
        await page.screenshot({
          path: resolve(output, 'preview-' + locale + '-' + colorScheme + '.png'),
          fullPage: true,
          animations: 'disabled',
        });
      } finally {
        await context.close();
      }
    }
  }
  writeFileSync(resolve(output, 'lighthouse.json'), JSON.stringify(badge, null, 2) + '\n');
  writeFileSync(resolve(output, 'revision.json'), JSON.stringify({ sha }) + '\n');
} finally {
  try {
    await browser?.close();
  } finally {
    server.kill();
  }
}
