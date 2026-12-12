import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageMetadata } from 'astro/assets/utils';
import GithubSlugger from 'github-slugger';
import { parseFragment, serializeOuter } from 'parse5';
import { SITE_ORIGIN } from '../config/site.ts';

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));

function noteLocale(fileURL) {
  return /\/src\/content\/notes\/[^/]+\/(ru|en)\.md$/.exec(fileURL?.pathname ?? '')?.[1];
}

function* markdownElements(node) {
  if (node.type === 'element') yield node;
  for (const child of node.children ?? []) yield* markdownElements(child);
}

// Preserve published locale-prefixed heading and Markdown reference IDs.
export function noteAnchors({ fileURL }) {
  const locale = noteLocale(fileURL);
  if (!locale) return null;
  return {
    name: 'note-anchors',
    before(root, ctx) {
      const slugger = new GithubSlugger();
      const prefix = locale + '-';
      const unprefixedIds = new Set();
      const emptyHeadings = [];
      const elements = [...markdownElements(root)];

      // Collect all targets before rewriting links, including forward references.
      for (const node of elements) {
        const heading = /^h[1-6]$/.test(node.tagName);
        const id = node.properties?.id ?? (heading ? slugger.slug(ctx.textContent(node)) : null);
        if (id) {
          unprefixedIds.add(String(id));
          ctx.setProperty(node, 'id', prefix + id);
        } else if (heading) {
          emptyHeadings.push(node);
        }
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

      for (const node of elements) {
        const props = node.properties ?? {};
        if (typeof props.href === 'string' && props.href.startsWith('#') && props.href.length > 1) {
          const fragment = props.href.slice(1);
          let id = fragment;
          try {
            id = decodeURIComponent(fragment);
          } catch {
            // A literal percent in an ID may still be a valid target.
          }
          // Unprefixed IDs take precedence over matching prefixed IDs in Markdown links.
          if (unprefixedIds.has(id)) {
            ctx.setProperty(node, 'href', '#' + prefix + fragment);
          }
        }
        for (const key of ['ariaDescribedBy', 'ariaLabelledBy']) {
          const value = props[key];
          const localize = (id) => (unprefixedIds.has(id) ? prefix + id : id);
          if (typeof value === 'string')
            ctx.setProperty(node, key, value.replace(/\S+/g, localize));
          else if (Array.isArray(value)) ctx.setProperty(node, key, value.map(localize));
        }
      }
    },
  };
}

export function noteReadingTime({ fileURL }) {
  if (!noteLocale(fileURL)) return null;
  let words = 0;
  const count = (text) => {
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
      ctx.data.astro.frontmatter.readingMinutes = Math.max(1, Math.ceil(words / 200));
    },
  };
}

function normalizeSvgViewBox(bytes) {
  // Astro's SVG size probe expects single spaces between viewBox coordinates.
  const svg = parseFragment(bytes.toString('utf8')).childNodes.find(
    (node) => node.tagName === 'svg' && node.namespaceURI === 'http://www.w3.org/2000/svg',
  );
  const viewBox = svg?.attrs.find((attr) => attr.name === 'viewBox');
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

async function publicImageDimensions(path, src) {
  const bytes = await readFile(path).catch((error) => {
    // Same-site images can be served outside the public directory.
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return undefined;
    throw error;
  });
  if (!bytes) return undefined;
  try {
    return await imageMetadata(/\.svg$/i.test(path) ? normalizeSvgViewBox(bytes) : bytes, src);
  } catch (error) {
    if (error?.name !== 'NoImageMetadata') throw error;
    // Some valid images do not expose intrinsic dimensions.
    return undefined;
  }
}

export function noteImageDimensions({ fileURL }) {
  if (!noteLocale(fileURL)) return null;
  return {
    name: 'note-image-dimensions',
    element: {
      filter: ['img'],
      async visit(node, ctx) {
        const { src, width: declaredWidth, height: declaredHeight } = node.properties ?? {};
        if (typeof src !== 'string' || (declaredWidth && declaredHeight)) return;
        // Astro handles relative image imports. Only measure same-site public assets here.
        if (!src.startsWith('/') && !URL.canParse(src)) return;
        const url = URL.parse(src, SITE_ORIGIN);
        if (url?.origin !== SITE_ORIGIN) return;
        const path = resolve(publicDir, '.' + decodeURIComponent(url.pathname));
        const relativePath = relative(publicDir, path);
        if (
          relativePath === '..' ||
          relativePath.startsWith('..' + sep) ||
          isAbsolute(relativePath)
        )
          return;
        const dimensions = await publicImageDimensions(path, src);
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
