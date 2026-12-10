# Engineering acceptance — P00

Status: **NOT ACCEPTED / evidence collection in progress**. P01–P10 not started. Specification: Engineering Standard v1.0, 2026-12-10, §§3, 5 P00, 6.1.

## Source and CI

- Baseline main: [f06848797abf83300f63519955db1519501f93ff](https://github.com/vladimir-kuzn/pheo.dev/commit/f06848797abf83300f63519955db1519501f93ff); tree `76799775557d6e86f8353188a6efcc402084aab6`. Matches historical audit. Only main and no open PRs before starting; main unprotected, rulesets empty; baseline commit unsigned. Public repository; all three merge methods available, auto-merge off. Pages and environment API endpoints unavailable through connector; security settings not independently verified.
- [CI run 48456121312](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48456121312) on exact baseline SHA, push, success: validate (148844515288), browser (148844718829), deploy (148845395166). npm ci, astro check (0 errors/0 warnings), build, Python syntax/static checks, Chromium smoke passed. Deploy step success is not independent production verification.
- Runner Ubuntu 24.04 image 20261129.29.1, Node 24.22.3, npm 12.2.3, Python 3.12.16, Playwright 1.58.0, Chromium headless shell 145.0.7632.6 (v1208). Astro 7.4.14, @astrojs/check 0.9.12, TypeScript 5.9.3, markdown-satteri 0.4.10, github-slugger 2.0.0. Python transitive versions greenlet 3.5.6, pyee 13.0.1, typing-extensions 4.16.0.
- package-lock.json Git blob c39041bd2cc3eb302008b3e41a86bf36ab32db2d; .nvmrc 24; npm strict-allow-scripts=true, fsevents denied; npm 12.2.3 installed with --ignore-scripts. Existing CI builds once, downloads same static-site artifact for browser and deploy, main SHA guard and serialized main runs. Actions version tags, default contents: read, deploy only pages/id-token write. No workflow or config changes to product.
- Existing warnings: Actions target deprecated Node 20 (forced onto Node 24); DEP0040 punycode, DEP0169 url.parse, DEP0005 Buffer in CI tooling. Not Astro type errors; investigate in P01.

## Artifact inventory (verified downloaded ZIP SHA-256)

- [static-site](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48456121312/artifacts/16358679422): 26,164-byte ZIP, SHA-256 b73e389368ee2a21a2b471e7062164029705d3722ca24a7c16e4e373a9a51af8.
- [browser-screenshots](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48456121312/artifacts/16359546749): 4,073,752-byte ZIP, SHA-256 04e00431b449798fcb19fdce30366d6690aeb8c78c0e5ff0a88909005cafed9e. Both match GitHub metadata; expiry 2026-12-17. Preserve externally before expiry or regenerate at baseline SHA; no claim of permanent artifact retention.
- Sizes measured from ZIP members, bytes, Python gzip.compress(data, compresslevel=9, mtime=0), separately for inline blocks; no double count in initial logical size.

| Member | Raw | Gzip |
| --- | ---: | ---: |
| index.html | 22442 | 6703 |
| notes/index.html | 20413 | 6249 |
| notes/laravel-queues/index.html | 58340 | 11086 |
| assets/favicon.svg | 207 | 177 |
| robots.txt | 61 | 77 |
| rss.xml | 941 | 533 |
| sitemap.xml | 252 | 160 |
| Total | 102656 | 24985 |

| HTML route | Inline JS raw/gzip | Inline CSS raw/gzip |
| --- | --- | --- |
| / | 9649 / 2978 | 7883 / 2268 |
| /notes/ | 9464 / 2969 | 7883 / 2268 |
| /notes/laravel-queues/ | 9628 / 3131 | 7883 / 2268 |

One inline script and one inline stylesheet per document; local favicon only as separate automatic resource in markup. Home logical initial resource sum from markup = 6880 bytes gzip (HTML+favicon); not a measured network transfer. Runtime request inventory verified in supplemental run below; Lighthouse pending. No standalone JS/CSS assets in ZIP. Raw totals are extracted files, not ZIP size.

## Route, anchor and link inventory

All HTML defaults to lang=en; no /ru or custom 404. Existing routes /, /notes/, /notes/laravel-queues/, /rss.xml, /sitemap.xml, /robots.txt, /assets/favicon.svg.
- Home IDs: language-preference, theme-preference, main, about, work, engineering, notes. Local href/src: #about, #engineering, #main, #notes, #work, ./, ./assets/favicon.svg, ./notes/, ./notes/laravel-queues/, ./rss.xml.
- Archive IDs: language-preference, theme-preference, main. Local href/src: #main, ../, ../#about, ../#work, ../assets/favicon.svg, ../notes/, ../rss.xml, ./laravel-queues/.
- Article IDs: language-preference, theme-preference, main; en-core-components, en-1-jobs, en-2-queues, en-3-workers, en-4-supervisor; ru-основные-компоненты, ru-1-задачи-jobs, ru-2-очереди-queues, ru-3-воркеры-workers, ru-4-супервизор-supervisor. Local href/src: all ten heading fragments, #main, ../, ../../, ../../#about, ../../#work, ../../assets/favicon.svg, ../../notes/, ../../rss.xml.
- RSS 2.0 one Russian original, GUID/permalink https://pheo.dev/notes/laravel-queues/, pubDate Mon, 29 Jul 2024 00:00:00 GMT; self-link /rss.xml; no channel.language. Sitemap three HTML routes, no alternate entries. Preserve EN URLs, legacy fragments and RSS migration per P03/P06.
- Content blobs: src/content/notes/laravel-queues/en.md (4811 bytes, Git blob 089273f0c8fc14affa072af5a8c966d44ca6dd85); ru.md (8577 bytes, Git blob 09013953a139333224da02b0a104fba340f39458). Both publishedAt 2024-07-29, updatedAt null, draft false, tags PHP/Laravel/Redis/Queues/Supervisor; EN translated=true, RU original (flag absent). Git blob hashes include Git blob header, not raw SHA-256.

## Regression inventory

Locations refer to baseline SHA; IDs map to §6 of specification. All listed original checks passed in baseline CI; future IDs must be assigned in P07. No assertion removed.

| Existing check | Target IDs | Existing contract / permitted change |
| --- | --- | --- |
| tests/check.py:18–31,34–43 | T01 T03 T17 T18 | 1 h1, unique IDs, EN HTML, no /ru, one inline script; replace only old locale/script assumptions per P03/P04 |
| tests/check.py:44–54 | T07 T17 | Local targets/fragments resolve; preserve legacy anchors |
| tests/check.py:55–61 | T17 | RSS date/link and sitemap article; extend to locale/fixtures |
| tests/browser.py:18–53 | T04 T08 T09 T11 T14 | title, headings, project/skill counts, colors, theme-color, labels, buttons/icon/override storage, overflow, single pathname; change language controls/path only per P03 |
| tests/browser.py:67–85 | T01 T03 T08 T11 T13 | Desktop/mobile EN/RU, initial auto light/dark; screenshots |
| tests/browser.py:86–117 | T08 T09 T10 T14 | manual override, reload, Enter/Space, OS change and reset to auto; preserve theme |
| tests/browser.py:118–131 | T02 T03 T04 T12 | browser languagechange and manual locale, work anchor, page errors; URL-priority replaces auto DOM locale |
| tests/browser.py:132–161 | T02 T04 T07 T09 T11 T13 T17 | archive/article navigation, 4 code blocks, 5 TOC items, date, overflow, both locales/themes, TOC and back/home, no errors |
| tests/browser.py:163–177 | T03 T08 T17 | unsupported locale fallback EN; no-JS EN/system dark, hidden preferences, /ru 404, article code visible; P03 adds no-JS RU and language links |

Original screenshots: 8 home + 8 article, no archive. Desktop 1440×900 / mobile 390×844, DPR 1, full-page, mobile touch/is_mobile true. Fresh contexts for each home locale, home screenshots auto theme/language; article screenshots after explicit toggles, storage state depends on prior interactions in browser.py. Font stack system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif; actual font resolution not logged. The original CI does not check full keyboard traversal, cross-tab/unavailable storage or network interception; do not infer coverage. Supplementary runner is isolated from product and uses fresh contexts for each state.

## Known issues / risks

- Runtime DOM localization and both article translations in one document, no RU without JS; expected P03.
- Locale-dependent metadata, ambiguous original selection, no canonical/hreflang/OG/JSON-LD/custom 404; P03/P04/P06.
- Actions version tags and unsigned baseline, no rulesets; P01/P09. No assumed security feature status.
- No automated visual diffs; P07. Lighthouse first attempt failed during Chrome launch (debugging port); retry with isolated runner flags. No field metrics inferred.
- Local environment could not resolve github.com/pheo.dev; browser attempt with downloaded artifact returned net::ERR_BLOCKED_BY_ADMINISTRATOR on loopback. Web retrieval of public homepage/article/XML/missing URL also unavailable; not proof of production outage. Supplemental CI now establishes public endpoint evidence; owner RF network remains unverified. No DNS/Pages configuration changes.

## Supplemental evidence (unchanged original artifact)

- [Run 48460688079](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460688079): matrix step PASS, Lighthouse launch FAIL, public endpoint collection and upload PASS. [Artifact 16360509044](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460688079/artifacts/16360509044), 4,322,381 bytes, SHA-256 `4fc9a63ab7ff0d1c6c8d24703726ecb6149de3f428a71915a62193a312c21db3` independently matched downloaded ZIP; expires 2027-03-10. Contains 24 PNGs (home/archive/article × desktop/mobile × EN/RU × light/dark), matrix.json, profile.json and production.txt. Chromium 145.0.7632.6, Playwright 1.58.0, Linux 7.0.0-1018-aws/glibc 2.39, DPR 1, fresh context and both localStorage overrides null in all states. CSS font stack recorded, resolved system font not measured. Each state passed viewport/locale/background/no-page-errors checks and recorded only its own document URL (favicon not observed by headless request listener); no external requests observed during capture. Not a full interactive network audit.
- Independent production evidence at 2026-12-10 02:59:50 UTC: HTTP apex 301 → HTTPS apex 200; HTTPS home, archive, article, RSS, sitemap and robots all 200 with TLS verification 0; unknown path 404 with TLS verification 0. RSS/sitemap application/xml. No listed security headers observed on successful GETs; 404 has host-generated CSP. `https://www.pheo.dev/` failed certificate hostname verification (curl 60); do not bypass TLS; record for P09 and owner review. DNS output missing because dig flags suppressed it; retry. No DNS changes. Origin body/hash, RF access and administrative settings remain unverified.
- [PR CI 48460723197](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460723197) on initial PR head: validate/browser success; deploy skipped as expected. Push CI 48460688117 successful. Supplement failed separately, not green.

## P00 gates

| ID | Status | Evidence / remaining work |
| --- | --- | --- |
| P00-A01 | PASS | Exact source SHA, tree, versions, CI and available settings above |
| P00-A02 | PASS | Original CI validate/browser all required steps success on exact SHA; existing deprecations logged |
| P00-A03 | PASS | Inventory and 16 verified reference PNGs; 24 supplemental states including archive captured and artifact digest verified; see below |
| P00-A04 | BLOCKED | Raw/gzip sizes and runtime requests recorded; Lighthouse launch failure, retry pending |
| P00-A05 | BLOCKED | Production GET/redirect/TLS/header observations recorded below; DNS retry pending, Pages/environment/security settings inaccessible; RF network conditional |
| P00-A06 | PASS | Existing PR diff adds only docs and branch-only supplemental workflow; existing product/test/CI files unchanged. Recheck final diff after removal of temporary workflow. |

No direct main writes, product changes, dependency or test weakening. Rollback: close draft or revert baseline-only changes through PR if merged; no production code needs rollback. P00 remains open until mandatory evidence reviewed and accepted; P01 must start from accepted main, not this unaccepted branch. Merge permission is not established by ability to write.
