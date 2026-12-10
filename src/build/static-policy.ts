import { createHash } from 'node:crypto';
import { readFile, writeFile, glob } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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

function protect(source: string): string {
  const all = elements(parse(source, { sourceCodeLocationInfo: true }));
  const charset = all.find(
    (node) => node.tagName === 'meta' && node.attrs.some((attr) => attr.name === 'charset'),
  );
  const insertion = charset?.sourceCodeLocation?.endOffset;
  if (insertion === undefined) throw new Error('Missing HTML charset before CSP');
  const scripts = all.filter((node) => node.tagName === 'script').map(inlineText);
  const styles = all.filter((node) => node.tagName === 'style').map(inlineText);
  const attributes = all.flatMap((node) =>
    node.attrs.filter((attr) => attr.name === 'style').map((attr) => attr.value),
  );
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "img-src 'self'",
    'script-src ' + sources(scripts),
    "script-src-attr 'none'",
    'style-src ' + sources(styles),
    'style-src-attr ' + (attributes.length ? "'unsafe-hashes' " + sources(attributes) : "'none'"),
  ].join('; ');
  const metadata = `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">`;
  return source.slice(0, insertion) + metadata + source.slice(insertion);
}

// Hash emitted HTML after Astro has finished generating and inlining all resources.
export function staticPolicy(): AstroIntegration {
  return {
    name: 'pheo-static-policy',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const output = fileURLToPath(dir);
        for await (const file of glob('**/*.html', { cwd: output })) {
          const path = resolve(output, file);
          await writeFile(path, protect(await readFile(path, 'utf8')));
        }
      },
    },
  };
}
