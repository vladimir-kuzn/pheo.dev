# Production verification and rollback

GitHub Pages publishes the `dist/` archive from the current protected `main` workflow. The `validate` job builds once and verifies the HTML, XML, build identity and Content Security Policy. The `browser` and `deploy` jobs verify both the downloaded ZIP digest and `version.json`. Deployment also requires the independent `audit` job. The browser and Lighthouse checks exercise the build that reaches Pages.

The workflow serializes runs for `main`. It checks the current SHA before downloading and again immediately before calling Pages. Either check can skip a stale run, including a rerun of an older SHA. GitHub's concurrency queue can replace pending runs, and a newer push can arrive between the second check and the API call. The following `production` job verifies the actual published SHA and bytes. A green deployment API call alone is insufficient for acceptance.

Each deployment attempt uses its own Pages archive name, such as `github-pages-2`. Before the final SHA check, the deploy job asks GitHub to confirm that exactly one active archive with that name and the uploaded ID is visible. The wait stops after six polls five seconds apart. The `deploy` job has read-only access to the Actions artifact inventory for that check. A re-run of the current revision can reuse the validated static-site ZIP while packaging a uniquely named Pages archive.

## Check a release

1. Open the push or manual CI/CD run for `main` and verify the `validate`, `browser`, `audit`, `deploy` and `production` outcomes. A skipped deploy does not publish anything.
2. In `production`, verify `version.json`, the homepages, archives, article pages, previews, favicon, robots, RSS feeds, sitemap and the custom 404. The job compares GET status, MIME and SHA-256 of the live responses to the tested artifact. It checks HTTP to HTTPS and `www` to apex redirects. It makes up to six attempts, with ten seconds between them.
3. Independently confirm the expected SHA with `curl -fsS -H 'Cache-Control: no-cache' 'https://pheo.dev/version.json'`. To reproduce the complete smoke check, download `static-site` from the same run into `dist/` and run the command below. Use the full `main` commit SHA shown in the deployment run.

```sh
GITHUB_SHA='replace-with-full-main-sha' node tools/production-smoke.mjs
```

## Rollback

Open a revert PR targeting current `main`. Review the diff and wait for the required `validate`, `browser` and `audit` checks. Squash-merge through the normal protection rules. Confirm that the new run deploys, that `version.json` reports the revert SHA, and that the `production` smoke confirms the reverted behavior. Reverting creates a freshly verified artifact. An old workflow rerun is not a rollback path.

## Hosting and access checks

The HTML build emits a hash-based meta CSP before the first resource and a `no-referrer` meta policy. The inline style attribute directive permits only the generated hashes. The browser checks record unexpected CSP violations. HSTS, response-level permission policy and frame embedding controls require HTTP headers. Meta CSP cannot express frame-ancestor restrictions. See the [CSP directive reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy).

For the real-network protocol, turn off VPN and proxy. On both home broadband and mobile data, load the English or Russian home and article, confirm the HTTPS lock and follow navigation. Record the date, network type, routes and result. An exact IP or location is unnecessary. Record unavailable networks separately. DNS, GitHub administration and device evidence are tracked in the [acceptance ledger](acceptance.md).
