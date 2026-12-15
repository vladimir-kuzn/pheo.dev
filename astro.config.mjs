// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import githubDark from '@shikijs/themes/github-dark';
import { noteAnchors } from './src/build/markdown/anchors.ts';
import { noteImageDimensions, noteImageUrls } from './src/build/markdown/images.ts';
import { noteReadingTime } from './src/build/markdown/reading-time.ts';
import { noteScrollRegions } from './src/build/markdown/scroll-regions.ts';
import { staticPolicy } from './src/build/static-policy.ts';
import { SITE_ORIGIN } from './src/config/site.ts';

// Keep the existing syntax palette with a WCAG AA comment color on #24292e.
if (!githubDark.tokenColors) throw new Error('Missing GitHub Dark token colors');
const accessibleDark = {
  ...githubDark,
  name: 'github-dark-accessible-comments',
  tokenColors: githubDark.tokenColors.map((token) =>
    token.scope?.includes('comment') && token.settings.foreground === '#6a737d'
      ? { ...token, settings: { ...token.settings, foreground: '#8b949e' } }
      : token,
  ),
};

export default defineConfig({
  site: SITE_ORIGIN,
  integrations: [staticPolicy()],
  output: 'static',
  trailingSlash: 'always',
  markdown: {
    processor: satteri({
      features: { rawHtml: true },
      mdastPlugins: [noteReadingTime, noteImageUrls],
      hastPlugins: [noteAnchors, noteImageDimensions, noteScrollRegions],
    }),
    shikiConfig: { themes: { light: 'github-light', dark: accessibleDark }, defaultColor: false },
  },
  build: { format: 'directory', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
