import { readFile, realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageMetadata } from 'astro/assets/utils';
import GithubSlugger from 'github-slugger';
import { parseFragment, serializeOuter } from 'parse5';
import type {
  HastNode,
  HastPluginDefinition,
  MdastPluginDefinition,
  PluginFactoryContext,
} from 'satteri';
import { SITE_ORIGIN, isLocale } from '../config/site.ts';
import { translate } from '../i18n/index.ts';

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));

function noteLocale(fileURL: URL | undefined) {
  const language = /\/src\/content\/notes\/[^/]+\/([^/]+)\.md$/.exec(fileURL?.pathname ?? '')?.[1];
  return isLocale(language) ? language : undefined;
}

type Element = Extract<HastNode, { type: 'element' }>;

function* markdownElements(node: Readonly<HastNode>): Generator<Readonly<Element>> {
  if (node.type === 'element') yield node;
  if ('children' in node) {
    for (const child of node.children) yield* markdownElements(child);
  }
}

// Preserve published locale-prefixed heading and Markdown reference IDs.
export function noteAnchors({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  const locale = noteLocale(fileURL);
  if (!fileURL || !locale) return null;
  return {
    name: 'note-anchors',
    before(root, ctx) {
      const slugger = new GithubSlugger();
      const prefix = locale + '-';
      const unprefixedIds = new Set<string>();
      const emptyHeadings: Readonly<Element>[] = [];
      const elements = [...markdownElements(root)];

      // Authored targets and footnotes own their IDs regardless of document order.
      for (const node of elements) {
        const id = node.properties?.id;
        if (id === undefined) continue;
        if (typeof id !== 'string' || !id || /[\t\n\f\r ]/.test(id))
          throw new Error(`Invalid ID "${id}" in ${fileURL.pathname}`);
        if (unprefixedIds.has(id)) throw new Error(`Duplicate ID "${id}" in ${fileURL.pathname}`);
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      for (const node of elements) {
        if (node.properties?.id || !/^h[1-6]$/.test(node.tagName)) continue;
        const text = ctx.textContent(node);
        let id = slugger.slug(text);
        while (unprefixedIds.has(id)) id = slugger.slug(text);
        if (!id) {
          emptyHeadings.push(node);
          continue;
        }
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      // Reserve existing slugs before assigning IDs to headings with no slug characters.
      let suffix = 0;
      for (const node of emptyHeadings) {
        let id;
        do {
          id = suffix === 0 ? 'heading' : 'heading-' + suffix;
          suffix++;
        } while (unprefixedIds.has(id));
        unprefixedIds.add(id);
        ctx.setProperty(node, 'id', prefix + id);
      }

      const localize = (id: string) => (unprefixedIds.has(id) ? prefix + id : id);
      for (const node of elements) {
        const props = node.properties ?? {};
        if (typeof props.href === 'string' && props.href.startsWith('#') && props.href.length > 1) {
          let fragment = props.href.slice(1);
          let id = fragment;
          try {
            id = decodeURIComponent(fragment);
          } catch {
            // Treat a malformed escape as part of the literal authored ID.
            fragment = fragment.replaceAll('%', '%25');
          }
          // Unprefixed IDs take precedence over matching prefixed IDs in Markdown links.
          if (unprefixedIds.has(id)) {
            ctx.setProperty(node, 'href', '#' + prefix + fragment);
          }
        }
        for (const key of [
          'ariaActiveDescendant',
          'ariaControls',
          'ariaDescribedBy',
          'ariaDetails',
          'ariaErrorMessage',
          'ariaFlowTo',
          'ariaLabelledBy',
          'ariaOwns',
          'headers',
          'htmlFor',
          'list',
          'form',
          'itemRef',
        ]) {
          const value = props[key];
          if (typeof value === 'string')
            ctx.setProperty(node, key, value.replace(/\S+/g, localize));
          else if (Array.isArray(value))
            ctx.setProperty(
              node,
              key,
              value.map((id) => (typeof id === 'string' ? localize(id) : id)),
            );
        }
      }
    },
  };
}

export function noteReadingTime({ fileURL }: PluginFactoryContext): MdastPluginDefinition | null {
  if (!fileURL || !noteLocale(fileURL)) return null;
  let words = 0;
  const count = (text: string) => {
    words += (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
  };
  return {
    name: 'note-reading-time',
    text(node) {
      count(node.value);
    },
    inlineCode(node) {
      count(node.value);
    },
    after(_root, ctx) {
      if (!ctx.data.astro) throw new Error('Missing Astro metadata for ' + fileURL.pathname);
      ctx.data.astro.frontmatter.readingMinutes = Math.max(1, Math.ceil(words / 200));
    },
  };
}

export function noteScrollRegions({ fileURL }: PluginFactoryContext): HastPluginDefinition | null {
  const locale = noteLocale(fileURL);
  if (!locale) return null;
  const labels = translate(locale);
  return {
    name: 'note-scroll-regions',
    after(root, ctx) {
      let examples = 0;
      let tables = 0;
      for (const node of markdownElements(root)) {
        if (node.tagName === 'table') {
          ctx.wrapNode(node, {
            type: 'element',
            tagName: 'div',
            properties: {
              className: ['table-scroll'],
              role: 'group',
              ariaLabel: labels.table + ' ' + ++tables,
              tabIndex: 0,
            },
            children: [],
          });
        } else if (node.tagName === 'pre') {
          if (node.properties?.tabindex === undefined && node.properties?.tabIndex === undefined)
            ctx.setProperty(node, 'tabIndex', 0);
          if (!node.properties?.role) ctx.setProperty(node, 'role', 'group');
          examples++;
          if (!node.properties?.ariaLabel && !node.properties?.ariaLabelledBy)
            ctx.setProperty(node, 'ariaLabel', labels.codeExample + ' ' + examples);
        }
      }
    },
  };
}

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
