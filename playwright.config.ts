import { defineConfig } from '@playwright/test';

const functionalSpecs = [
  '**/site.spec.ts',
  '**/home.spec.ts',
  '**/preferences.spec.ts',
  '**/static.spec.ts',
  '**/security.spec.ts',
];

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-artifacts/playwright',
  reporter: [['list'], ['json', { outputFile: 'test-artifacts/playwright-results.json' }]],
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  updateSnapshots: 'none',
  snapshotPathTemplate: '{testDir}/../visual/reference/{arg}{ext}',
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', testMatch: functionalSpecs, use: { browserName: 'chromium' } },
    { name: 'firefox', testMatch: functionalSpecs, use: { browserName: 'firefox' } },
    { name: 'webkit', testMatch: functionalSpecs, use: { browserName: 'webkit' } },
    {
      name: 'accessibility',
      testMatch: '**/accessibility.spec.ts',
      use: { browserName: 'chromium' },
    },
    {
      name: 'design',
      testMatch: '**/design.spec.ts',
      use: { browserName: 'chromium' },
      snapshotPathTemplate: '{testDir}/../visual/diagrams/{arg}{ext}',
    },
    { name: 'visual', testMatch: '**/visual.spec.ts', use: { browserName: 'chromium' } },
  ],
  webServer: {
    command: 'node tests/support/static-server.mjs',
    url: 'http://127.0.0.1:4173/en/',
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
