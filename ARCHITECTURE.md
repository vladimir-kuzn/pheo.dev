# Architecture

pheo.dev is a static Astro site. GitHub Pages serves the tested build artifact;
there is no application server, client framework, database or remote runtime.

## Build-time boundaries

- `src/config/site.ts` defines the origin, locales, preference keys and shared
  theme values. Astro configuration consumes this origin; typed route helpers
  generate canonical and compatibility paths.
- `src/content.config.ts` is the Markdown IO/schema boundary. Astro parses
  Markdown and frontmatter. A narrow raw-date check uses the already locked
  YAML parser without timestamp coercion to reject invalid calendar dates.
  The schema rejects unknown fields, non-boolean flags, empty strings,
  duplicate normalized tags and invalid date ordering. The synchronous
  `generateId` callback receives parsed data and needs the original YAML
  to distinguish calendar dates from normalized timestamps.
- `src/build/note-markdown.ts` uses Satteri's plugin and tree types. The
  Astro configuration is checked with `@ts-check`. Both go through
  `npm run check` with the same strict TypeScript settings as the site.
- `src/data/note-model.ts` groups and orders entries without Astro runtime
  imports. A published group has exactly one published original, with
  translations sharing the date. Draft-only groups are excluded; missing
  translations fall back to the actual original, never to a fabricated URL.
  `notes.ts` is the thin Astro content adapter.
- Static locale pages compose shared components and `BaseLayout.astro`.
  `DocumentHead.astro` owns page metadata, canonical/feed links and the
  build-generated browser script. RSS and sitemap use shared URL/XML helpers.
  Published Markdown and stable heading IDs remain unchanged.

## Browser boundaries

Localized pages run the compiled theme and language-link modules.
The theme controller applies its initial state inline before paint and
listens for user interaction, OS changes and storage events. The system
theme remains usable without JavaScript. A language-link click may store
a preference; the URL alone determines the document's language.

On articles, the Markdown build names code blocks and table wrappers and
makes them keyboard accessible without JavaScript. Tables keep their native
layout. An article-only resize observer keeps regions in the tab order
only while they overflow horizontally.

Root and unprefixed legacy documents use a separate typed redirect module.
Targets are build-generated same-origin paths; known legacy fragments are
allowlisted. The root resolves saved locale, supported browser languages,
then EN. Explicit locale URLs never negotiate. No-JS HTML redirects remain
available, with the documented legacy fragment limitations.

The build compiles the self-contained browser entries with the pinned
TypeScript compiler. After type erasure and CommonJS transformation, a
tree walk rejects runtime imports and reserves the identifier `require`.
A local wrapper invokes the selected export with HTML-safe JSON. A classic
inline script runs before parsing resumes, even when the response arrives
in chunks. The compiler, content model, YAML parser and Astro build code
stay out of the browser. The [script policy](docs/engineering/production.md#script-and-resource-policy)
checks the final bytes before allowing execution. Shared background colors
come from theme configuration. CSS implements automatic and manual themes.

## Validation and delivery

`npm run verify:local` runs formatting and source lint, strict Astro type checking,
Node unit tests, the static build and the Node artifact validator for HTML/XML.
`npm run verify:static` also runs workflow lint, Python syntax checks, artifact
mutations and isolated content fixture builds.
`npm run verify` adds Playwright Test, visual comparisons, a visual mutation and Lighthouse.
CI runs browser tests and audit in separate mandatory jobs. Production deployment is only from protected main
after successful validate, browser and audit gates. Acceptance evidence and
approved deviations are recorded in [the ledger](docs/engineering/acceptance.md).

The static gate runs the full isolated content suite. The browser job
depends on it and uses `npm run test:fixtures -- --browser-only` for the
initial fixture build, delayed-image and scroll checks. Use
`npm run test:fixtures -- --browser` for both parts in a standalone run.
`npm run test:visual -- --with-mutation` builds the fixed content once,
runs the normal visual suite and runs the deliberate mutation on a copy.
Neither fixture is published.

## Style ownership

The global stylesheet imports follow a deliberate order: tokens, global
base and focus, site layout/preferences, home sections, notes/prose and
print overrides. Semantic palette roles keep the approved graphite colors;
the dark palette is defined once and selected through system or manual
mode. Shared typography, shell dimensions and repeated border/spacing
roles use tokens; one-off layout values remain local. Site header, nav,
footer and home-section selectors are explicit, so Markdown and future
components do not inherit unrelated layout rules. Print runs last and
selects readable light palette/code styles even in dark mode. No CSS
framework, new runtime dependency or cascade layers are introduced.

Keep Astro's inline stylesheets. On the Q07 artifact the EN home costs
6705 gzip bytes for HTML and CSS. Astro's external mode costs 7224 bytes
and two extra requests. Combining the two files in order costs 6795 bytes
and one extra request. Over home → archive → article with warm CSS the
totals are 20961, 16401 and 15928 bytes respectively. External styles save
bytes on repeated navigation. Inline wins on each cold route, avoids a
render-blocking fetch and preserves the existing hash-only stylesheet
policy. Revisit if the CSS grows or repeated navigation warrants the trade.

Run `npm run test:design` against a built site and
`python tests/css_delivery.py INLINE_DIR EXTERNAL_DIR OUTPUT.json` for
the isolated comparison. See the [Q07 ledger](docs/engineering/acceptance.md#q07--css-simplification)
for the fixture, cache assumptions and limitations. Local transfer estimates
do not establish real-user latency.

## Discovery metadata

Canonical locale pages share a typed SEO model. Alternate routes are derived
only from actual available translations; the default alternate follows the
approved P03 routing amendment. Open Graph and JSON-LD use existing public
copy and published note dates. JSON script payloads share the escaped
serializer with the compiled preference controllers. The root selection and
legacy compatibility documents are noindex; the standalone bilingual 404 is
also noindex and does not require JavaScript. Three RSS feeds retain their
P03 semantics. Social preview artwork is subject to owner approval.

The owner-approved graphite social card is a local 1200×630 PNG. Source
`tools/social-preview.svg` and `python tools/social-preview.py` allow
regeneration using the pinned Playwright environment (system sans-serif
font depends on runner). Metadata references the image but never loads it
in page markup. The root selection document exposes the EN homepage
preview for crawlers that do not execute its redirect. Canonical locale
pages use localized descriptive image alt text. No external image service.

## Browser verification

Playwright Test runs named TypeScript cases against the built artifact on a
loopback static server with explicit 404 and trailing-slash semantics.
Chromium, Firefox and WebKit projects isolate browser contexts; retries are
disabled and traces/screenshots retained on failure. Chromium and WebKit
run mobile touch cases that observe actual touch events. Firefox runs the
functional suite at narrow and wide viewports. The Chromium design project
checks reflow, every sequential focus target, print and touch geometry.
It uses the same server, request guard and browser installation as the
functional tests. Set `TEST_DIST` and `DESIGN_OUTPUT` to override the
artifact and diagnostics directories for `npm run test:design`.

Isolated fixture builds and visual mutations operate on temporary files.
The browser job checks the same artifact that deploy receives.
See [P07 coverage](docs/engineering/p07-test-parity.md) and the
[Q08 comparison](docs/engineering/acceptance.md#q08--testing-infrastructure).
The standalone CSS experiment, social card generator and historical P00
capture still use Python. For the two current maintenance tools, install
`python -m pip install -r tests/requirements.txt` in the virtual environment
and run `python -m playwright install chromium`. Reproduce P00 with the
[recorded historical environment](docs/engineering/acceptance.md#reproduction-and-retention).
