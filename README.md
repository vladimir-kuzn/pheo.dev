# pheo.dev

Minimal bilingual personal developer website built with Astro, TypeScript and native CSS. One static HTML page with a small inline preference script and no third-party runtime resources.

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

- `src/pages/`: single home route.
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
