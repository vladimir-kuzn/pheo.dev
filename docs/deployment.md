# Deployment and rollback

**English** · [Русский](deployment.ru.md)

[CI/CD runs](https://github.com/vladimir-kuzn/pheo.dev/actions/workflows/ci.yml) follow the [workflow](../.github/workflows/ci.yml). Pull requests and manual runs on topic branches validate without publishing. A push to `main` or a manual **Run workflow** on `main` can publish to [pheo.dev](https://pheo.dev). Confirm the [repository and Pages controls](security.md#repository-controls) before changing delivery settings.

## From commit to Pages

1. `validate` installs locked dependencies, runs [static verification](testing.md#choose-a-check) and checks for unexpected files or edits. It uploads the tested `dist/` as `static-site`. [version.json](../src/pages/version.json.ts) contains the workflow's full `GITHUB_SHA`. Without that variable a local build reports `local`.
2. `browser` downloads the artifact, fails on a ZIP digest mismatch and checks the exact revision object. It runs functional, accessibility, design, fixture, visual and [performance checks](testing.md#performance-budgets). Fixture builds are disposable.
3. `audit` runs independently and checks npm and Python dependencies. All three jobs must pass before deployment.
4. `deploy` checks that the workflow SHA is still current on `main`, downloads the same artifact, verifies its digest and revision, then packages it for Pages without rebuilding. Each attempt uses a unique archive name. The job checks that exactly one unexpired archive with the uploaded ID is visible, then checks `main` again before publishing.
5. `production` runs only after publication. It downloads the verified artifact and compares it with the live site.

Main runs are serialized. A newer push can replace a pending run or arrive after the last revision check. A skipped deployment leaves the current site in place. Check the public revision even when the Pages API reports success.

## README assets

After the production smoke test succeeds, the `readme` job publishes four localized light and dark homepage screenshots and a Lighthouse performance badge to the generated-only `readme-assets` branch. The browser job captures the tested artifact and derives the badge from the lowest median performance score across the existing Lighthouse matrix. The generated revision file identifies the build. No changes are pushed to `main`, and no external service or write token is needed during capture. Shields.io and GitHub image caching may delay visible updates. If publishing fails, rerun the failed job before the artifact expires and while that revision is still live; the previous previews remain available.

## Verify a release

Open the relevant push or manual run on `main` and confirm all six jobs succeeded. Use its full commit SHA, which can differ from the PR head after a squash merge. Check [the live revision](https://pheo.dev/version.json) independently.

```sh
curl -fsS -H 'Cache-Control: no-cache' https://pheo.dev/version.json
```

To repeat the smoke test, download `static-site` from that run, compare the ZIP SHA-256 with the upload digest and extract it into an empty `dist/` in the matching checkout. Confirm `dist/version.json` is at the top of the extracted tree. From the repository root, substitute the full deployed SHA below.

```sh
GITHUB_SHA='<full-main-commit-sha>' node tools/production-smoke.mjs
```

[The smoke test](../tools/production-smoke.mjs) checks status, MIME type and SHA-256 for the version, generated HTML, standalone CSS or JavaScript, RSS, sitemap, robots file, favicon, preview and a missing URL served with the custom 404. It also checks HTTP and `www` redirection to the HTTPS apex.

## Troubleshooting

- **Wrong revision or digest.** Check the event, run and attempt. A PR build can represent a synthetic merge. Use artifacts from one run and stop on any integrity mismatch. CI retains `static-site` and `browser-screenshots` for seven days and `dependency-audit` for 30 days. Save the revision and digest before expiry. A fresh build alone cannot prove what was previously deployed.
- **Missing Pages archive.** The workflow polls six times at five-second intervals. Check the upload ID, attempt-specific name and Actions read permissions. If the revision is still current, rerun the failed job while the validated artifact is available.
- **Live mismatch.** Smoke checks make up to six attempts ten seconds apart. Compare the failed URL with the tested bytes, check for a newer deployment and inspect Pages status, DNS, TLS and the custom domain. If access differs by network, try both broadband and mobile data without a proxy or VPN. Record routes and results without personal network details.

## Rollback

Open a revert pull request against current `main`. Review the resulting diff, wait for required checks and squash-merge through the normal protections. Verify the new main run, the revert SHA in `version.json` and the restored behavior on the live site. Rerunning an older commit cannot roll back the site because stale revisions are skipped.
