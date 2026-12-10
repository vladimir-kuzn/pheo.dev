# Engineering acceptance — P00

Status: **ACCEPTED / merged (external production HTTP and owner-network checks documented)**. P01 in progress; P02–P10 not started. Specification: Engineering Standard v1.0, 2026-12-10, §§3, 5 P00, 6.1.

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

One inline script and one inline stylesheet per document; local favicon only as separate automatic resource in markup. Home logical initial resource sum from markup = 6880 bytes gzip (HTML+favicon); not a measured network transfer. Runtime request inventory and Lighthouse measurements verified in supplemental runs below. No standalone JS/CSS assets in ZIP. Raw totals are extracted files, not ZIP size.

## Route, anchor and link inventory

All HTML defaults to lang=en; no /ru or custom 404. Existing routes /, /notes/, /notes/laravel-queues/, /rss.xml, /sitemap.xml, /robots.txt, /assets/favicon.svg.

- Home IDs: language-preference, theme-preference, main, about, work, engineering, notes. Local href/src: #about, #engineering, #main, #notes, #work, ./, ./assets/favicon.svg, ./notes/, ./notes/laravel-queues/, ./rss.xml.
- Archive IDs: language-preference, theme-preference, main. Local href/src: #main, ../, ../#about, ../#work, ../assets/favicon.svg, ../notes/, ../rss.xml, ./laravel-queues/.
- Article IDs: language-preference, theme-preference, main; en-core-components, en-1-jobs, en-2-queues, en-3-workers, en-4-supervisor; ru-основные-компоненты, ru-1-задачи-jobs, ru-2-очереди-queues, ru-3-воркеры-workers, ru-4-супервизор-supervisor. Local href/src: all ten heading fragments, #main, ../, ../../, ../../#about, ../../#work, ../../assets/favicon.svg, ../../notes/, ../../rss.xml.
- RSS 2.0 one Russian original, GUID/permalink <https://pheo.dev/notes/laravel-queues/>, pubDate Mon, 29 Jul 2024 00:00:00 GMT; self-link /rss.xml; no channel.language. Sitemap three HTML routes, no alternate entries. Preserve EN URLs, legacy fragments and RSS migration per P03/P06.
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
- No automated visual diffs; P07. Lighthouse first attempt failed during Chrome launch (debugging port); retry succeeded with isolated runner flags. No field metrics inferred.
- Local environment could not resolve github.com/pheo.dev; browser attempt with downloaded artifact returned net::ERR_BLOCKED_BY_ADMINISTRATOR on loopback. Web retrieval of public homepage/article/XML/missing URL also unavailable; not proof of production outage. Supplemental CI now establishes public endpoint evidence; owner RF network remains unverified. No DNS/Pages configuration changes.

## Supplemental evidence (unchanged original artifact)

- [Run 48460688079](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460688079): matrix step PASS, Lighthouse launch FAIL, public endpoint collection and upload PASS. [Artifact 16360509044](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460688079/artifacts/16360509044), 4,322,381 bytes, SHA-256 `4fc9a63ab7ff0d1c6c8d24703726ecb6149de3f428a71915a62193a312c21db3` independently matched downloaded ZIP; expires 2027-03-10. Contains 24 PNGs (home/archive/article × desktop/mobile × EN/RU × light/dark), matrix.json, profile.json and production.txt. Chromium 145.0.7632.6, Playwright 1.58.0, Linux 7.0.0-1018-aws/glibc 2.39, DPR 1, fresh context and both localStorage overrides null in all states. CSS font stack recorded, resolved system font not measured. Each state passed viewport/locale/background/no-page-errors checks and recorded only its own document URL (favicon not observed by headless request listener); no external requests observed during capture. Not a full interactive network audit.
- Independent production evidence at 2026-12-10 02:59:50 UTC: HTTP apex 301 → HTTPS apex 200; HTTPS home, archive, article, RSS, sitemap and robots all 200 with TLS verification 0; unknown path 404 with TLS verification 0. RSS/sitemap application/xml. No listed security headers observed on successful GETs; 404 has host-generated CSP. `https://www.pheo.dev/` failed certificate hostname verification (curl 60); do not bypass TLS; record for P09 and owner review. DNS output missing because dig flags suppressed it; corrected in retry below. No DNS changes. Origin body/hash, RF access and administrative settings remain unverified.
- [PR CI 48460723197](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48460723197) on initial PR head: validate/browser success; deploy skipped as expected. Push CI 48460688117 successful. Supplement failed separately, not green.

## Final supplemental measurements

- [Run 48461630927](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48461630927) on `7fed79c01eb8a53f252831262d548f4be3580228`: all diagnostic steps successful. [Artifact 16361835835](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48461630927/artifacts/16361835835), 802,554 bytes; downloaded ZIP SHA-256 `1b30b82ce7fd188eaf3e1129ba1e9c147a9f4bac7330598d81113d927d76479a` matches GitHub metadata. Expires 2027-03-10. Contains six Lighthouse JSON reports, isolated tool lockfile, production.txt. All six reports have no runWarnings.
- Lighthouse 13.7.0, Chrome/HeadlessChrome 145, desktop preset, simulated throttling, localhost serving original static-site artifact, Chrome flag --lang=en-US; not live production measurements, not a full locale/theme/mobile Lighthouse matrix. Theme not explicitly forced. Values below are medians of three runs; milliseconds rounded to two decimals. All individual category scores were 100 (including agentic-browsing, not a project acceptance target).

| Route | Performance | Accessibility | Best practices | SEO | LCP ms | CLS | TBT ms | FCP ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| / | 100 | 100 | 100 | 100 | 209.67 | 0 | 0 | 209.67 |
| /notes/laravel-queues/ | 100 | 100 | 100 | 100 | 254.24 | 0 | 0 | 254.24 |

LCP samples, in run order: home 210.43555 / 209.67225 / 209.41205 ms; article 254.2391 / 253.6005 / 254.53735 ms. No field INP data measured; TBT is not INP. Lighthouse accessibility/SEO scores do not establish complete WCAG compliance or multilingual indexing.

- Production repeat at 2026-12-10 03:07:43 UTC confirms apex HTTP 301→HTTPS 200, valid TLS for apex and all tested resources, unknown path 404; www TLS hostname mismatch persists (curl 60). CNAME for www resolves to vladimir-kuzn.github.io. Apex A records 185.199.108.153, .109.153, .110.153, .111.153 (same 185.199 prefix); AAAA 2606:50c0:8000::153 through 8003::153; NS valentin.ns.cloudflare.com and ines.ns.cloudflare.com. CAA NOERROR with empty answer; DS query SERVFAIL from runner resolver, not proof of absent DS or broken DNSSEC. Investigate www certificate, DS and headers in P09. No DNS/config changes. RF network, actual Pages/environment/security settings and origin body hash remain unverified; owner evidence required at applicable later gates. P00-A05 is baseline observation of accessible settings/endpoints, not proof of security compliance.
- [CI 48461630950](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48461630950) on same diagnostic SHA: validate/browser PASS, deploy skipped as expected. Final documentation-only revision must pass existing gates before merge.

### Reproduction and retention

The branch-only workflow is removed from final PR to avoid leaving a temporary workflow on main. Exact capture recipe remains in immutable commits [initial capture](https://github.com/vladimir-kuzn/pheo.dev/blob/40f07426a8221c685af8ac6b2ab3fe04cc39cb05/.github/workflows/p00-baseline.yml) and [Lighthouse retry](https://github.com/vladimir-kuzn/pheo.dev/blob/7fed79c01eb8a53f252831262d548f4be3580228/.github/workflows/p00-baseline.yml). Retained helper `docs/engineering/p00_capture.py` can capture the original artifact with pinned Playwright in the recorded environment. Before artifact expiry preserve externally if necessary; alternatively build the original baseline SHA with its lockfile and recorded runtime versions, compare build hashes/sizes, then reproduce the capture on a matching runner. Do not silently replace old screenshots with a new product build; label regenerated evidence and environment differences. Historical CI links are not a guarantee of permanent artifact availability.

## P00 gates

| ID | Status | Evidence / remaining work |
| --- | --- | --- |
| P00-A01 | PASS | Exact source SHA, tree, versions, CI and available settings above |
| P00-A02 | PASS | Original CI validate/browser all required steps success on exact SHA; existing deprecations logged |
| P00-A03 | PASS | Inventory and 16 verified reference PNGs; 24 supplemental states including archive captured and artifact digest verified; see below |
| P00-A04 | PASS | Actual raw/gzip sizes, 24-state runtime inventory and six Lighthouse JSON reports verified; lab profile and limits recorded |
| P00-A05 | PASS | Available repo settings and production GET/TLS/redirect/headers/DNS observed; www and DS findings recorded; inaccessible admin/RF evidence explicitly deferred to applicable gates |
| P00-A06 | PASS | Baseline documentation and capture helper only; temporary diagnostic workflow removed in final tree; confirm final PR diff and CI before merge. |

No direct main writes, product changes, dependency or test weakening. Rollback: close draft or revert baseline-only changes through PR if merged; no production code needs rollback. P00 complete for accessible baseline criteria: final push and PR CI passed; owner authorized merge of all accepted stages; [PR #1](https://github.com/vladimir-kuzn/pheo.dev/pull/1) squash-merged as [3999d0da702964dddec0de7eda9dbb58ada07e0f](https://github.com/vladimir-kuzn/pheo.dev/commit/3999d0da702964dddec0de7eda9dbb58ada07e0f), GitHub verification=true. [Main run 48462508297](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48462508297): validate/browser/deploy PASS. Independent post-merge HTTP retrieval inaccessible; prior endpoint observations and RF/admin constraints remain recorded for P09. P01 starts from the accepted main SHA. Merge permission is not established by ability to write.

## P01 — Repository & Supply Chain

Status: ACCEPTED / MERGED; branch `chore/p01-repository-supply-chain`, base `3999d0da702964dddec0de7eda9dbb58ada07e0f`. Owner authorized automatic merges only after mandatory gates and review. No personal content, product sources or DNS modifications. Owner explicitly confirmed the MIT copyright holder/year, CONTENT-LICENSE.md terms and SECURITY.md vulnerability reporting channel on 2026-12-10; the three documents remain unchanged. Exact actions release tags and source SHAs verified in official actions repositories; all JavaScript actions use Node 24 and the Pages composite action pins its nested artifact action. Upgrade removes reliance on legacy Node 20 actions; PR-compatible actions exercised successfully in CI; deployment-only steps require main verification after permitted merge. Node/npm/Python pinned to recorded successful baseline; Python transitive dependency versions pinned to baseline CI logs; package-lock and npm install-script policy unchanged. npm audit high/critical gate and strict pip-audit gate run separately from build/browser, deployment requires all three. Audit tool installed in isolated venv, its own dependency resolution not part of product/test lockfile. No broad ignore rules. Dependabot covers npm, Actions and pip.

| ID | Status | Evidence / remaining work |
| --- | --- | --- |
| P01-A01 | PASS | MIT holder/year and separate content scope explicitly confirmed by owner; third-party rights reserved and dependency license inventory reviewed. |
| P01-A02 | PASS | Security policy and PR template added; fallback channel confirmed by owner; private GitHub reporting verified enabled from owner screenshot. |
| P01-A03 | PASS | 16 uses entries all pinned to verified full SHAs; read-only defaults, deploy-only Pages/OIDC writes, digest failure on both downloads; existing checks preserved; PR CI passed. Deploy-only actions still need post-merge execution. |
| P01-A04 | PASS | Clean npm ci, pinned Python wheel install and pip check, Astro check/build, static and browser tests passed on reviewed SHA; npm lock blob unchanged. |
| P01-A05 | PASS | Dependabot npm/Actions/pip configured. Verified npm/pip audit reports: no high/critical npm findings; four moderate package entries triaged below, no known Python test dependency vulnerabilities. |
| P01-A06 | PASS | Active default-branch ruleset, squash-only merge and all three required checks verified via API; Actions, security, Pages and environment verified via owner screenshots. Post-merge signed squash and deployment verification remain required. |
| P01-A07 | PASS | P00 squash verified by GitHub; do not require signed commits until protected squash path verified; no personal key requested. |

Initial [push run 48463248790](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463248790) failed before job creation. Identified YAML plain-scalar ambiguity in `--only-binary=:all: -r`; changed to block scalar without changing command/security policy. Corrected workflow SHA passed push and PR CI.

### P01 technical verification

- Reviewed revision `4962211e0d2370a8e0c5d70b5503586d25f8d6ce`: [push 48463369700](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463369700) and [PR 48463374525](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463374525) both passed audit, validate and browser; deploy intentionally skipped. No mandatory test removed. Astro check reported zero errors, pip check no broken requirements, original browser matrix passed. Legacy Node 20 Actions warning absent in reviewed logs; upstream Buffer/url.parse deprecation warnings remain, as does pip-audit's recommendation to hash requirements. No warning suppression.
- [Audit artifact 16362113731](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463374525/artifacts/16362113731) downloaded and SHA-256 verified: `d974008022d67d808a9ebbf8bd9f057088416ab72e373e1ed63df317acf2d4f3`. npm: 0 low, 4 moderate, 0 high, 0 critical. Python: 4 pinned test dependencies, no known vulnerabilities in this report; no skipped packages. Audits are time-specific, not a guarantee of absence of vulnerabilities.
- npm moderate findings are four related package entries, not four independent CVEs: Astro 7.4.14 → SVGO 4.1.0 → css-select 6.0.0 / css-what 7.0.0. Three reported advisories affect css-what: [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff). Patched css-what 8.1.0 is outside current ^7 ranges. npm suggests incompatible Astro downgrade to 5.15.9. Do not use npm audit fix --force or unsupported overrides. All affected packages marked dev in lock; site builds static output from repository-controlled input, no production server handling arbitrary selectors/uploads. Untrusted contributions remain a build-time risk; PR jobs have no deploy credentials and read-only default token. Track compatible upstream updates via Dependabot and rerun audit at P02/P09; escalate if severity or exposure changes. No high/critical exceptions introduced.
- Lockfile blob `c39041bd2cc3eb302008b3e41a86bf36ab32db2d` unchanged, 361 resolved packages with integrity and license metadata; direct dependencies MIT/ISC/Apache-2.0. Transitive metadata also includes LGPL/MPL and other licenses. Review actual redistribution obligations before adding vendored or shipped third-party code/assets; lock metadata is not a full license clearance. No vendored packages or third-party media identified in repository tree.
- Code review: only 12 permitted files changed, no src/public/content/package manifest or npm lock changes; all previous static/browser gates preserved, 16 uses pinned to 40-character official SHAs, checkout credentials not persisted, production requires all three jobs. No pull_request_target. Artifact digest failures explicit for both browser/deploy downloads. No source/content/design/DNS changes.
- Documentation-only revision `f9ed94972747980a2a4fe81be88de8d19abbe25c`: [push 48463851140](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463851140) and [PR 48463857785](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48463857785) validate/audit/browser PASS, deploy intentionally skipped. Owner confirmed legal terms and reporting channel without modifying those documents. Documentation-only revision `5fa9a1de3e2aa265d4e3cd3c31fae2ca9f4e94db`: [push 48464590071](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48464590071) and [PR 48464595737](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48464595737) all three gates PASS. On 2026-12-10 owner completed administrative settings and provided four screenshots. Evidence below supersedes historical unprotected-main observations. Final head must pass CI with the new policy before merge.

### P01 administrative acceptance — 2026-12-10

- API: [Protect main ruleset #29163059](https://github.com/vladimir-kuzn/pheo.dev/rules/29163059) active, default branch only, empty bypass actors, deletion and non-fast-forward blocked, linear history, PR required, zero required approvals, conversation resolution, squash only. Strict up-to-date required checks validate/browser/audit, all tied to GitHub Actions integration 15368. Main protected. General: squash enabled, merge/rebase/auto-merge disabled, delete head branch enabled. Signed-commit rule deliberately deferred until protected squash path verified; reassess before final acceptance.
- Owner screenshot 06:45:13 +03:00: Actions restricted to owner and selected external Actions; official GitHub Actions allowed, Marketplace verified creators not generally allowed, full-length SHA required, retention 90 days, all external contributors require approval, read-only workflow defaults, PR creation/approval by workflows disabled. SHA requirement enabled before P01 merge; current PR workflow uses full pins. Avoid rerunning old tag-based main workflow; final CI must verify policy compatibility.
- Owner screenshot 06:45:27 +03:00: private vulnerability reporting, dependency graph, Dependabot alerts, malware alerts, security updates, secret protection and push protection enabled. Version-update config lands with this PR. Automatic dependency submission, grouped security updates and AI scans disabled; CodeQL not configured. One auto-triage rule present, details not inspected; actual repository alert list not accessible via plugin. CI audits remain required.
- Owner screenshot 06:45:46 +03:00: github-pages environment selected branches/tags, main only, zero tags, no required reviewers or timer, zero environment secrets/variables. Administrator protection-rule bypass checkbox enabled; recommend disabling as optional defense-in-depth, not a gate with no reviewer/timer rules configured. Branch ruleset bypass list remains empty.
- Owner screenshot 06:45:59 +03:00: GitHub Pages source GitHub Actions, custom domain pheo.dev, DNS check successful, Enforce HTTPS enabled, existing site live. Does not establish www certificate or DNSSEC correctness; P09 retains those findings.
- Administrative endpoints not independently readable through connector; above UI evidence is explicitly owner-supplied, not API evidence. Screenshots are not copied into public repository. Re-check exact rule configuration and CI before merge, then verify signed squash and deployment on main. Keep these three required checks stable when extending toolchain in P02/P07/P08 or coordinate rule updates.

P01 final push 48467056750 and PR 48467063142 passed all required checks under active policy. [PR #2](https://github.com/vladimir-kuzn/pheo.dev/pull/2) squash-merged into protected main as [4363b793f5d347933c539c71bd370770cceecdf5](https://github.com/vladimir-kuzn/pheo.dev/commit/4363b793f5d347933c539c71bd370770cceecdf5), signature verified=true, one parent, no bypass. [Main CI 48467301626](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48467301626): validate/audit/browser/deploy PASS. Independent live HTTP recheck and RF-network verification remain in P09. Signed-commit protection can be considered now; owner controls actual setting. P02 starts from accepted main.

## P02 — Code Quality

Status: ACCEPTED / MERGED; branch `chore/p02-code-quality`, base `4363b793f5d347933c539c71bd370770cceecdf5`. P01 accepted. Exact developer tool versions selected against official release manifests and pinned Node 24.22.3 compatibility; npm peer resolution and audit passed. Read-only temporary workflow resolves the actual npm lockfile and validates npm ci with the existing lifecycle policy; no generated source/lock changes on main. EditorConfig, Git attributes, Prettier, ESLint, Stylelint, Markdownlint and checksum-verified actionlint configuration drafted. Markdown text is excluded from automated formatting; Markdown lint remains required. Existing CI jobs/check names retained. Temporary bootstrap, formatting and acceptance workflows removed from the final tree; immutable workflow revisions are linked in the evidence below. Formatting and semantic fixes committed separately; strictest Astro, unified scripts, gate negative fixtures and visual/content regression evidence verified.

| ID | Status | Evidence / remaining work |
| --- | --- | --- |
| P02-A01 | PASS | EditorConfig/Git attributes and all configured format/lint tools exercised successfully; relevant negative fixtures reject defects. |
| P02-A02 | PASS | Astro strictest: 24 checked files, 0 errors/warnings; targeted guards and no new suppression. |
| P02-A03 | PASS | Clean npm ci and unified verify passed; README EN/RU document workflow; tracked tree clean after verification. |
| P02-A04 | PASS | Required validate runs unified verify; all six negative fixtures rejected with expected diagnostics and removed. |
| P02-A05 | PASS | Existing static/browser checks passed unchanged; all 24 P00 screenshots byte-identical, original article blobs and dictionaries unchanged. |
| P02-A06 | PASS | Verified generated lockfile and strict install; all 361 original paths/versions preserved; no high/critical findings. |

P02 bootstrap [run 48468100666](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48468100666) passed lock resolution, strict npm ci and high-severity audit. Generated lock SHA-256 `7247886e7cc3532b54992bc0bd2f366f7d569c77566f078eb253766454a3ce5a`, Git blob `750e13a9b072769638807fa5698b61e28270a881`. All 361 previous package paths and versions preserved; now 537 packages. Audit: 4 low, 4 moderate, no high/critical. [Formatting run 48468414036](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48468414036) produced 28 SHA-256-verified Prettier changes in commit `9c242f34953a7916bc9a401712b0c8ee05e45285`; articles and lock unchanged. Initial diagnostics failed because export copies were under the worktree (duplicate TS roots/imports), plus legitimate CSS/Markdown/ESLint findings. Move export outside worktree; fix findings, use strictest TS, preserve actual assertions. Actionlint passed first diagnostic. No gate marked PASS until clean final runs.

- [Strict diagnostics 48468912779](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48468912779) on `7306be8533729b1cd9be86bf57005f6203182157`: Stylelint fix, Prettier, format:check, ESLint, Stylelint, Markdownlint, actionlint and Astro strictest all PASS (24 files, 0 errors, 0 warnings). Four exported files independently SHA-256 checked and committed as `17f787bded3012f61f0fc72ce1cf4944ecc0063b`. [Push 48468912764](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48468912764) and [PR 48468919949](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48468919949) on pre-final-format revision validate/audit/browser PASS. Unified verify now wired to the existing validate job; preserve browser/audit/deploy gates. Deliberately use prefix media feature syntax in Stylelint, preserve Markdown body bytes and generated lockfile, and pin actionlint release archive digest. Final clean-copy gate, negative fixtures and exact visual comparison still pending.

- [Acceptance run 48469443120](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469443120): clean verify PASS, negative format/ESLint/typecheck PASS. CSS fixture correctly rejected by `declaration-property-value-no-unknown`, not the initially expected diagnostic; runner stopped at grep. Correct expected diagnostic only, no change to fixture or quality rules. [Required push 48469442933](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469442933) all gates PASS; tracked tree unchanged. API comparison confirms both article Git blobs match P00. Remaining negative checks and visual comparison require completed retry.

### P02 final acceptance evidence

- [Acceptance run 48469809818](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469809818) on `13316fd25c286fa8ae7ace12b3dbfe0acd1d8781`: clean verify PASS; six deliberate negative fixtures (format, ESLint explicit any, TS2322, invalid CSS declaration value, Markdown MD041, invalid workflow key) rejected with exact expected diagnostics; clean tracked tree after cleanup. Both original article blob hashes verified in runner. P00 reference artifact digest `4fc9a63ab7ff0d1c6c8d24703726ecb6149de3f428a71915a62193a312c21db3` matched at download; 24/24 current screenshots byte-identical to reference PNGs, 0 changed pixels in every state. No baseline replacement. Current matrix also checks locale, background, overflow, no page errors and same-origin observed requests. [Evidence artifact 16364164855](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469809818/artifacts/16364164855), 4,316,132 bytes, SHA-256 reported by CI and artifact metadata `74061fca28c7e6648dadc56c35705d33e300c396ba1cc650847761ff1af26164`, expires 2027-03-10. Reproduction recipe: [immutable acceptance workflow](https://github.com/vladimir-kuzn/pheo.dev/blob/13316fd25c286fa8ae7ace12b3dbfe0acd1d8781/.github/workflows/p02-evidence.yml); no temporary workflow in final tree.
- [Push CI 48469809808](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469809808) and [PR CI 48469817589](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48469817589): validate/audit/browser PASS, deploy intentionally skipped. API tree comparison confirms identical blobs for both published articles, all i18n dictionaries, favicon/robots, existing Python test code and requirements, and .npmrc. All existing test behavior remains; unified verify retains Python syntax and static tests, browser job retained. Product changes confined to formatting, guarded accesses/fallbacks and CSS ordering/syntax; full tested matrix establishes visual equivalence. No content or design changes authorized or made. New development-only dependencies add 176 resolved package paths; four low and four moderate audit entries, no high/critical. Retain P01 advisory tracking and reevaluate in P09. Other OS actionlint archives pinned but not executed; optional shellcheck/pyflakes not part of toolchain. Final documentation-only revision and temporary workflow removal require fresh mandatory CI before merge.

P02 final push 48470547869 and PR 48470554230 PASS. [PR #6](https://github.com/vladimir-kuzn/pheo.dev/pull/6) squash-merged as [893ef32eec583890ecb516d7b1148595bf213b42](https://github.com/vladimir-kuzn/pheo.dev/commit/893ef32eec583890ecb516d7b1148595bf213b42), signature verified=true. [Main CI 48470814127](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48470814127) validate/audit/browser/deploy PASS. P02 accepted; independent live HTTP check remains in P09.

## P03 — Internationalization

Status: IN PROGRESS; branch `refactor/p03-internationalization`, base `893ef32eec583890ecb516d7b1148595bf213b42`. Initial asymmetric routing was superseded by explicit owner approval of symmetric /en/ and /ru/ URLs. See [approved amendment](p03-routing-amendment.md). Explicit static Astro route wrappers share page components. Only actual published locale routes are generated. Legacy prefixed Markdown IDs retained as stable public anchors, with a strictly allowlisted migration for historical Russian heading fragments on the old English article URL. Root only negotiates valid saved pheo.language, then supported browser locale, then EN; explicit locale routes never redirect based on preference. Manual language link activation persists preference. Theme control remains client-side, language links available without JS. Legacy RSS retains original-language items and original unprefixed GUIDs; localized feeds added for EN/RU. Legacy routes use static HTML redirects; sitemap lists canonical pages only. Sitemap lists actual routes. Product content files untouched. Tests must adapt the explicitly superseded language behavior, preserve theme/navigation/static assertions, cover missing/draft and footnote fixtures, and compare visual matrix. All eight gates NOT RUN until evidence collected. No merge until accepted.

- [First diagnostics 48471939405](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48471939405) on `9755ec64feb10221446910780974356d04a28458`: Prettier generated eight component changes, all exported SHA-256 verified; ESLint, Markdownlint, actionlint and Astro strictest passed (30 files, 0 errors/warnings). Stylelint rejected selector order, corrected by moving existing hover rule without relaxing lint policy. Required CI failed before build due to format/lint; no functional acceptance yet.

- Owner-approved symmetric routing amendment recorded; previous asymmetric implementation not merged. P03 acceptance must be repeated on the new contract. No article content modifications.

- [Symmetric diagnostics 48473282864](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48473282864): format, all lint tools, Astro strictest PASS (37 files, zero errors/warnings) after formatting in runner; four formatted source exports verified by SHA-256 and committed. Mandatory run 48473282887 stopped at format:check before build. Next mandatory CI on formatted revision required; no acceptance gate claimed yet.

- [Symmetric mandatory push 48473474143](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48473474143) and [PR 48473479437](https://github.com/vladimir-kuzn/pheo.dev/actions/runs/48473479437): validate/audit PASS, browser running at observation time. Branch-only acceptance workflow compares the original P00 24-state reference with explicit locale paths and builds isolated fixtures after production screenshots. Fixture artifacts never feed deployment. Remove temporary workflow before merge.
