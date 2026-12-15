import { readFile, realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageMetadata } from 'astro/assets/utils';
import { parseFragment, serializeOuter } from 'parse5';
import type { HastPluginDefinition, MdastPluginDefinition, PluginFactoryContext } from 'satteri';
import { SITE_ORIGIN } from '../../config/site.ts';
import { noteLocale } from './context.ts';

const publicDir = fileURLToPath(new URL('../../../public/', import.meta.url));

function normalizeSvgViewBox(bytes: Buffer) {
  // Astro's SVG size probe expects single spaces between viewBox coordinates.
  const svg = parseFragment(bytes.toString('utf8')).childNodes.find(
    (node) =>
      'tagName' in node &&
      node.tagName === 'svg' &&
      node.namespaceURI === 'http://www.w3.org/2000/svg',
  );
  if (!svg || !('attrs' in svg)) return bytes;
  const viewBox = svg.attrs.find((attr) => attr.name === 'viewBox');
  if (!viewBox) return bytes;
  const coordinates = viewBox.value.trim().split(/\s*,\s*|\s+/);
  if (
    coordinates.length !== 4 ||
    !coordinates.every((value) => value && Number.isFinite(Number(value)))
  )
    return bytes;
  const normalized = coordinates.join(' ');
  if (normalized === viewBox.value) return bytes;
  viewBox.value = normalized;
  return Buffer.from(serializeOuter(svg));
}

function imageError(fileURL: URL, src: string, cause: unknown) {
  return new Error(
    `Image "${src}" in ${fileURL.pathname}: ${cause instanceof Error ? cause.message : String(cause)}`,
    { cause },
  );
}

function checkImageEncoding(src: string, fileURL: URL) {
  try {
    decodeURI(src);
  } catch (error) {
    throw imageError(fileURL, src, error);
  }
}

// Astro decodes inline Markdown image URLs during collection, before the HTML visitors.
export function noteImageUrls({ fileURL }: PluginFactoryContext): MdastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  return {
    name: 'note-image-urls',
    image(node) {
      checkImageEncoding(node.url, fileURL);
    },
  };
}

async function publicImageDimensions(url: URL, src: string, fileURL: URL, alreadySized: boolean) {
  try {
    if (/%2f|%5c/i.test(url.pathname)) throw new Error('Encoded path separator');
    const path = await realpath(resolve(publicDir, '.' + decodeURIComponent(url.pathname)));
    const fromPublic = relative(await realpath(publicDir), path);
    if (fromPublic === '..' || fromPublic.startsWith('..' + sep) || isAbsolute(fromPublic))
      throw new Error('Image resolves outside public/');
    if (alreadySized) return undefined;
    const bytes = await readFile(path);
    return await imageMetadata(/\.svg$/i.test(path) ? normalizeSvgViewBox(bytes) : bytes, src);
  } catch (error) {
    // Generated same-site routes can be absent here. Artifact validation checks their output.
    if (
      error instanceof Error &&
      (error.name === 'NoImageMetadata' ||
        ('code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')))
    )
      return undefined;
    throw imageError(fileURL, src, error);
  }
}

export function noteImageDimensions({
  fileURL,
}: PluginFactoryContext): HastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  return {
    name: 'note-image-dimensions',
    element: {
      filter: ['img'],
      async visit(node, ctx) {
        const { src, alt, width: declaredWidth, height: declaredHeight } = node.properties ?? {};
        if (typeof src !== 'string' || !src.trim())
          throw new Error(`Missing image source in ${fileURL.pathname}`);
        if (typeof alt !== 'string' || (alt !== '' && !alt.trim()))
          throw new Error(
            `Image "${src}" in ${fileURL.pathname} requires descriptive alt text or alt="" for decoration`,
          );
        // Require an explicit author decision for decoration without disabling MD045.
        if (alt === '<!-- decorative -->') ctx.setProperty(node, 'alt', '');
        // Reference-style and HTML images reach this visitor without an MDAST image node.
        checkImageEncoding(src, fileURL);
        // Astro handles relative image imports. Only measure same-site public assets here.
        if (!src.startsWith('/') && !URL.canParse(src)) return;
        const url = URL.parse(src, SITE_ORIGIN);
        if (url?.origin !== SITE_ORIGIN) return;
        const dimensions = await publicImageDimensions(
          url,
          src,
          fileURL,
          Boolean(declaredWidth && declaredHeight),
        );
        if (!dimensions) return;
        const { width, height } = dimensions;
        if (![width, height].every((value) => Number.isFinite(value) && value > 0)) return;
        const requestedWidth = Number(declaredWidth);
        const requestedHeight = Number(declaredHeight);
        if (!declaredWidth) {
          ctx.setProperty(
            node,
            'width',
            requestedHeight > 0
              ? Math.max(1, Math.round((requestedHeight * width) / height))
              : width,
          );
        }
        if (!declaredHeight) {
          ctx.setProperty(
            node,
            'height',
            requestedWidth > 0
              ? Math.max(1, Math.round((requestedWidth * height) / width))
              : height,
          );
        }
      },
    },
  };
}
