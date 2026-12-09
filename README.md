# pheo.dev

A minimal bilingual personal developer website. Plain HTML and CSS; no JavaScript, dependencies, external fonts or build step.

## Local preview

```sh
python3 -m http.server 8000 --directory public
```

Open http://localhost:8000/ (English) or http://localhost:8000/ru/ (Russian).

## Validation

```sh
python3 tests/check.py
```

## GitHub Actions and Pages

CI checks local links and HTML structure and runs Chromium smoke tests at desktop and mobile viewport sizes. Screenshots are uploaded as workflow artifacts.

To run browser tests locally:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/browser.py
```

Deployment is manual. When ready, configure Settings → Pages → Source → GitHub Actions (requires an eligible plan for private repositories). Run Deploy Pages on the default branch. Pages can expose content publicly even when the source repository is private. Review the content and domain settings before deploying.

## Before publication

- Review name, biography, skills, public contact email and project links in both HTML files.
- Everstyle currently links to the public assets repository; replace with the preferred project URL when available.
- Add the actual résumé and its link when ready; no fabricated résumé is included.
- Replace the empty notes section once articles exist.
- Review accessibility and visual appearance on desktop and mobile. Automated checks cover local links and basic HTML structure, not rendered layout.
- If the repository remains private, the footer source-code link will require authorization.

## Structure

`public/index.html` (EN), `public/ru/index.html` (RU), `public/assets/site.css` (shared styling), `tests/check.py` (validation), `.github/workflows/` (CI and manual Pages deployment).
