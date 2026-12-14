import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';

test('the documented Python environment isolates vendored JS from project lint', async () => {
  const eslint = new ESLint();
  const worker = 'self.postMessage("ready");';
  const lint = (filePath) => eslint.lintText(worker, { filePath, warnIgnored: false });

  assert.deepEqual(await lint('.venv/lib/python3.12/site-packages/pip/worker.js'), []);
  const [project] = await lint('tools/worker.js');
  assert(project.messages.some(({ ruleId }) => ruleId === 'no-undef'));
});
