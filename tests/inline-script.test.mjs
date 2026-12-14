import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inlineModule } from '../src/utils/inline-script.ts';

test('build-time browser compilation rejects runtime imports and escapes HTML', () => {
  const script = inlineModule(
    'export function start(config: unknown) { return config; }',
    'start',
    { text: '</script><script>alert(1)</script>' },
  );
  assert.ok(!/<\/script/i.test(script));
  assert.ok(script.includes('\\u003c'));
  assert.throws(
    () =>
      inlineModule("import fs from 'node:fs'; export function start() { return fs; }", 'start', {}),
    /runtime dependencies/,
  );
});

test('inline compiler checks emitted dependencies and permits type-only imports and text', () => {
  for (const source of [
    "export { start } from './other';",
    "export function start() { return import('./other'); }",
    "export function start() { return (require)('./other'); }",
    "const load = require; export function start() { return load('./other'); }",
    'export function start() { return import.meta.url; }',
  ])
    assert.throws(() => inlineModule(source, 'start', {}), /runtime dependencies/);

  const result = inlineModule(
    "import type { Config } from './types'; export function start(config: Config) { return 'require( import(' + config.name; }",
    'start',
    { name: 'sample' },
  );
  assert.ok(result.includes('require( import('));
  assert.ok(!result.includes('./types'));
});
