import { createServer } from 'node:http';
import { createReadStream, statSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, extname, sep } from 'node:path';

const root = realpathSync(resolve(process.env.TEST_DIST ?? 'dist'));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function inside(path) {
  const rel = relative(root, path);
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
}

function sendFile(request, response, filename, status) {
  const actual = realpathSync(filename);
  if (!inside(actual)) throw new Error('File escapes artifact');
  const stats = statSync(actual);
  if (!stats.isFile()) throw new Error('Not a file');
  response.writeHead(status, {
    'Content-Type': types[extname(actual)] ?? 'application/octet-stream',
    'Content-Length': stats.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (request.method === 'HEAD') response.end();
  else createReadStream(actual).pipe(response);
}

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1:4173');
    const pathname = decodeURIComponent(url.pathname);
    if (!pathname.startsWith('/') || pathname.includes('\\') || pathname.includes('\0')) {
      response.writeHead(400).end();
      return;
    }
    let filename = resolve(root, '.' + pathname);
    if (!inside(filename)) {
      response.writeHead(400).end();
      return;
    }
    if (statSync(filename).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        response.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
        return;
      }
      filename = resolve(filename, 'index.html');
    }
    sendFile(request, response, filename, 200);
  } catch {
    if (!response.headersSent) sendFile(request, response, resolve(root, '404.html'), 404);
    else response.destroy();
  }
});

server.listen(4173, '127.0.0.1', () => console.log('Serving accepted test artifact on loopback'));
