import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import githubDark from '@shikijs/themes/github-dark';
import GithubSlugger from 'github-slugger';
import { staticPolicy } from './src/build/static-policy.ts';
import { SITE_ORIGIN } from './src/config/site.ts';

// Keep the existing syntax palette with a WCAG AA comment color on #24292e.
const accessibleDark = {
  ...githubDark,
  name: 'github-dark-accessible-comments',
  tokenColors: githubDark.tokenColors?.map((token) =>
    token.scope?.includes('comment') && token.settings.foreground === '#6a737d'
      ? { ...token, settings: { ...token.settings, foreground: '#8b949e' } }
      : token,
  ),
};

function* markdownElements(node) {
  if (node.type === 'element') yield node;
  for (const child of node.children ?? []) yield* markdownElements(child);
}

// Preserve published locale-prefixed heading and Markdown reference IDs.
function noteAnchors({ fileURL }) {
  const locale = /\/(ru|en)\.md$/.exec(fileURL?.pathname ?? '')?.[1];
  if (!locale) return null;
  return {
    name: 'note-anchors',
    before(root, ctx) {
      const slugger = new GithubSlugger();
      const prefix = locale + '-';
      const originalIds = new Set();
      const emittedIds = new Set();
      const elements = [...markdownElements(root)];

      // Collect all targets before rewriting links, including forward references.
      for (const node of elements) {
        const id =
          node.properties?.id ??
          (/^h[1-6]$/.test(node.tagName) ? slugger.slug(ctx.textContent(node)) : null);
        if (!id) continue;
        originalIds.add(String(id));
        emittedIds.add(prefix + id);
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
          if (originalIds.has(id) && !emittedIds.has(id)) {
            ctx.setProperty(node, 'href', '#' + prefix + fragment);
          }
        }
        for (const key of ['ariaDescribedBy', 'ariaLabelledBy']) {
          const value = props[key];
          const localize = (id) => (originalIds.has(id) ? prefix + id : id);
          if (typeof value === 'string')
            ctx.setProperty(node, key, value.replace(/\S+/g, localize));
          else if (Array.isArray(value)) ctx.setProperty(node, key, value.map(localize));
        }
      }
    },
  };
}

export default defineConfig({
  site: SITE_ORIGIN,
  integrations: [staticPolicy()],
  output: 'static',
  trailingSlash: 'always',
  // Explicit static locale routes allow custom root negotiation and legacy documents.
  markdown: {
    processor: satteri({ hastPlugins: [noteAnchors] }),
    shikiConfig: { themes: { light: 'github-light', dark: accessibleDark }, defaultColor: false },
  },
  build: { format: 'directory', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
