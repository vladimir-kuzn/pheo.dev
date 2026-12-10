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

// Preserve published locale-prefixed heading and Markdown reference IDs.
function noteAnchors({ fileURL }) {
  const locale = /\/(ru|en)\.md$/.exec(fileURL?.pathname ?? '')?.[1];
  if (!locale) return null;
  const slugger = new GithubSlugger();
  return {
    name: 'note-anchors',
    element: {
      filter: [],
      visit(node, ctx) {
        const props = node.properties ?? {};
        const id =
          props.id ?? (/^h[1-6]$/.test(node.tagName) ? slugger.slug(ctx.textContent(node)) : null);
        if (id) ctx.setProperty(node, 'id', locale + '-' + id);
        if (typeof props.href === 'string' && props.href.startsWith('#') && props.href.length > 1) {
          ctx.setProperty(node, 'href', '#' + locale + '-' + props.href.slice(1));
        }
        for (const key of ['ariaDescribedBy', 'ariaLabelledBy']) {
          if (typeof props[key] === 'string')
            ctx.setProperty(
              node,
              key,
              props[key]
                .split(/\s+/)
                .map((id) => locale + '-' + id)
                .join(' '),
            );
          else if (Array.isArray(props[key]))
            ctx.setProperty(
              node,
              key,
              props[key].map((id) => locale + '-' + id),
            );
        }
      },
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
