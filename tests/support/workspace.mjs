import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

export function createWorkspace(name) {
  return mkdtempSync(resolve(tmpdir(), name + '-'));
}

export function removeWorkspace(workspace) {
  rmSync(workspace, { recursive: true, force: true });
}

export function copyProject(repo, workspace, extraFiles = []) {
  for (const file of [
    'src',
    'public',
    'astro.config.mjs',
    'package.json',
    'tsconfig.json',
    'CNAME',
    ...extraFiles,
  ]) {
    cpSync(resolve(repo, file), resolve(workspace, file), { recursive: true });
  }
  symlinkSync(resolve(repo, 'node_modules'), resolve(workspace, 'node_modules'), 'dir');
}

export function runNode(script, args, { cwd, env, stdio, timeout = 120_000 }) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd,
    env,
    stdio,
    timeout,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024,
  });
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return { status: result.status, output: (result.stdout ?? '') + (result.stderr ?? '') };
}
