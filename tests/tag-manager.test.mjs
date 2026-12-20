import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installTagManager } from '../src/browser/tag-manager.ts';

test('Tag Manager never loads on local or preview hosts', () => {
  const previousWindow = globalThis.window;
  try {
    for (const hostname of ['127.0.0.1', 'localhost', 'preview.pheo.dev']) {
      globalThis.window = { location: { hostname } };
      installTagManager({ containerId: 'GTM-KZQWBFNJ', hostname: 'pheo.dev' });
      assert.equal('dataLayer' in globalThis.window, false);
    }
  } finally {
    globalThis.window = previousWindow;
  }
});

test('production pushes the standard GTM event before loading the script', () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const appended = [];
  try {
    globalThis.window = { location: { hostname: 'pheo.dev' } };
    globalThis.document = {
      createElement: (tag) => ({ tag, async: false, src: '' }),
      head: { appendChild: (node) => appended.push(node) },
    };
    installTagManager({ containerId: 'GTM-KZQWBFNJ', hostname: 'pheo.dev' });
    assert.equal(globalThis.window.dataLayer.length, 1);
    assert.equal(globalThis.window.dataLayer[0].event, 'gtm.js');
    assert.equal(typeof globalThis.window.dataLayer[0]['gtm.start'], 'number');
    assert.deepEqual(appended, [
      {
        tag: 'script',
        async: true,
        src: 'https://www.googletagmanager.com/gtm.js?id=GTM-KZQWBFNJ',
      },
    ]);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
