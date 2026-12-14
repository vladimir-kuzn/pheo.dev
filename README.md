# pheo.dev

**English** · [Русский](README.ru.md)

Minimal bilingual personal developer website built with Astro, TypeScript and native CSS. Static HTML pages with a small inline preference script and no third-party runtime resources.

## Development

The reproducible toolchain is Node.js 26.15.0 (`.nvmrc`), npm 12.2.3 and Python 3.12.16 for tests. Use those versions locally and in CI. If needed, install the pinned npm with `npm install --global --ignore-scripts npm@12.2.3`.

The manifest accepts Node.js 26.15.0 or later and npm 12.x. The versions above are the tested CI pins. The minimum pair, Node.js 26.15.0 with npm 12.0.0, also passes local verification.

```sh
npm ci
npm run dev
```

Open <http://localhost:4321/en/> for English or <http://localhost:4321/ru/> for Russian. The RU / EN links navigate to static localized pages and work without JavaScript. Explicit URLs always determine language. Only the root URL negotiates from the valid saved `pheo.language` preference, then the first supported browser language, then English. Manual language-link activation saves the preference; without storage, navigation still works. The theme toggle retains automatic OS and manual preferences; without JavaScript the OS theme applies. Preferences are not sent to a server.

## Build and validation

```sh
npm run verify:local
npm run preview
```

The static output is in `dist/`. For a clean install with the committed lockfile, use `npm ci`.

## Dependency installation security

The project requires npm 12 and uses `strict-allow-scripts=true` in `.npmrc`. Dependency lifecycle scripts must be explicitly reviewed before installation; unknown scripts fail the install. The optional macOS-only `fsevents` dependency is explicitly denied in `package.json`. The package itself remains installable; only its lifecycle scripts are skipped.

Use `npm install-scripts ls` to review pending scripts. Review the dependency source and necessity before approving or denying a script; do not bypass the project policy to resolve installation errors.

Review dependency updates through a PR. Keep direct versions exact, regenerate the lockfile with pinned npm, and review new lifecycle scripts. Require the standard audit and test gates before merging.

## Code quality

Run `npm run verify:local` after `npm ci` for everyday changes. It uses the pinned
Node.js and npm without requiring Python, Playwright browsers or actionlint.
For the full `npm run verify` suite, activate a Python 3.12.16 virtual environment
(with the `python` command available) and install the browsers below. CI splits
static and browser checks across two jobs that share one build artifact.

| Command | Purpose |
| --- | --- |
| `npm run format` | Format supported source/configuration files (writes files). |
| `npm run format:check` | Verify Prettier formatting without writing files. |
| `npm run lint` | ESLint (JS/TS/Astro), Stylelint, Markdownlint and actionlint. |
| `npm run check` | Astro and TypeScript strictest typecheck. |
| `npm run verify:local` | Format, source lint, types, unit tests, build and static HTML/XML validation. |
| `npm run verify:static` | Local verification plus actionlint, Python syntax checks, artifact mutations and isolated content fixture builds. |
| `npm run verify` | Static verification, Playwright Test, visual comparisons, a visual mutation and Lighthouse. Pixel comparisons require the Linux reference environment. |
| `npm run test:integration` / `npm run test:fixtures` | Validate `dist/` separately or build isolated synthetic notes. |
| `npm run test:unit` | Run all top-level `tests/*.test.mjs` suites. Use `node --test tests/content.test.mjs` for the note model and schema alone. |
| `npm run test:design` | Run the Chromium design subset of `test:e2e` against `dist/`. Inspect responsive, focus, touch, screenshot and print reports in `test-artifacts/design/`. |
| `npm run test:a11y` / `npm run test:performance` | Run the Chromium accessibility matrix or three [Lighthouse samples per profile and route](docs/engineering/production.md#performance-budgets) against an existing `dist/` (six desktop routes, two mobile). |

Follow the browser instructions below to run the browser checks locally.
Prettier deliberately does not rewrite
Markdown (including published content) or the npm-generated lockfile.
Markdownlint still validates Markdown structure; long lines, bold callouts and
compact table formatting are permitted, and duplicate headings are checked among
siblings. Stylelint uses the standard config with existing prefix-form media
queries to preserve browser compatibility.

The workflow linter downloads the exact actionlint 1.7.12 release for the
supported OS/CPU, verifies the pinned SHA-256 before extraction, and caches the
archive in ignored `.cache/`. It requires network access on first use and the
system `tar` command. The same core workflow lint runs without optional external
ShellCheck/pyflakes integrations on all machines. Linux x64 is exercised by CI;
other platform downloads are checksum-pinned but require local confirmation.
No lint check or verify command intentionally rewrites tracked files.

For a local run in the Ubuntu 24.04 reference environment, have Bash, jq, tar and the pinned toolchain available before running the full suite.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
nvm use
node node_modules/@playwright/test/cli.js install --with-deps chromium firefox webkit
npm run verify
```

## Browser tests

```sh
npx --no-install playwright install chromium firefox webkit
npm run build
npm run test:e2e
```

On Ubuntu use the installation command above to include system libraries.
The CI browser job tests the hash-verified build in all three engines. Run
`npm run test:visual` to check themes, layout and screenshots on an isolated
build with fixed test content. `npm run test:visual-mutation` verifies that an
intentional styling change still fails the comparison. CI saves screenshots on
failures. Ordinary edits to notes, translations and the contact address require
no screenshot updates. Published legacy URLs and fragment links are still verified.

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

Write Markdown below the frontmatter (headings start at H2; the page supplies H1). Use fenced code blocks, tables and images; keep assets in the repository. Set `draft: true` to exclude that language version from the archive, article and feeds. For translations set `translated: true`. Only published language versions have article URLs; each archive links to the available original with its language indicated. The unavailable article language is shown as non-interactive text. Reading time is estimated at 200 words/minute excluding fenced code; long notes get an automatic table of contents. The legacy RSS feed retains original-language items and existing GUIDs while linking to the published original locale; the sitemap lists every actual localized route. Both use the canonical domain pheo.dev. Preview with `npm run dev`, then open a pull request targeting `main`. After all CI checks pass, the tested build is automatically deployed to GitHub Pages.

Keep heading levels in order. With four or more headings, the contents list links to H2 and H3 in document order. Preserve existing IDs when editing headings. Describe each informative image in the article language. Only for decoration, write `![<!-- decorative -->](/assets/ornament.svg)`. The note renderer turns this explicit marker into `alt=""` while markdownlint still flags an accidentally empty label. The build catches missing and whitespace-only alternatives. Review whether the text conveys the image’s purpose in context.

## GitHub Pages

Configure Settings → Pages → Source → GitHub Actions (requires an eligible plan for private repositories). The CI/CD workflow (`.github/workflows/ci.yml`) builds once, validates the static output, and runs Playwright against that same artifact. Pushes to `main` deploy the tested artifact only after validation, browser tests and dependency audits succeed. Pull requests run checks without publishing. For a branch without a pull request, use Actions → CI/CD → Run workflow and select the branch. Failed checks leave the deployed site unchanged. Runs on `main` are serialized; outdated revisions are skipped before deployment.

For a manual deployment, open Actions → CI/CD → Run workflow and select `main`. Manual runs use the same validation, browser and dependency-audit gates. DNS and repository visibility are managed separately.

After deploy, the `production` job compares public HTTPS responses and `/version.json` with the verified artifact. See the [production runbook](docs/engineering/production.md) for verification and rollback.

The [acceptance ledger](docs/engineering/acceptance.md) records the stage evidence, benchmark profile and remaining owner checks.

## License and security

Original software code is licensed under the [MIT License](LICENSE), subject to the scope in [CONTENT-LICENSE.md](CONTENT-LICENSE.md). Personal materials, articles and branding are not licensed under MIT. Third-party materials retain their own terms. See [SECURITY.md](SECURITY.md) for private vulnerability reporting and [repository settings](docs/engineering/repository-settings.md) for the maintainer checklist.

## Language URLs and legacy links

All content pages use explicit `/en/` or `/ru/` prefixes. The root is a static
language-selection redirect; without JavaScript its fallback is English.
Old unprefixed notes URLs use static compatibility redirects with canonical
targets and visible links. Existing locale-prefixed Markdown IDs remain
stable. A known historical Russian heading hash on an old article URL
navigates to the Russian URL via an allowlist. Other hashes and query strings
are carried to the default published locale by JavaScript. Without JS the
static fallback cannot guarantee fragment or query preservation; use the
language links. These are HTML redirects, not server-side HTTP 301 responses.
Localized RSS feeds are `/en/rss.xml` and `/ru/rss.xml`; `/rss.xml` remains
the original-language legacy feed with unchanged legacy GUIDs. Sitemap
contains only canonical content URLs. See [approved amendment](docs/engineering/p03-routing-amendment.md).

## Architecture and content validation

See [ARCHITECTURE.md](ARCHITECTURE.md) for build/runtime boundaries. The
`npm run verify` command also runs pure Node unit tests. Frontmatter permits
only the documented fields, date-only ISO calendar dates, unique normalized
tags and boolean flags. A published note must have exactly one published
original; a translated version cannot publish without its original.
