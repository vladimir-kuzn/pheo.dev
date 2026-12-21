import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installAnalytics } from '../src/browser/analytics.ts';
import { installMetrika } from '../src/browser/metrika.ts';
import { measurementId, metrikaId } from '../src/build/analytics-config.ts';

const config = { measurementId: 'G-TEST000000', hostname: 'pheo.dev' };

const metrika = { id: 123456789, hostname: config.hostname };

test('analytics configuration is optional and rejects invalid IDs', () => {
  assert.equal(metrikaId(''), undefined);
  assert.equal(metrikaId('123456789'), metrika.id);
  for (const value of ['0', '-1', '01', '1.2', '1e3', ' 123', '9007199254740992', '1&x=2'])
    assert.throws(() => metrikaId(value), /Invalid PUBLIC_YANDEX_METRIKA_ID/);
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
      installMetrika(metrika);
      assert.equal('ym' in globalThis.window, false);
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

test('Metrika queues one init and preserves the shared ecommerce layer', () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const scripts = [];
  const location = { hostname: config.hostname, href: 'https://pheo.dev/ru/' };
  const referrer = 'https://example.org/';
  const dataLayer = [{ event: 'purchase' }];
  try {
    globalThis.window = { location, dataLayer };
    globalThis.document = {
      referrer,
      scripts,
      createElement: (tag) => ({ tag }),
      head: { appendChild: (node) => scripts.push(node) },
    };
    installMetrika(metrika);
    installMetrika(metrika);
    assert.equal(globalThis.window.dataLayer, dataLayer);
    const { ym } = globalThis.window;
    assert.ok(ym.l > 0);
    assert.deepEqual(
      ym.a.map((command) => Array.from(command)),
      [
        [
          metrika.id,
          'init',
          {
            ssr: true,
            clickmap: true,
            ecommerce: 'dataLayer',
            referrer,
            url: location.href,
            accurateTrackBounce: true,
            trackLinks: true,
          },
        ],
      ],
    );
    assert.deepEqual(scripts, [
      { tag: 'script', async: true, src: 'https://mc.yandex.ru/metrika/tag.js?id=123456789' },
    ]);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
