# Security controls

**English** · [Русский](security.ru.md)

Use the [security policy](../SECURITY.md) to report a vulnerability privately.

## Trust boundaries

Pages serves public files. The site has no login or server-side request handlers. When configured, production `pheo.dev` pages load the Google Analytics 4 tag directly as a third-party script and send analytics requests. Set the repository Actions variable `GA_MEASUREMENT_ID` for the production build; it is public in the generated HTML but is not committed. An unset variable disables analytics; an invalid value fails the build. Local, test and preview origins do not load it. Language and theme preferences in local storage are untrusted values. Redirects choose among known local paths. External HTTP, HTTPS and mail links can leave the site on activation, so review their destinations.

Review Markdown (including raw HTML), templates, styles, dependencies and build code as trusted publishing inputs. The checks catch unintended changes such as an extra script or remote image. They cannot sanitize arbitrary submissions or protect against a compromised build that can replace both HTML and policy.

## Document policy

During static rendering, [browser entries](../src/build/browser-entries.ts) generate executable code from the browser controller sources. The build integration reads those sources independently and uses the [route-specific compiler](../src/build/browser-code.ts) and Astro's generated page inventory to determine the only allowed executable bytes. No process-global registry or emitted HTML is used as a source of trust.

The [policy generator](../src/build/static-policy.ts) parses the final HTML and inserts a meta CSP and `no-referrer` policy after the charset and before resources. It rejects missing or unmatched routes, extra executable code and mismatched bytes. Only the expected inline script receives a SHA-256 hash. That entry dynamically loads the GA4 Google tag only on the production hostname. The external script host and Analytics collection endpoints are separately allowlisted for localized pages only when analytics is configured. The 404 has no script. JSON-LD must parse as data and receives no execution permission. Use [scriptJson](../src/utils/script-json.ts) for JSON embedded in script elements.

The policy denies resources by default, disallows base URLs, objects, form submissions and event handlers, and permits same-origin images (plus specific Google Analytics endpoints on analytics-enabled localized pages). Stylesheets use inline hashes. The build rejects stylesheet resource loads except the reviewed local `/assets/grain.svg` background texture. Only supported Shiki style attributes receive attribute hashes. Review both themes and syntax highlighting when changing the renderer. [Artifact checks](../tests/integration/artifact.mjs) verify the resulting hashes, and browser tests observe network requests and policy violations.

GitHub Pages controls response headers. A meta policy cannot enforce `frame-ancestors`. HSTS, Permissions-Policy and header-based framing controls depend on the host. Inspect actual GET responses for a home page, an article and a missing URL after hosting changes.

## Dependencies

Use `npm ci` with the committed [lockfile](../package-lock.json). [Strict script approval](../.npmrc) makes unreviewed install scripts fail installation. Inspect `npm install-scripts ls` and review the package source and need for each script before changing [allowScripts](../package.json). The optional macOS package `fsevents` has its scripts denied.

Keep direct pins exact and review lockfile changes, licenses and lifecycle scripts together. The `css-what` and nested KaTeX overrides select patched releases outside upstream dependency ranges. Retest compatibility and audit the resolved tree before removing either override.

[Dependabot](../.github/dependabot.yml) checks npm, GitHub Actions, Python requirements, Docker and Dev Container Features weekly. Dependabot opens pull requests; the maintainer reviews and merges them manually after all required checks pass. Automatic merging is disabled. CI audits the npm lockfile including development dependencies and the two pinned Python packages. The Python pins lack wheel hashes. For a local audit, run the following in a separate Python 3.12.16 virtual environment from the repository root.

```sh
npm audit --include=dev --audit-level=high
python -m pip install --only-binary=:all: pip-audit==2.10.1
python -m pip_audit --strict --no-deps --disable-pip -r tests/requirements.txt
```

Review all findings, including those below the npm failure threshold. Resolve them without disabling checks.

## Repository controls

These settings live in GitHub and can change independently of the checkout. Verify them when changing workflows, repository access or hosting.

- [Protect main](https://github.com/vladimir-kuzn/pheo.dev/rules/29163059) with up-to-date pull requests, resolved conversations, linear history and mandatory `validate`, `browser` and `audit` checks from GitHub Actions and `CodeQL` from GitHub Advanced Security. Keep force pushes, deletions and ruleset bypasses disabled. The solo-maintainer policy allows squash merges without a required approval.
- In [Actions settings](https://github.com/vladimir-kuzn/pheo.dev/settings/actions), restrict actions to reviewed sources, require full commit SHA pins and approval for external fork workflows, and keep the default token read-only. The [workflow](../.github/workflows/ci.yml) disables checkout credential persistence. Only `deploy` gains Actions read access and Pages and OIDC write permissions.
- Limit the [github-pages environment](https://github.com/vladimir-kuzn/pheo.dev/settings/environments) to `main` and exclude tags. Administrator bypass was enabled for this environment when reviewed on 2026-12-14. Check it separately from the branch ruleset. Confirm [Pages](https://github.com/vladimir-kuzn/pheo.dev/settings/pages) uses Actions, `pheo.dev` and enforced HTTPS.
- Check [security settings](https://github.com/vladimir-kuzn/pheo.dev/settings/security_analysis) for dependency alerts and updates, private reporting, CodeQL, secret scanning and push protection. Keep credentials and private alert details out of public reviews.
