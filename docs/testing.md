# Testing

**English** · [Русский](testing.ru.md)

Use a Git checkout with the [README toolchain](../README.md#quick-start) and run `npm ci`. Run commands from the repository root. Stop other test servers on `127.0.0.1:4173` before running browser, fixture or performance checks.

## Choose a check

| Command | Coverage |
| --- | --- |
| `npm run verify` | Prettier, ESLint, Stylelint, Markdownlint, strict Astro type checking, unit tests, build and artifact validation |
| `npm run verify:full` | Everything in `verify` plus workflow lint, Python syntax, mutations, fixtures, Playwright, visual comparisons and Lighthouse |

CI runs the full suite before deployment, on manual runs and on PRs with code, configuration or test changes. PRs limited to root Markdown files, `docs/`, `src/content/notes/` and project Markdown under `src/content/projects/` skip mutations, content fixtures and Lighthouse. Changes to `src/content/relations.yaml` trigger the full suite. Markdown PRs still run all functional, accessibility, layout and visual checks on top of `verify`, workflow lint and Python syntax checks.

Use `npm run format:check` to check formatting. `npm run format` rewrites files. Markdownlint covers Markdown separately. Run `node tools/actionlint.mjs` to lint workflows. [The actionlint wrapper](../tools/actionlint.mjs) needs Git repository metadata, network access and `tar` on Linux. It checks the pinned archive digest before use and caches the download under `.cache/`.

The [dependency audits](security.md#dependencies) run separately in CI. The [production smoke test](deployment.md#verify-a-release) needs an actual published revision and its artifact.

## Dev Container

The [Dev Container](../.devcontainer/devcontainer.json) supports GitHub Codespaces and VS Code on Docker using native AMD64 or ARM64. Initialization installs locked npm and Python dependencies and the corresponding Playwright browsers, including Chromium for the Python maintenance tools. Wait for initialization to finish before running commands.

```sh
npm run dev -- --host 0.0.0.0
```

Stop the development server before running tests if needed. Run `npm run verify` and `npm run test:e2e` (the former builds the site). The Python virtual environment is already on `PATH`. After dependency changes, rerun `bash .devcontainer/setup.sh`; rebuild the container after toolchain changes. Use a separate checkout for native development or reinstall dependencies when switching between host and container architectures.

CI uses Ubuntu 24.04 x86_64 as the reference for exact visual comparisons and Lighthouse. Local fonts, libraries and hardware can differ. CI does not test the Dev Container separately.

## Full environment

CI uses Ubuntu 24.04 x86_64, Python 3.12.16 and the Node.js and npm versions in the quick start. In a clean checkout after `npm ci`, run the following with permission to install browser system libraries.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
node node_modules/@playwright/test/cli.js install --with-deps chromium firefox webkit
npm run verify:full
```

The virtual environment supplies `python3` for syntax checks. No Python packages are needed for this suite. On macOS, install the browsers with `node node_modules/@playwright/test/cli.js install chromium firefox webkit`, then run `npm run verify`, `npm run test:e2e` and `node tests/integration/content-fixtures.mjs --browser`. Use the Linux CI job for exact pixels.

## Source and artifact failures

- `npm run check` checks Astro and TypeScript. `npm test` exercises the content model, preferences, routing, metadata, compiler, policy, performance thresholds and workflow behavior.
- `npm run build` produces `dist/`. Run `npm run test:integration` with the same `GITHUB_SHA` environment as the build. The [validator](../tests/integration/artifact.mjs) derives routes from source, parses HTML and XML, and checks links, IDs, languages, feeds, SEO, CSP, build identity and sizes. The checks are grouped by contract in [`tests/integration/artifact/`](../tests/integration/artifact). For a missing target, inspect the emitted path and fragment as well as the source link.
- `node tests/integration/mutations.mjs` damages temporary copies of a passing build. Each change must trigger the intended diagnostic. A failure for a different reason can hide a regression. Check the unmodified artifact first.
- `node tests/integration/content-fixtures.mjs` builds isolated notes with single languages, translations, drafts, unusual headings, images and invalid input. HTML fixture assertions inspect parsed elements and attributes. A rejected fixture must fail for the expected reason; temporary changes are restored or removed in `finally`. Full runs use `--browser` to also test delayed images and keyboard scrolling with and without scripts.

Use the [pheo.dev project sources](../src/content/projects/pheo-dev) for project tests. Unit tests check unique slugs, translation pairs, Markdown fields and `relations.yaml`. The artifact validator checks links in both directions. A temporary copy of the project gets an image and a code block. The fixture replaces the image without editing Markdown and checks the new dimensions in HTML. With `--browser` it also verifies the Tab order after viewport changes.

## Browser failures

Run `npm run test:e2e` after a build. The [Playwright projects](../playwright.config.ts) use isolated contexts, zero retries and a [loopback server](../tests/support/static-server.mjs) with trailing slash and 404 handling. The request guard checks external requests, failed responses, page errors and CSP violations. Only the specific missing-page fixture may return 404. Outbound destinations need separate review.

- Chromium, Firefox and WebKit cover locale selection, themes, history, portfolio rendering and script-free navigation. Functional suites are grouped by behavior under [`tests/e2e/`](../tests/e2e); tests check both groups against project configuration and follow links from the card to the project, related note and back. Both translations of the pheo.dev project are covered by theme, language, accessibility, responsive layout and print checks. The archive navigation test uses reduced motion so smooth scrolling cannot intercept the next click. Chromium and WebKit also check touch events. Firefox runs narrow and wide viewports but skips the two touch cases because it lacks Playwright's `isMobile` support.
- `npx playwright test --project=accessibility` runs Chromium axe checks across themes and viewports, keyboard and forced-color checks, and browser text scaling. `npx playwright test --project=design` exercises responsive geometry, computed text resizing, sequential focus, print and touch layout.
- Inspect traces and screenshots under `test-artifacts/playwright/` and layout diagnostics under `test-artifacts/design/`. Preserve relevant failures before another Playwright run reuses the output directory. Use `TEST_DIST` to point Playwright at another build or `DESIGN_OUTPUT` to redirect design diagnostics.

Emulation does not establish screen-reader behavior, WCAG conformance or physical device support. For manual coverage, record the revision, OS, browser and assistive technology versions. Check language switching, article fragments, theme changes, 200% text, local scrolling, focus and touch on available devices. Include iOS Safari, Android Chrome, Windows Firefox and Edge when possible. Record gaps separately.

## Visual references

The FreshCraft diagrams have a separate check against the built site. Run `node_modules/.bin/playwright test --project=design -g "FreshCraft diagrams"` after `npm run build`. The tests check the card layout, connectors and arrows in both languages and themes at 320 and 1440 pixels. On Linux x86_64 they also compare each diagram with its [reference image](../tests/visual/diagrams) using the Chromium environment described below. Review the actual and diff attachments before replacing any affected PNGs. These 16 images are separate from the full-page fixture and its manifest.

`npm run test:visual -- --with-mutation` builds a temporary site with the bilingual [Markdown playground](../src/content/notes/markdown-playground) and [pheo.dev project](../src/content/projects/pheo-dev). The fixture links these pages together and uses [fixed translations and site data](../tests/fixtures/visual). The Everstyle card represents the second group. Content changes can affect several references. The suite checks header geometry and 32 full-page screenshots across four pages, two languages, two themes and two viewports. The [manifest](../tests/visual/reference-manifest.json) records the environment, filenames, lengths, dimensions and SHA-256 digests of the [reference images](../tests/visual/reference).

The reference environment is Linux amd64 running `mcr.microsoft.com/playwright:v1.66.0-noble` with the Ubuntu packages `fonts-dejavu-core`, `fonts-dejavu-mono` and `fonts-dejavu-extra`. The last package supplies the italic faces used in the article.

The [comparison](../tests/e2e/visual.spec.ts) requires exact decoded RGBA equality. The mutation changes a heading color and its CSP hash on a copy. It must fail the selected comparison with actual, expected and diff PNGs. Use `npm run test:visual` or `npm run test:visual -- --mutation` to isolate a failure.

1. Inspect all three images. Check Chromium version, OS, fonts, device scale and fixture data before attributing differences to layout.
2. For an intentional visual change, review the affected states on the reference Linux runner. Automatic snapshot updates are disabled. Use the reviewed actual PNG attachments for the affected filenames in `tests/visual/reference/`.
3. Update matching manifest entries and any intentionally changed environment information. Review the binary diff and rerun the full visual command including the mutation.

## Performance budgets

Run `npm run test:performance` on a built site with Playwright Chromium installed. [Lighthouse](../tests/integration/performance.mjs) starts a fresh browser for each of three samples per route and profile. The smaller mobile matrix covers the Russian home, article and project. Revisit that selection if the content mix changes.

| Profile | Routes | CSS pixels and DPR | Simulated RTT, throughput, CPU slowdown | LCP | TBT |
| --- | --- | --- | --- | ---: | ---: |
| Desktop | EN and RU home, archive, Markdown playground and pheo.dev project | 1350 × 940, 1 | 40 ms, 10240 Kbps, 1× | ≤ 1500 ms | ≤ 50 ms |
| Mobile | RU home, Markdown playground and pheo.dev project | 412 × 823, 1.75 | 150 ms, 1638.4 Kbps, 4× | ≤ 2500 ms | ≤ 100 ms |

[Thresholds](../tests/integration/performance-budget.mjs) apply to median Performance (≥ 95), LCP, CLS (≤ 0.01) and TBT. Every sample must score 100 for Accessibility and SEO and at least 95 for Best Practices. Inspect individual reports and `test-artifacts/lighthouse/summary.json` for failures, requests and metrics.

- Level-9 gzip estimates count each initial URL once, including the favicon. Home HTML must fit 15 KiB and initial resources 30 KiB. Measured archives, articles and projects allow 128 KiB for initial resources excluding HTML.
- Every localized content page allows 4 KiB of inline CSS and 3 KiB of executable JavaScript, already included in HTML. Archive, article and project shells allow 12 KiB excluding only the inner markup of `.note-list` for archives or `.prose` for articles and projects.
- Each image, including deferred images and localized note and project previews, must fit 256 KiB raw. The shared preview for the home and archive pages must stay below 100,000 bytes.

Lab scores cannot establish real-user latency or INP. For production regressions, verify the release, compare response times on different networks and check available field data with its URL or origin scope and collection window.

## Maintenance tools

For the two standalone Python tools, activate the virtual environment above, run `python -m pip install -r tests/requirements.txt` and then `python -m playwright install chromium`.

- `python tools/social-preview.py` renders the [source SVG](../tools/social-preview.svg) and refreshes the tracked homepage preview and shared background. The homepage font varies by host. Review the artwork before committing a change.
- `python tests/css_delivery.py INLINE_DIR EXTERNAL_DIR OUTPUT.json` takes two prebuilt directories, one with inline CSS and one experimental build with linked stylesheets and a compatible policy. Keep the experiment isolated from production. Use the same revision, dependencies and content. The tool compares gzip estimates and checks stylesheet reuse over three English routes with a synthetic one-hour cache on loopback.

The Astro build creates a localized `social-preview.png` for each published note and project using the shared background and bundled Inter font. The artifact check compares each localized PNG pixel by pixel with a reference rendered from the page heading and the expected section label for its language. It verifies the Open Graph and Twitter links and rejects HTML references that load any preview as a page resource.
