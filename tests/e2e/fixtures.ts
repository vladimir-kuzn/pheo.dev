import { test as base, expect, type BrowserContext } from '@playwright/test';

export const origin = 'http://127.0.0.1:4173';
export const missingPage = origin + '/missing-page/';
export const languages = ['en', 'ru'] as const;
export type Language = (typeof languages)[number];
export type Theme = 'light' | 'dark';
export const article = 'notes/laravel-queues/';
export const routes = ['', 'notes/', article] as const;
export const colors = { light: 'rgb(255, 255, 255)', dark: 'rgb(0, 0, 0)' };
export const textColors = { light: 'rgb(23, 23, 23)', dark: 'rgb(237, 237, 237)' };
export const themeColors = { light: '#ffffff', dark: '#000000' };
export function route(locale: Language, path = ''): string {
  return origin + '/' + locale + '/' + path;
}

export function other(locale: Language): Language {
  return locale === 'en' ? 'ru' : 'en';
}

// Observe every page in the isolated context, including the second tab.
export async function guard(
  context: BrowserContext,
  failures: string[],
  diagnostics: string[] = [],
): Promise<void> {
  const attach = (page: import('@playwright/test').Page) => {
    page.on('pageerror', (error) => failures.push('pageerror: ' + error.message));
    page.on('console', (message) => {
      if (message.text().startsWith('pheo-csp:')) failures.push(message.text());
      if (message.text().startsWith('pheo-csp-detail:')) diagnostics.push(message.text());
    });
  };
  for (const page of context.pages()) attach(page);
  context.on('page', attach);
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(
        'pheo-csp-detail:' +
          JSON.stringify({
            url: location.href,
            directive: event.effectiveDirective,
            blockedURI: event.blockedURI,
            sourceFile: event.sourceFile,
            line: event.lineNumber,
            column: event.columnNumber,
            disposition: event.disposition,
            sample: event.sample,
            target: event.target instanceof Element ? event.target.tagName : null,
            theme: document.documentElement.dataset.theme ?? null,
            systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
            styles: Array.from(document.querySelectorAll('style'), (node) => ({
              length: node.textContent?.length ?? 0,
              hasSheet: node.sheet !== null,
            })),
          }),
      );
      console.error('pheo-csp:' + event.effectiveDirective + ' ' + event.blockedURI);
    });
  });
  // Routes intercept the initial request only. Observe redirect hops as well.
  context.on('request', (request) => {
    if (new URL(request.url()).origin !== origin)
      failures.push('unexpected external request: ' + request.url());
  });
  context.on('requestfailed', (request) => {
    const url = new URL(request.url());
    const error = request.failure()?.errorText;
    // The root's inline locale redirect can replace the document before Chromium finishes reading it.
    if (
      error === 'net::ERR_ABORTED' &&
      request.isNavigationRequest() &&
      url.origin === origin &&
      url.pathname === '/' &&
      request.existingResponse()?.status() === 200
    ) {
      return;
    }
    failures.push('requestfailed: ' + request.url() + ' ' + error);
  });
  context.on('response', (response) => {
    if (
      response.status() >= 400 &&
      !(response.status() === 404 && response.url() === missingPage)
    ) {
      failures.push('HTTP ' + response.status() + ': ' + response.url());
    }
  });
  await context.route('**/*', async (request) => {
    if (new URL(request.request().url()).origin !== origin) {
      await request.abort();
    } else {
      await request.continue();
    }
  });
}

export const test = base.extend<{ guarded: void }>({
  guarded: [
    async ({ context }, use) => {
      const failures: string[] = [];
      const diagnostics: string[] = [];
      await guard(context, failures, diagnostics);
      await use();
      expect(failures, ['unexpected runtime errors/requests', ...diagnostics].join('\n')).toEqual(
        [],
      );
    },
    { auto: true },
  ],
});
export { expect };
