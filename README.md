# pheo.dev

**English** · [Русский](README.ru.md)

A bilingual portfolio and technical blog. Astro builds static HTML from TypeScript, Markdown and native CSS. The site has no client framework or third-party runtime resources.

## Quick start

From the repository root use Node.js 26.15.0 ([.nvmrc](.nvmrc)) and npm 12.2.3, the CI versions. If needed, install npm with `npm install --global --ignore-scripts npm@12.2.3`. Python and browsers are optional for everyday development.

```sh
npm ci
npm run dev
```

Open [English](http://localhost:4321/en/) or [Russian](http://localhost:4321/ru/). Stop a foreground server with Ctrl+C. Run `npm run verify:local` before opening a PR, then `npm run preview` to inspect the built site.

If Astro starts in the background, use `npm run dev -- stop` or `npm run preview -- stop` in the same checkout.

| Command | What it checks or produces |
| --- | --- |
| `npm run build` | Static files in `dist/` |
| `npm run verify:local` | Formatting checks, source lint, types, unit tests, build and HTML/XML checks |
| `npm run test:e2e` | Functional, accessibility and design tests on an existing build |
| `npm run verify` | Full local suite including static checks, browser tests, visual comparisons and Lighthouse |

See [verification setup](ARCHITECTURE.md#validation-and-delivery) for Python, browser installation, the Linux visual baseline and the separate CI audit. If npm blocks a dependency script, [review it](docs/engineering/repository-settings.md#dependency-and-security-controls) before continuing.

## How the site works

- [Routes](src/pages) compose shared [components](src/components), [translations](src/i18n) and [site data](src/data/site.ts). [Architecture](ARCHITECTURE.md) explains the build and the small inline scripts.
- Explicit locale URLs always win. Only `/` chooses a language from the saved preference, browser languages, then English. Without JavaScript the root defaults to English, language links work and the theme follows the OS.
- Preserve old URLs, heading IDs and RSS identifiers. See the [routing agreement](docs/engineering/p03-routing-amendment.md) for legacy redirects and feeds.

## Publishing notes

Create `src/content/notes/<slug>/en.md` or `ru.md` using a slug of lowercase ASCII letters and digits with hyphens between words. Start with this frontmatter and add Markdown below it.

```yaml
---
title: "Title"
description: "Short summary"
publishedAt: 2024-07-29
updatedAt: null
tags: [PHP, Laravel]
draft: false
---
```

Keep one published original per slug. Add the other language alongside it with the same `publishedAt` and `translated: true`. Use `draft: true` to hide a version. Start headings at H2, keep levels in order and describe local images in the article language. See [authoring rules](ARCHITECTURE.md#writing-notes) for dates, anchors and decorative images.

Preview the change and open a PR into `main`. PRs run checks without publishing. After merge, [CI/CD](.github/workflows/ci.yml) deploys the tested main build to GitHub Pages and checks the live site. See [release verification and rollback](docs/engineering/production.md) and [engineering status and history](docs/engineering/README.md).

## License and security

Original software code is covered by the [MIT License](LICENSE) within the scope of [CONTENT-LICENSE.md](CONTENT-LICENSE.md). Personal materials, articles and branding are excluded. Third-party materials retain their own terms. [Report vulnerabilities privately](SECURITY.md).
