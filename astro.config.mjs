// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import githubLight from '@shikijs/themes/github-light';
import githubDark from '@shikijs/themes/github-dark';
import { headingAnchors, noteAnchors } from './src/build/markdown/anchors.ts';
import { noteFormatting } from './src/build/markdown/formatting.ts';
import { noteImageDimensions, noteImageUrls } from './src/build/markdown/images.ts';
import { noteReadingTime } from './src/build/markdown/reading-time.ts';
import { noteScrollRegions } from './src/build/markdown/scroll-regions.ts';
import { staticPolicy } from './src/build/static-policy.ts';
import { SITE_ORIGIN } from './src/config/site.ts';

// Darken orange variables for WCAG AA on white.
if (!githubLight.tokenColors) throw new Error('Missing GitHub Light token colors');
const accessibleLight = {
  ...githubLight,
  name: 'github-light-accessible-orange',
  tokenColors: githubLight.tokenColors.map((token) =>
    token.settings.foreground === '#e36209'
      ? { ...token, settings: { ...token.settings, foreground: '#b44b00' } }
      : token,
  ),
};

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
      mdastPlugins: [headingAnchors, noteReadingTime, noteImageUrls],
      hastPlugins: [noteFormatting, noteAnchors, noteImageDimensions, noteScrollRegions],
    }),
    shikiConfig: { themes: { light: accessibleLight, dark: accessibleDark }, defaultColor: false },
  },
  build: { format: 'directory', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
