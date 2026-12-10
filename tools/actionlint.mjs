import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const version = '1.7.12';
const targets = {
  'darwin-x64': [
    'darwin_amd64.tar.gz',
    '5b44c3bc2255115c9b69e30efc0fecdf498fdb63c5d58e17084fd5f16324c644',
  ],
  'darwin-arm64': [
    'darwin_arm64.tar.gz',
    'aba9ced2dee8d27fecca3dc7feb1a7f9a52caefa1eb46f3271ea66b6e0e6953f',
  ],
  'linux-x64': [
    'linux_amd64.tar.gz',
    '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8',
  ],
  'linux-arm64': [
    'linux_arm64.tar.gz',
    '325e971b6ba9bfa504672e29be93c24981eeb1c07576d730e9f7c8805afff0c6',
  ],
  'win32-x64': [
    'windows_amd64.zip',
    '6e7241b51e6817ea6a047693d8e6fed13b31819c9a0dd6c5a726e1592d22f6e9',
  ],
  'win32-arm64': [
    'windows_arm64.zip',
    'cadcf7ea4efe3a68728893813643cebe1185e5b1d4be5b96245f65c9a4d5ea41',
  ],
};
const target = targets[process.platform + '-' + process.arch];
if (!target)
  throw new Error('Unsupported actionlint platform: ' + process.platform + '/' + process.arch);
const [suffix, expected] = target;
const filename = 'actionlint_' + version + '_' + suffix;
const cache = join('.cache', 'actionlint');
const archive = join(cache, filename);
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
await mkdir(cache, { recursive: true });
let bytes;
try {
  bytes = await readFile(archive);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const response = await fetch(
    'https://github.com/rhysd/actionlint/releases/download/v' + version + '/' + filename,
    {
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok)
    throw new Error('actionlint download failed: ' + response.status, { cause: error });
  bytes = Buffer.from(await response.arrayBuffer());
  if (digest(bytes) !== expected)
    throw new Error('actionlint release SHA-256 mismatch', { cause: error });
  await writeFile(archive, bytes);
}
if (digest(bytes) !== expected)
  throw new Error('Cached actionlint archive SHA-256 mismatch; remove ' + archive);
const directory = await mkdtemp(join(tmpdir(), 'pheo-actionlint-'));
const executable = process.platform === 'win32' ? 'actionlint.exe' : 'actionlint';
try {
  const extraction = spawnSync('tar', ['-xf', archive, '-C', directory, executable], {
    stdio: 'inherit',
  });
  if (extraction.error) throw extraction.error;
  if (extraction.status !== 0) throw new Error('actionlint extraction failed');
  // Optional external shellcheck/pyflakes tools are not part of this pinned toolchain.
  const result = spawnSync(
    join(directory, executable),
    ['-shellcheck=', '-pyflakes=', ...process.argv.slice(2)],
    { stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(directory, { recursive: true, force: true });
}
