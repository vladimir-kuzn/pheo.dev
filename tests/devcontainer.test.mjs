import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

test('Dev Container toolchain matches the validation workflow', () => {
  const config = JSON.parse(readFileSync('.devcontainer/devcontainer.json', 'utf8'));
  const workflow = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
  const steps = workflow.jobs.validate.steps;
  const features = Object.entries(config.features);
  const feature = (id) => {
    const prefix = 'ghcr.io/devcontainers/features/' + id + ':';
    return features.find(([name]) => name.startsWith(prefix))[1];
  };
  const node = feature('node');
  const python = feature('python');

  assert.equal(node.version, readFileSync('.nvmrc', 'utf8').trim());
  assert(
    steps.some(({ run }) => run === 'npm install --global --ignore-scripts npm@' + node.npmVersion),
  );
  assert.equal(
    python.version,
    steps.find(({ uses }) => uses?.startsWith('actions/setup-python@')).with['python-version'],
  );
});
