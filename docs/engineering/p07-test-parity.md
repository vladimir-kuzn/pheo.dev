# P07 test parity ledger

Baseline is accepted P06. The prior Chromium smoke suite can be reproduced
from `b6fe818cb568aa463e1dbce1bda8d04bfb423557`. Its assertions map to
Playwright Test as follows.

This table records the original migration. For the current design command
and unit suites see the [Q08 comparison](acceptance.md#q08--testing-infrastructure).

V01 now compares screenshots from
an isolated build with fixed test content. V02 verifies that revealing the
theme control does not shift the header or main content.
The [original captures](https://github.com/vladimir-kuzn/pheo.dev/tree/5c060fb554a21a9fd0d22edd5558ea22a2375965/tests/visual)
remain available in Git history.

| Existing check | New test ID / destination | Status |
| --- | --- | --- |
| browser.py home, theme, storage, history, language and work navigation | E2E-01 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py archive, article, language, code blocks, TOC, date, back and brand links | E2E-02 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py seven root language negotiation cases | E2E-03 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py unavailable localStorage language/theme | E2E-04 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py historical heading fragments and query | E2E-05 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py actual cross-tab storage and OS changes | E2E-06 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py first observable animation frame | E2E-07 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| browser.py no-JS routes and social image request/decode | E2E-08 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| P06 standalone 404 recovery | E2E-09 | Implemented; bootstrap E2E-01–09 PASS, final CI pending |
| Python Chromium mobile and touch | E2E-10 in Chromium and WebKit; V01 for original mobile screenshots | Actual `touchstart`, preference and navigation checks in EN/RU; Firefox uses narrow viewports |
| check.py HTML/XML/metadata/inventory and security checks | I01–I06 parse5/saxes | Expanded I01–I06 PASS; original retained; final CI pending |
| design.py responsive, print, local overflow, touch, focus | Existing standalone design diagnostic, retained for P08 | Available via `python tests/design.py` |
| css_delivery.py P05 measurements | Existing isolated build comparison | Available via `python tests/css_delivery.py` |
| P03/P04/P06 isolated fixture builds | `test:fixtures` | EN-only, RU-only, partial/all drafts, ambiguous originals, escaping, headings and references |
| P00 visual capture and per-pixel comparison | V01 and `test:visual-mutation` | 24 original PNGs retained; isolated heading-color mutation must fail with three PNG attachments |
| Critical artifact contract mutations | I01–I06 isolated mutation runner | 16/16 PASS in bootstrap; final CI pending |
| Existing architecture.test.mjs | Same node:test, extend boundary/mutation cases | Retained |

E2E uses same-origin loopback server, project-specific browser engines,
fresh Playwright Test contexts, no retries, guard against unexpected
requests, request failures, page errors and HTTP errors. The archive navigation
test uses the supported reduced-motion preference so a smooth-scroll animation
cannot intercept the next click after fragment navigation. A deliberately
missing fixture URL is allowed only for its expected 404 case. CI downloads the
validated artifact with digest mismatch set to error. The deploy job reuses
that artifact. Python remains for the independent static and maintenance checks
listed above, with the pinned requirements and Dependabot pip coverage.
