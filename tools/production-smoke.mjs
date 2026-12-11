import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, relative, resolve, sep } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const root = resolve('dist');
const origin = 'https://pheo.dev';
const sha = process.env.GITHUB_SHA;
assert.match(sha ?? '', /^[a-f0-9]{40}$/, 'Expected a GitHub build SHA');
assert.deepEqual(JSON.parse(readFileSync(resolve(root, 'version.json'), 'utf8')), { sha });
const sum = (body) => createHash('sha256').update(body).digest('hex');

async function get(url) {
  return fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12_000) });
}

async function probe(path, filename, mime, status = 200) {
  const response = await get(origin + path + '?build=' + sha);
  assert.equal(response.status, status, 'HTTP status for ' + path);
  const actualMime = response.headers.get('content-type')?.split(';')[0] ?? '';
  assert(mime.includes(actualMime), 'Content type for ' + path + ': ' + actualMime);
  const actual = sum(Buffer.from(await response.arrayBuffer()));
  assert.equal(actual, sum(readFileSync(resolve(root, filename))), 'Published bytes for ' + path);
  return { path, status, mime: actualMime, sha256: actual };
}

const entries = [
  ...['rss.xml', 'en/rss.xml', 'ru/rss.xml', 'sitemap.xml'].map((name) => [
    '/' + name,
    name,
    ['application/xml', 'application/rss+xml', 'text/xml'],
  ]),
  ['/robots.txt', 'robots.txt', ['text/plain']],
  ['/assets/favicon.svg', 'assets/favicon.svg', ['image/svg+xml']],
  ['/assets/social-preview.png', 'assets/social-preview.png', ['image/png']],
  ['/build-smoke-missing-' + sha + '/', '404.html', ['text/html'], 404],
];
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, resolve(entry.parentPath, entry.name)))
  .sort();
for (const filename of files) {
  const path = '/' + filename.split(sep).map(encodeURIComponent).join('/');
  if (filename.endsWith('.html') && filename !== '404.html') {
    const route = basename(filename) === 'index.html' ? path.slice(0, -'index.html'.length) : path;
    entries.push([route, filename, ['text/html']]);
  }
  if (filename.endsWith('.css')) entries.push([path, filename, ['text/css']]);
  if (filename.endsWith('.js'))
    entries.push([path, filename, ['text/javascript', 'application/javascript']]);
}

async function verifyRedirect(url) {
  const response = await get(url);
  assert([301, 302, 307, 308].includes(response.status), 'Redirect HTTP status for ' + url);
  const location = response.headers.get('location');
  assert(location, 'Missing redirect location for ' + url);
  assert.equal(new URL(location, url).href, origin + '/', 'Redirect destination for ' + url);
  await response.body?.cancel();
  return { url, status: response.status, location };
}

const attempts = 6;
for (let attempt = 1; attempt <= attempts; attempt++) {
  try {
    const version = await probe('/version.json', 'version.json', ['application/json']);
    const results = await Promise.all(entries.map((entry) => probe(...entry)));
    const redirects = await Promise.all(
      ['http://pheo.dev/', 'https://www.pheo.dev/'].map(verifyRedirect),
    );
    console.log(JSON.stringify({ sha, version, results, redirects }, null, 2));
    break;
  } catch (error) {
    console.error('Production smoke attempt ' + attempt + ': ' + error.message);
    if (attempt === attempts) throw error;
    await setTimeout(10_000);
  }
}
