import { SITE_ORIGIN } from '../config/site.ts';

export function absoluteUrl(site: URL | undefined, path: string): string {
  if (!site || site.origin !== SITE_ORIGIN)
    throw new Error('Missing or unexpected configured site origin');
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new Error('Expected a same-origin absolute path: ' + path);
  }
  const result = new URL(path, site);
  if (result.origin !== site.origin) throw new Error('Unexpected external URL: ' + path);
  return result.href;
}
