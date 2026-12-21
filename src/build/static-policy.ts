import { createHash } from 'node:crypto';
import { readFile, writeFile, glob } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN } from '../config/site.ts';
import { measurementId, metrikaId } from './analytics-config.ts';
import { scriptForRoute } from './browser-code.ts';
import type { AstroIntegration } from 'astro';
import { parse, type DefaultTreeAdapterMap } from 'parse5';

type Node = DefaultTreeAdapterMap['node'];
type Element = DefaultTreeAdapterMap['element'];

function elements(node: Node): Element[] {
  const descendants = 'childNodes' in node ? node.childNodes.flatMap(elements) : [];
  return 'tagName' in node ? [node, ...descendants] : descendants;
}

function inlineText(node: Element): string {
  return node.childNodes.map((child) => ('value' in child ? child.value : '')).join('');
}

function sources(values: string[]): string {
  const hashes = new Set(
    values.map((value) => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"),
  );
  return hashes.size ? [...hashes].sort().join(' ') : "'none'";
}

function localResource(value: string): boolean {
  const url = URL.parse(value, SITE_ORIGIN);
  return Boolean(
    value.trim() &&
    url &&
    url.protocol === 'https:' &&
    url.origin === SITE_ORIGIN &&
    !url.username &&
    !url.password,
  );
}

function checkResource(node: Element): void {
  const tag = node.tagName;
  const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
  if (
    [
      'base',
      'iframe',
      'object',
      'embed',
      'template',
      'form',
      'audio',
      'video',
      'source',
      'track',
    ].includes(tag)
  )
    throw new Error('Unexpected resource element: ' + tag);
  if (tag === 'link' && !['icon', 'alternate', 'canonical'].includes(attrs.rel ?? ''))
    throw new Error('Unsupported link relation');
  if (tag === 'meta' && 'http-equiv' in attrs) {
    const target = attrs.content?.match(/^0;url=(.+)$/)?.[1];
    if (
      node.parentNode?.nodeName !== 'noscript' ||
      attrs['http-equiv'] !== 'refresh' ||
      !target ||
      !localResource(target)
    )
      throw new Error('Unexpected HTTP metadata');
  }
  if ('style' in attrs) {
    // Shiki emits theme variables on code spans and a scrolling pre element.
    const declarations = attrs.style
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean);
    if (
      !['pre', 'span'].includes(tag) ||
      !declarations.every(
        (item) =>
          (tag === 'pre' && item === 'overflow-x: auto') ||
          /^--shiki-(light|dark)(-bg|-font-style|-font-weight|-text-decoration)?:\s*(#[a-f\d]{3,8}|italic|bold|underline|normal|none)$/i.test(
            item,
          ),
      )
    )
      throw new Error('Unexpected style attribute');
  }
  for (const { name, value } of node.attrs) {
    if (name.startsWith('on')) throw new Error('Inline event handler: ' + name);
    if (
      [
        'srcset',
        'imagesrcset',
        'ping',
        'poster',
        'background',
        'srcdoc',
        'action',
        'formaction',
        'attributionsrc',
      ].includes(name)
    )
      throw new Error('Unexpected resource attribute: ' + name);
    if (name === 'src' && (tag !== 'img' || !localResource(value)))
      throw new Error('Unexpected source on ' + tag);
    if (name === 'href') {
      if (tag === 'a') {
        const url = URL.parse(value, SITE_ORIGIN);
        if (
          !url ||
          !['https:', 'http:', 'mailto:'].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw new Error('Unsupported navigation URL');
      } else if (tag !== 'link' || !localResource(value))
        throw new Error('Unexpected resource link');
    }
  }
  if (tag === 'style') {
    if (node.parentNode?.nodeName !== 'head') throw new Error('Unexpected style placement');
    // Only the reviewed same-origin grain tile may be loaded by a stylesheet.
    const css = inlineText(node).replace(
      /\burl\(\s*(?:"\/assets\/grain\.svg"|'\/assets\/grain\.svg'|\/assets\/grain\.svg)\s*\)/g,
      '',
    );
    if (/@import|(?:url|image-set|src)\s*\(/i.test(css))
      throw new Error('Unexpected stylesheet resource');
  }
}

export function protect(
  source: string,
  expected: string | undefined,
  analytics: { google?: boolean; metrika?: boolean } = {},
): string {
  const all = elements(parse(source, { sourceCodeLocationInfo: true, scriptingEnabled: false }));
  const charset = all.find(
    (node) => node.tagName === 'meta' && node.attrs.some((attr) => attr.name === 'charset'),
  );
  const insertion = charset?.sourceCodeLocation?.endOffset;
  if (insertion === undefined || charset?.parentNode?.nodeName !== 'head')
    throw new Error('Missing HTML charset before CSP');
  const scripts: string[] = [];
  for (const node of all) {
    checkResource(node);
    if (
      ['script', 'style', 'link', 'img', 'noscript'].includes(node.tagName) &&
      (node.sourceCodeLocation?.startOffset ?? 0) < insertion
    )
      throw new Error('Resource before CSP');
    if (node.tagName !== 'script') continue;
    const type = node.attrs.find((a) => a.name === 'type')?.value;
    if (node.attrs.some((a) => a.name !== 'type') || node.parentNode?.nodeName !== 'head')
      throw new Error('Unexpected script attributes or placement');
    const body = inlineText(node);
    if (type === 'application/ld+json') {
      JSON.parse(body);
      continue;
    }
    if (type !== undefined || expected === undefined || body !== expected || scripts.length)
      throw new Error('Unexpected executable script');
    scripts.push(body);
  }
  if (expected !== undefined && !scripts.length) throw new Error('Missing approved script');
  const styles = all.filter((node) => node.tagName === 'style').map(inlineText);
  const attributes = all.flatMap((node) =>
    node.attrs.filter((attr) => attr.name === 'style').map((attr) => attr.value),
  );
  const images = ["'self'"];
  const connections: string[] = [];
  const scriptHosts: string[] = [];
  if (analytics.google) {
    const hosts = ['https://www.google-analytics.com', 'https://region1.google-analytics.com'];
    images.push(...hosts);
    connections.push(...hosts, 'https://analytics.google.com');
    scriptHosts.push('https://www.googletagmanager.com');
  }
  if (analytics.metrika) {
    images.push('https://mc.yandex.ru');
    connections.push('https://mc.yandex.ru');
    scriptHosts.push('https://mc.yandex.ru/metrika/');
  }
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    'img-src ' + images.join(' '),
    'connect-src ' + (connections.join(' ') || "'none'"),
    ['script-src', sources(scripts), ...scriptHosts].join(' '),
    ...(analytics.metrika ? ['frame-src blob: https://mc.yandex.ru'] : []),
    "script-src-attr 'none'",
    'style-src ' + sources(styles),
    'style-src-attr ' + (attributes.length ? "'unsafe-hashes' " + sources(attributes) : "'none'"),
  ].join('; ');
  const metadata = `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">`;
  return source.slice(0, insertion) + metadata + source.slice(insertion);
}

// Astro reports page names without a leading slash and uses a special output file for 404.
function htmlRoute(pathname: string): string {
  const route = '/' + pathname.replace(/^\/+/, '');
  return /^\/404(?:\.html)?\/?$/.test(route) ? '/404.html' : route;
}

// Hash emitted HTML after Astro has finished generating and inlining all resources.
export function staticPolicy(): AstroIntegration {
  let sourceDir: URL | undefined;
  return {
    name: 'pheo-static-policy',
    hooks: {
      'astro:config:done': ({ config }) => {
        sourceDir = config.srcDir;
      },
      'astro:build:done': async ({ dir, pages }) => {
        const root = sourceDir;
        if (!root) throw new Error('Missing source directory for browser scripts');
        const readSource = (name: string) => readFile(new URL('browser/' + name, root), 'utf8');
        const sources = {
          theme: await readSource('theme.ts'),
          language: await readSource('language-links.ts'),
          scroll: await readSource('note-scroll.ts'),
          redirect: await readSource('redirect.ts'),
          analytics: await readSource('analytics.ts'),
          metrika: await readSource('metrika.ts'),
        };
        const analytics = { google: Boolean(measurementId()), metrika: Boolean(metrikaId()) };
        const expectedRoutes = new Set(pages.map(({ pathname }) => htmlRoute(pathname)));
        expectedRoutes.add('/404.html');
        const output = fileURLToPath(dir);
        for await (const file of glob('**/*.html', { cwd: output })) {
          const path = resolve(output, file);
          const route = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
          try {
            if (!expectedRoutes.delete(route)) throw new Error('Unexpected HTML route');
            const expected = scriptForRoute(sources, route);
            await writeFile(
              path,
              protect(
                await readFile(path, 'utf8'),
                expected,
                route.startsWith('/en/') || route.startsWith('/ru/') ? analytics : {},
              ),
            );
          } catch (error) {
            throw new Error('CSP ' + route + ': ' + (error as Error).message, { cause: error });
          }
        }
        if (expectedRoutes.size)
          throw new Error('Missing HTML routes: ' + [...expectedRoutes].join(', '));
      },
    },
  };
}
