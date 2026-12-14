# Engineering guide

Start with the [English](../../README.md) or [Russian](../../README.ru.md) quick start. Use the contracts below for current changes. The [acceptance archive](acceptance.md) preserves earlier decisions, measurements and exceptions at their original URLs.

## Current contracts

| Question | Source |
| --- | --- |
| What runs at build time and in the browser? | [Architecture](../../ARCHITECTURE.md), [preference and redirect behavior](../../ARCHITECTURE.md#browser-boundaries) |
| How do I add a translation or preserve a public link? | [Note authoring](../../ARCHITECTURE.md#writing-notes), [approved routing and RSS agreement](p03-routing-amendment.md) |
| How do I reproduce a failure? | [Local and CI checks](../../ARCHITECTURE.md#validation-and-delivery), [browser coverage](../../ARCHITECTURE.md#browser-verification), [performance budgets](production.md#performance-budgets) |
| What must a PR preserve? | [Review checklist](../../.github/pull_request_template.md), [script and resource policy](production.md#script-and-resource-policy), [repository settings](repository-settings.md) |
| Which revision is live? | Compare [version.json](https://pheo.dev/version.json) with the main [workflow](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml) using the [release and rollback runbook](production.md). |

## Acceptance status

The verified CI and dependency baseline comes from [Q09](https://github.com/vladimir-kuzn/pheo.dev/pull/41) at [d3423d3](https://github.com/vladimir-kuzn/pheo.dev/commit/d3423d314ca78f4f35b6a9327b021584806c5f60). [Q10](acceptance.md#q10--documentation-and-developer-experience) covers documentation. [Q11 final acceptance](acceptance.md#q11--final-acceptance) remains open for the outstanding device checks and independent review.

- The owner accepted the [Q02 manual check](acceptance.md#q02--accessibility-and-mobile-interaction). The [physical Safari and VoiceOver results](acceptance.md#t16-real-device-results) refer to an earlier release. Record actual device and assistive technology coverage for the final revision separately.
- [Lab results and field data availability](acceptance.md#field-availability-and-live-observations) have different scopes. Check current field data before drawing conclusions about user experience.
- [Hosting limits](production.md#hosting-and-access-checks) and [environment permissions](repository-settings.md#actions-and-pages) remain under owner control. The main branch ruleset and the Pages administrator override are separate controls.

## Stage index

Each entry records its own baseline and test environment. Older commands and pending items are historical. Use the contracts above for a new checkout. GitHub artifacts can expire under the [retention policy](production.md#choose-a-workflow-run).

| Quality standard | Evidence |
| --- | --- |
| [Q00](acceptance.md#q00--final-quality-standard-baseline-2026-12-12) | Baseline, public contracts, desktop and mobile measurements |
| [Q01](acceptance.md#q01--markdown-correctness) | Heading IDs, fragments and local images |
| [Q02](acceptance.md#q02--accessibility-and-mobile-interaction) | Keyboard, text scaling, tables, touch and manual checks |
| [Q03](acceptance.md#q03--performance) | Resource budgets, Lighthouse and field evidence |
| [Q04](acceptance.md#q04--security) | Script hashes and runtime requests |
| [Q05](acceptance.md#q05--content-pipeline) | Article outlines, image labels and diagnostics |
| [Q06](acceptance.md#q06--architecture-simplification) | Typed plugins and inline script boundaries |
| [Q07](acceptance.md#q07--css-simplification) | Stylesheet delivery and print |
| [Q08](acceptance.md#q08--testing-infrastructure) | Test migration, coverage and retained tools |
| [Q09](acceptance.md#q09--cicd-and-dependencies) | CI timings, audits, toolchain, reproducibility and settings |
| [Q10](acceptance.md#q10--documentation-and-developer-experience) | Archive continuity, quick starts and authoring examples |
| [Q11](acceptance.md#q11--final-acceptance) | Discovery metadata, themes, devices, final review and rollback rehearsal |

For the original engineering standard, see the [P00 inventory](acceptance.md#engineering-acceptance--p00), [P00–P10 stage trace](acceptance.md#stage-trace), [P07 test migration](p07-test-parity.md) and [P10 owner decision and exceptions](acceptance.md#owner-checklist).
