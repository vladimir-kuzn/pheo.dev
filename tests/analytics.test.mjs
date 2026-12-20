import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installAnalytics } from '../src/browser/analytics.ts';
import { measurementId } from '../src/build/analytics-config.ts';

const config = { measurementId: 'G-TEST000000', hostname: 'pheo.dev' };

test('analytics configuration is optional and rejects invalid IDs', () => {
  assert.equal(measurementId(''), undefined);
  assert.equal(measurementId(config.measurementId), config.measurementId);
  assert.throws(() => measurementId('GTM-TEST'), /Invalid GA_MEASUREMENT_ID/);
});

test('analytics never loads on local or preview hosts', () => {
  const previousWindow = globalThis.window;
  try {
    for (const hostname of ['127.0.0.1', 'localhost', 'preview.pheo.dev']) {
      globalThis.window = { location: { hostname } };
      installAnalytics(config);
      assert.equal('dataLayer' in globalThis.window, false);
    }
  } finally {
    globalThis.window = previousWindow;
  }
});

test('production queues GA4 configuration before loading the Google tag', () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const appended = [];
  try {
    globalThis.window = { location: { hostname: 'pheo.dev' } };
    globalThis.document = {
      createElement: (tag) => ({ tag, async: false, src: '' }),
      head: { appendChild: (node) => appended.push(node) },
    };
    installAnalytics(config);
    const commands = globalThis.window.dataLayer.map((command) => Array.from(command));
    assert.equal(commands.length, 2);
    assert.equal(commands[0][0], 'js');
    assert.ok(commands[0][1] instanceof Date);
    assert.deepEqual(commands[1], [
      'config',
      config.measurementId,
      { allow_google_signals: false, allow_ad_personalization_signals: false },
    ]);
    assert.deepEqual(appended, [
      {
        tag: 'script',
        async: true,
        src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST000000',
      },
    ]);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
