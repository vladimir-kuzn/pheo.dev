# pheo.dev

Minimal bilingual personal developer website built with Astro, TypeScript and native CSS. Static HTML output, no client-side JavaScript or third-party runtime resources.

## Development

Node.js 24 LTS and npm.

```sh
npm install
npm run dev
```

Open http://localhost:4321/ (EN) or http://localhost:4321/ru/ (RU).

## Build and validation

```sh
npm run check
npm run build
python3 tests/check.py
npm run preview
```

The static output is in `dist/`. For a clean install with the committed lockfile, use `npm ci`.

## Browser smoke tests

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r tests/requirements.txt
python -m playwright install chromium
npm run build
python tests/browser.py
```

CI runs type checks, builds the site, validates links and the absence of client scripts, and tests both languages on desktop and mobile. Screenshots and the static build are uploaded as workflow artifacts.

## Architecture

- `src/pages/`: localized routes.
- `src/layouts/`: shared page shell.
- `src/components/`: header, introduction, project cards, skills, notes and footer.
- `src/i18n/`: typed translation dictionaries.
- `src/data/site.ts`: shared site metadata, projects and skill data.
- `src/styles/`: CSS design tokens and shared styles.
- `public/`: unchanged static assets.
- `tests/`: HTML validation and Playwright smoke tests.

## GitHub Pages

Deployment is manual. Configure Settings → Pages → Source → GitHub Actions when ready (requires an eligible plan for private repositories). Run Deploy Pages on the default branch. Review public contact information and domain settings before publication. No DNS or visibility changes are part of this migration.

Before publication, replace the Everstyle assets link with the preferred project link if available, add a real résumé, review the copy and screenshots, and consider whether the source-code link should remain visible with a private repository.
