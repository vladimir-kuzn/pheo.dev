# P07 test parity ledger

Work in progress. Baseline is accepted P06. The Python suite remains the
reference and mandatory check until the corresponding replacements have
passed and been reviewed.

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
| Python mobile is_mobile/touch context and screenshots | Dedicated visual/responsive projects | Pending; Python retained |
| check.py HTML/XML/metadata/inventory and security checks | I01–I06 parse5/saxes | Expanded I01–I06 PASS; original retained; final CI pending |
| design.py responsive, print, local overflow, touch, focus | Playwright Test design cases | Pending |
| css_delivery.py P05 measurements | Build comparison diagnostic | Pending |
| P03/P04/P06 isolated fixture builds | Durable fixture runner | Pending |
| P00 visual capture and per-pixel comparison | Durable reference and comparator | 24/24 original PNGs byte-identical; V01 permanent reference implemented, CI pending |
| Critical artifact contract mutations | I01–I06 isolated mutation runner | 16/16 PASS in bootstrap; final CI pending |
| Existing architecture.test.mjs | Same node:test, extend boundary/mutation cases | Retained |

E2E uses same-origin loopback server, project-specific browser engines,
fresh Playwright Test contexts, no retries, guard against unexpected
requests, request failures, page errors and HTTP errors. A deliberately
missing fixture URL is allowed only for its expected 404 case. CI downloads the validated artifact with digest mismatch set to error; both old and new browser suites run against it. The deploy job remains unchanged. Final proof pending.
