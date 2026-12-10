# pheo.dev

**English** · [Русский](README.ru.md)

Minimal bilingual personal developer website built with Astro, TypeScript and native CSS. Static HTML pages with a small inline preference script and no third-party runtime resources.

## Development

Node.js 24 LTS (24.15 or newer) and npm 12. CI uses npm 12.2.3 explicitly.

```sh
npm ci
npm run dev
```

Open http://localhost:4321/. The page follows the browser's preferred supported language (English or Russian; English fallback) and OS color scheme. The header uses RU / EN text buttons and one sun/moon toggle. Selecting the browser language or system theme clears the corresponding override and resumes automatic detection. Selecting the opposite value stores a manual override locally; preferences are not sent to a server. Tooltips identify automatic preferences. With JavaScript disabled the English page remains usable and follows the OS theme.

## Build and validation

```sh
npm run check
npm run build
python3 tests/check.py
npm run preview
```

The static output is in `dist/`. For a clean install with the committed lockfile, use `npm ci`.

## Dependency installation security

The project requires npm 12 and uses `strict-allow-scripts=true` in `.npmrc`. Dependency lifecycle scripts must be explicitly reviewed before installation; unknown scripts fail the install. The optional macOS-only `fsevents` dependency is explicitly denied in `package.json`. The package itself remains installable; only its lifecycle scripts are skipped.

Use `npm install-scripts ls` to review pending scripts. Review the dependency source and necessity before approving or denying a script; do not bypass the project policy to resolve installation errors.

## Browser smoke tests

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r tests/requirements.txt
python -m playwright install chromium
npm run build
python tests/browser.py
```

CI runs type checks, builds the site, validates links and the single inline script, and tests both languages and themes on desktop and mobile, persistence, automatic settings and fallbacks. Screenshots and the static build are uploaded as workflow artifacts.

## Architecture

- `src/pages/`: home, notes archive, article and XML feed routes.
- `src/layouts/`: shared page shell.
- `src/components/`: header, introduction, project cards, skills, notes and footer.
- `src/i18n/`: typed translation dictionaries.
- `src/data/site.ts`: shared site metadata, projects and skill data.
- `src/styles/`: CSS design tokens and shared styles.
- `public/`: unchanged static assets.
- `tests/`: HTML validation and Playwright smoke tests.

## Publishing notes

Create `src/content/notes/<slug>/ru.md` and/or `en.md`. Use a lowercase kebab-case slug and the same publication date for translations.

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

Write Markdown below the frontmatter (headings start at H2; the page supplies H1). Use fenced code blocks, tables and images; keep assets in the repository. Set `draft: true` to exclude that language version from the archive, article and feeds. For translations set `translated: true`. The original remains visible when a translation is unavailable. Reading time is estimated at 200 words/minute excluding fenced code; long notes get an automatic table of contents. The RSS feed uses the original language, and RSS and sitemap use the canonical domain pheo.dev. Preview with `npm run dev`, then commit and push to `main`. After all CI checks pass, the tested build is automatically deployed to GitHub Pages.

## GitHub Pages

Configure Settings → Pages → Source → GitHub Actions (requires an eligible plan for private repositories). The CI/CD workflow (`.github/workflows/ci.yml`) builds once, validates the static output, and runs Playwright against that same artifact. Pushes to `main` deploy the tested artifact only after both jobs succeed. Pull requests and other branches run checks without publishing. Failed checks leave the deployed site unchanged. Runs on `main` are serialized; outdated revisions are skipped before deployment.

For a manual deployment, open Actions → CI/CD → Run workflow and select `main`. Manual runs use the same validation and browser gates. DNS and repository visibility are managed separately.

Before further public updates, review whether to replace the Everstyle assets link with the preferred project link if available, add a real résumé, review the copy and screenshots, and consider whether the source-code link should remain visible with a private repository.
