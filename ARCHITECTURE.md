# Architecture

**English** · [Русский](ARCHITECTURE.ru.md)

[pheo.dev](https://pheo.dev) publishes a bilingual portfolio and technical notes. All readers of a given URL receive the same content. Astro can therefore render complete pages at build time and GitHub Pages can serve them directly. Publishing requires a new build, but reading an article needs no application server, database or client framework.

## From source to HTML

1. [Site configuration](src/config/site.ts) supplies the origin, supported locales, preference keys, theme colors and preview metadata. [Portfolio data](src/data/site.ts) and [interface dictionaries](src/i18n) provide the copy for shared components.
2. [Astro collections](src/content.config.ts) load Markdown for projects and notes. The [schema](src/data/note-schema.ts) checks fields and dates. Astro can coerce timestamps before validation, so the synchronous ID callback also checks the original YAML without date coercion. This extra read prevents silent normalization of impossible dates.
3. [The note model](src/data/note-model.ts) groups entries by slug, validates originals and translations, excludes drafts and orders publications. It has no dependency on Astro's runtime. [The adapter](src/data/notes.ts) supplies collection entries to pages and feeds.
4. [Pages](src/pages) select a language and compose [components](src/components) in [BaseLayout](src/layouts/BaseLayout.astro). Explicit locale paths give each translation a stable URL and allow [language selection at the root](docs/routing.md#language-selection) without middleware.
5. [DocumentHead](src/components/DocumentHead.astro) emits discovery metadata and the route's inline script. After Astro finishes inlining styles, the [build integration](src/build/static-policy.ts) checks each document against the expected script bytes and inserts a [hash-based content security policy](docs/security.md#document-policy).

## Projects and notes

[Portfolio data](src/data/site.ts) defines card order, groups, technology stacks and external links. UI dictionaries supply short descriptions. The [project model](src/data/project-model.ts) matches unique slugs to [project files](src/content/projects). Astro generates a page for each project and language pair. Both translations are required.

[Relations](src/content/relations.yaml) map each project to a list of notes. A note can belong to several projects. The [resolver](src/data/relations.ts) checks identifiers against all source entries, rejects duplicates and attaches project slugs to published notes. Both pages derive links from this single source. Projects link to the original when a note translation is missing. Drafts remain hidden.

## Markdown rendering

[Astro configuration](astro.config.mjs) selects Satteri and Shiki. [Markdown visitors](src/build/markdown) count words and check image URLs before HTML generation. HTML visitors number headings in document order across both languages, update local links and accessibility references, measure public images and label scrollable code and table regions. Rendering is deferred so replacing an image can update dimensions even when the article source is unchanged.

[NoteArticle](src/components/NoteArticle.astro) uses the rendered headings and reading time to build the article and contents list. Keeping these values in the rendering pipeline avoids parsing the same prose again in the browser. See [writing notes](docs/content.md) for the authoring rules.

## Browser behavior

The [browser entries](src/build/browser-entries.ts) include only the controllers a route needs. The [inline compiler](src/utils/inline-script.ts) erases TypeScript types, lowers modules to CommonJS and rejects runtime dependencies in the emitted tree. It calls the selected export with [HTML-safe JSON](src/utils/script-json.ts). Type-only imports are fine. The compiler and content pipeline stay on the build machine.

A classic inline script applies the theme while the head is being parsed. In a local test with the closing HTML delayed by 300 ms, Chromium and Firefox showed the system theme in the first animation frame with an Astro module. The inline version applied the saved override in that frame across Chromium, Firefox and WebKit. This measures document state, not physical display timing.

- On localized pages, [the theme controller](src/browser/theme.ts) reads `pheo.theme`, applies light or dark and synchronizes the control and `theme-color` across tabs. Switching back to the system color removes the override. Automatic mode tracks OS changes. A storage failure still permits a change in the current document.
- With JavaScript disabled, CSS follows the OS, the toggle stays hidden and a dark media-specific `theme-color` inside `noscript` precedes the light fallback. The script-free 404 uses the media query directly. The browser decides how to display its toolbar.
- [Language links](src/browser/language-links.ts) persist an explicit choice. The page language comes from the URL. The root page runs the [redirect controller](src/browser/redirect.ts).
- Article code and table wrappers start keyboard accessible. [A resize observer](src/browser/note-scroll.ts) keeps only horizontally overflowing regions in the tab order. Tables retain native semantics.

## CSS delivery

[Stylesheets](src/styles) load in order from shared tokens and global focus rules through layout, home and article styles to print overrides. System and manual dark mode share palette roles. Print uses light paper and code colors regardless of screen theme.

Inlining CSS avoids a render-blocking request on a cold visit and allows a hash-only stylesheet policy. In a controlled comparison with Astro 7.4.14, the English home cost 6,705 gzip bytes inline versus 7,224 with two external stylesheets. Across home, archive and article with a warm stylesheet cache, external CSS won at 16,401 versus 20,961 bytes. These are level-9 estimates for HTML and CSS without headers. Revisit [the comparison](docs/testing.md#maintenance-tools) if styles grow or repeat navigation becomes more common.

## Discovery and delivery

The [SEO model](src/data/seo.ts) derives canonical URLs, language alternates and Open Graph fields from the same published versions as navigation. Localized home pages describe a website and profile in JSON-LD, sharing person and website identifiers. Articles emit a blog posting with the original publication date and an optional modification date. Archives and project pages omit JSON-LD. The sitemap includes projects. RSS feeds contain notes only. Social metadata references a local 1200 × 630 PNG. The root provides an English preview for crawlers that do not follow scripts.

The [feeds](src/data/rss.ts) and [sitemap](src/pages/sitemap.xml.ts) use the same note groups and URL helpers. [Tests](docs/testing.md) independently derive the expected inventory from source, validate the generated files and exercise the built site in browsers. [CI/CD](docs/deployment.md) publishes the verified artifact and checks its revision and contents against the public site.
