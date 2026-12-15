# Security controls

**English** · [Русский](security.ru.md)

Use the [security policy](../SECURITY.md) to report a vulnerability privately.

## Trust boundaries

Pages serves public files. The site has no login, server-side request handlers or third-party runtime resources. Language and theme preferences in local storage are untrusted values. Redirects choose among known local paths. External HTTP, HTTPS and mail links can leave the site on activation, so review their destinations.

Review Markdown (including raw HTML), templates, styles, dependencies and build code as trusted publishing inputs. The checks catch unintended changes such as an extra script or remote image. They cannot sanitize arbitrary submissions or protect against a compromised build that can replace both HTML and policy.

## Document policy

During static rendering, [browser entries](../src/build/browser-entries.ts) generate executable code from the browser controller sources. The build integration reads those sources independently and uses the [route-specific compiler](../src/build/browser-code.ts) and Astro's generated page inventory to determine the only allowed executable bytes. No process-global registry or emitted HTML is used as a source of trust.

The [policy generator](../src/build/static-policy.ts) parses the final HTML and inserts a meta CSP and `no-referrer` policy after the charset and before resources. It rejects missing or unmatched routes, extra executable code and mismatched bytes. Only the expected inline script receives a SHA-256 hash. The 404 has no script. JSON-LD must parse as data and receives no execution permission. Use [scriptJson](../src/utils/script-json.ts) for JSON embedded in script elements.

The policy denies resources by default, disallows base URLs, objects, form submissions and event handlers, and permits same-origin images. Stylesheets use inline hashes. Only supported Shiki style attributes receive attribute hashes. Review both themes and syntax highlighting when changing the renderer. [Artifact checks](../tests/integration/artifact.mjs) verify the resulting hashes, and browser tests observe network requests and policy violations.

GitHub Pages controls response headers. A meta policy cannot enforce `frame-ancestors`. HSTS, Permissions-Policy and header-based framing controls depend on the host. Inspect actual GET responses for a home page, an article and a missing URL after hosting changes.

## Dependencies

Use `npm ci` with the committed [lockfile](../package-lock.json). [Strict script approval](../.npmrc) makes unreviewed install scripts fail installation. Inspect `npm install-scripts ls` and review the package source and need for each script before changing [allowScripts](../package.json). The optional macOS package `fsevents` has its scripts denied.

Keep direct pins exact and review lockfile changes, licenses and lifecycle scripts together. The `css-what` and nested KaTeX overrides select patched releases outside upstream dependency ranges. Retest compatibility and audit the resolved tree before removing either override.

[Dependabot](../.github/dependabot.yml) checks npm, Actions and Python requirements weekly. CI audits the npm lockfile including development dependencies and the two pinned Python packages. The Python pins lack wheel hashes. For a local audit, run the following in a separate Python 3.12.16 virtual environment from the repository root.

```sh
npm audit --include=dev --audit-level=high
python -m pip install --only-binary=:all: pip-audit==2.10.1
python -m pip_audit --strict --no-deps --disable-pip -r tests/requirements.txt
```

Review all findings, including those below the npm failure threshold. Resolve them without disabling checks.

## Controlled dependency auto-merge

The [auto-merge workflow](../.github/workflows/dependabot-auto-merge.yml) evaluates authenticated Dependabot pull requests without checking out or running their code. Only a single stable patch increase of a direct development dependency in the root npm manifest can qualify: `@types/node`, `eslint`, `stylelint`, `prettier` or `markdownlint-cli`. Grouped updates, changed maintainers, other files and unexpected manifest changes require manual review. Lockfile changes may still include transitive dependencies; passing CI does not eliminate supply-chain risk.

Enable automation only after configuring the following repository settings:

- Enable **Allow auto-merge** in [General settings](https://github.com/vladimir-kuzn/pheo.dev/settings).
- In [Protect main](https://github.com/vladimir-kuzn/pheo.dev/rules/29163059), retain the existing checks and add `Smoke (ubuntu-24.04)` and `Smoke (ubuntu-24.04-arm)` from GitHub Actions and `CodeQL` from GitHub Advanced Security. Keep strict checks and no bypass actors.
- Create an environment named `dependabot-auto-merge` restricted to the `main` branch (no tags), with no administrator bypass. Set its secret `DEPENDABOT_MERGE_TOKEN` to an expiring fine-grained PAT restricted to this repository with Contents and Pull requests read/write permissions. Do not put it in repository-wide Actions or Dependabot secrets. A separate credential is needed so merges trigger the normal production push workflow.
- Set the Actions repository variable `DEPENDABOT_AUTO_MERGE` to `true` only after confirming these settings. The workflow independently verifies the required checks and auto-merge setting before enabling native squash auto-merge. It does not use administrator bypass.

Disable automation by clearing the variable and cancelling any already enabled auto-merges. Revoke the token when no longer needed. Existing pull requests are evaluated on their next Dependabot update; review them manually if necessary. Check the first actual merge and the subsequent main deployment before relying on unattended operation.

## Repository controls

These settings live in GitHub and can change independently of the checkout. Verify them when changing workflows, repository access or hosting.

- [Protect main](https://github.com/vladimir-kuzn/pheo.dev/rules/29163059) with up-to-date pull requests, resolved conversations, linear history and mandatory `validate`, `browser` and `audit` checks from GitHub Actions. Keep force pushes, deletions and ruleset bypasses disabled. The solo-maintainer policy allows squash merges without a required approval.
- In [Actions settings](https://github.com/vladimir-kuzn/pheo.dev/settings/actions), restrict actions to reviewed sources, require full commit SHA pins and approval for external fork workflows, and keep the default token read-only. The [workflow](../.github/workflows/ci.yml) disables checkout credential persistence except in the isolated `readme` publication job. Only `deploy` gains Actions read access and Pages and OIDC write permissions. After successful production verification, `readme` receives Contents write access to publish generated assets to `readme-assets`; it does not run repository scripts or bypass the main ruleset.
- Limit the [github-pages environment](https://github.com/vladimir-kuzn/pheo.dev/settings/environments) to `main` and exclude tags. Administrator bypass was enabled for this environment when reviewed on 2026-12-14. Check it separately from the branch ruleset. Confirm [Pages](https://github.com/vladimir-kuzn/pheo.dev/settings/pages) uses Actions, `pheo.dev` and enforced HTTPS.
- Check [security settings](https://github.com/vladimir-kuzn/pheo.dev/settings/security_analysis) for dependency alerts and updates, private reporting, CodeQL, secret scanning and push protection. Keep credentials and private alert details out of public reviews.
