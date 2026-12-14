# Production verification and rollback

GitHub Pages publishes the `dist/` archive from the current protected `main` workflow. The `validate` job builds once and verifies the HTML, XML, build identity and Content Security Policy. The `browser` and `deploy` jobs verify both the downloaded ZIP digest and `version.json`. Deployment also requires the independent `audit` job. The browser and Lighthouse checks exercise the build that reaches Pages.

The workflow serializes runs for `main`. It checks the current SHA before downloading and again immediately before calling Pages. Either check can skip a stale run, including a rerun of an older SHA. GitHub's concurrency queue can replace pending runs, and a newer push can arrive between the second check and the API call. The following `production` job verifies the actual published SHA and bytes. A green deployment API call alone is insufficient for acceptance.

Each deployment attempt uses its own Pages archive name, such as `github-pages-2`. Before the final SHA check, the deploy job asks GitHub to confirm that exactly one active archive with that name and the uploaded ID is visible. The wait stops after six polls five seconds apart. The `deploy` job has read-only access to the Actions artifact inventory for that check. A re-run of the current revision can reuse the validated static-site ZIP while packaging a uniquely named Pages archive.

## Choose a workflow run

Open [CI/CD](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml)
and select **Run workflow** for a branch without a PR. Pull requests and
manual branch runs validate without publishing. A push to `main` after
merge or a manual run on `main` can publish. Check [repository settings](repository-settings.md)
before changing the Pages source or environment. The workflow keeps
`static-site` and `browser-screenshots` for seven days and
`dependency-audit` for 30 days. Record the run, commit and digest before
the archives expire.

## Check a release

1. Open the push or manual CI/CD run for `main` and verify the `validate`, `browser`, `audit`, `deploy` and `production` outcomes. A skipped deploy does not publish anything.
2. In `production`, verify `version.json`, every HTML page from the artifact, previews, favicon, robots, RSS feeds, sitemap and the custom 404. The job compares GET status, MIME and SHA-256 of the live responses to the tested artifact. It checks HTTP to HTTPS and `www` to apex redirects. It makes up to six attempts, with ten seconds between them.
3. Independently confirm the expected SHA with `curl -fsS -H 'Cache-Control: no-cache' 'https://pheo.dev/version.json'`. To reproduce the complete smoke check, download `static-site` from the same main run, compare the ZIP SHA-256 with the upload digest and extract it into an empty `dist/` at the repository root. Check that `dist/version.json` exists and run the command below from the root. Use the full `main` commit SHA shown in the deployment run.

```sh
GITHUB_SHA='replace-with-full-main-sha' node tools/production-smoke.mjs
```

## Rollback

Open a revert PR targeting current `main`. Review the diff and wait for the required `validate`, `browser` and `audit` checks. Squash-merge through the normal protection rules. Confirm that the new run deploys, that `version.json` reports the revert SHA, and that the `production` smoke confirms the reverted behavior. Reverting creates a freshly verified artifact. An old workflow rerun is not a rollback path.

## Script and resource policy

[Browser entries](../../src/build/browser-entries.ts) assemble the theme, language, article scrolling and redirect code from reviewed modules. During a static build they record the expected bytes per route before HTML serialization. Astro loads the renderer and integration in separate module bundles in the same Node process. The [registry](../../src/build/script-registry.ts) exists for one build and stays out of the artifact. A missing registration or unmatched route fails the build. Keep the 404 script-free.

The [policy generator](../../src/build/static-policy.ts) checks the emitted script against that independent record before granting a SHA-256 hash. JSON-LD is an [HTML data block](https://html.spec.whatwg.org/multipage/scripting.html#data-block). Its JSON must parse and pass the artifact metadata checks. It gets no execution permission. Keep script configuration and structured data in the raw text context via `scriptJson()`. Review both theme variants and code samples when updating Shiki. Only the supported generated style declarations receive attribute hashes.

Treat repository Markdown, raw HTML, templates, CSS, dependencies and build code as reviewed inputs. The build rejects unexpected resource markup, handlers, remote image sources and unsupported links. Ordinary HTTP, HTTPS and mail links can leave the site when activated. Check external destinations during review. The browser suite observes page requests, redirects and CSP violations during internal navigation, reading and preference changes. It never follows outbound links as a user. These checks cover accidental changes. They cannot sanitize arbitrary submissions or defend against a compromised build that can replace both output and policy.

## Hosting and access checks

The HTML build emits a hash-based meta CSP before the first resource and a `no-referrer` meta policy. [Meta delivery](https://www.w3.org/TR/CSP3/#meta-element) cannot enforce `frame-ancestors`. HSTS, Permissions-Policy and frame embedding controls require HTTP response headers. Check actual GET responses on a home, an article and an unknown route after hosting changes. GitHub Pages controls those headers. Changing delivery infrastructure requires owner approval.

For the real-network protocol, turn off VPN and proxy. On both home broadband and mobile data, load the English or Russian home and article, confirm the HTTPS lock and follow navigation. Record the date, network type, routes and result. An exact IP or location is unnecessary. Record unavailable networks separately. DNS, GitHub administration and device evidence are tracked in the [engineering index](README.md).

## Performance budgets

Run `npm run test:performance` against the verified `dist/` with the pinned Playwright Chromium installed and port 4173 free. CI uses the downloaded build. Lighthouse 13.7.0 starts a fresh Chromium per navigation. The [collector](../../tests/integration/performance.mjs) verifies simulated throttling, form factor, final URL and successful same-origin requests. It writes individual reports and `test-artifacts/lighthouse/summary.json` in the browser artifact.

| Profile | Routes | CSS pixels, DPR | RTT, throughput, CPU slowdown | LCP | TBT |
| --- | --- | --- | --- | ---: | ---: |
| Desktop | EN and RU home, archive and Laravel queues article | 1350 × 940, 1 | 40 ms, 10240 Kbps, 1× | ≤ 1500 ms | ≤ 50 ms |
| Mobile | RU home and Laravel queues article | 412 × 823, 1.75 | 150 ms, 1638.4 Kbps, 4× | ≤ 2500 ms | ≤ 100 ms |

The [Q00 baseline](acceptance.md#mobile-lab-baseline) picked the larger localized home and article. They exercise the shared layout, project grid, code highlighting and article script. Keeping all six desktop routes and adding those two on mobile costs 24 runs instead of 36. Revisit this selection if the heaviest routes or the archive layout change.

For each row and route, take the median of three samples for Performance (≥ 95), LCP, CLS (≤ 0.01) and TBT. Check Accessibility and SEO (both 100), Best Practices (≥ 95) and byte limits on **every** sample. A passing Performance score cannot compensate for a failed metric. The [budget tests](../../tests/performance.test.mjs) exercise exact boundaries and regressions.

### Delivery sizes

All gzip figures are local level-9 estimates in bytes (1 KiB = 1024 bytes). The summary counts each requested URL once plus the favicon if omitted by Chromium. Inline CSS and executable JS are part of the HTML. Their separate measurements do not increase the initial sum. The social preview is metadata only.

- Home retains its 15 KiB HTML and 30 KiB initial gzip limits. The [artifact check](../../tests/integration/artifact.mjs) covers every published route, including articles outside the lab matrix. Inline stylesheets have 4 KiB and executable JS has 3 KiB per page, compared with about 2.7 KiB and up to 1.6 KiB on the Q02 release.
- Archive and article HTML is reported in full. Limit the surrounding document to 12 KiB gzip, retaining the tags and excluding only the inner `.note-list` or `.prose` markup using HTML source offsets. The largest measured shell was 6874 bytes. This leaves room for metadata and navigation while listings and prose can grow.
- On measured archives and articles, initial resources other than HTML have 128 KiB gzip in total. At the mobile profile's throughput that represents about 640 ms of payload before latency. The current favicon costs 178 bytes. Track all standalone asset bytes once across the build, including lazy images. A single image above 256 KiB raw needs optimization or a reviewed budget change even if deferred. The stricter existing preview check (under 100000 bytes) still applies.

Check actual production separately after verifying the published SHA. Use [CrUX](https://developer.chrome.com/docs/crux/api) for field LCP, CLS and INP if available. Record the scope and collection window. Synthetic TBT measures main-thread blocking in the lab and cannot establish field INP. See the [engineering index](README.md) for measurements and data availability.
