# Repository settings

Read-only verification on 2026-12-14 at `fcf6942`. Recheck these values after
changing workflow names, merge methods or deployment policy. Repository
configuration can change independently of Git history.

## Branch and merge policy

[Protect main](https://github.com/vladimir-kuzn/pheo.dev/rules/29163059) is
active on the default branch, currently `main`. GitHub's ruleset API
returned no exclusions or bypass actors. Deletions and force pushes are
blocked. Linear history and a pull request with resolved conversations are
required. The solo-maintainer policy requires zero approvals. Squash is
the only permitted merge method. Repository auto-merge is disabled.

The branch must be up to date. Required checks from GitHub Actions are
`validate`, `browser` and `audit`. Keep them mandatory when renaming jobs.
`deploy` and `production` run after merge or an authorized manual run on
main. Check the active ruleset even if the legacy branch-protection
summary has no check names.

## Actions and Pages

[Actions settings](https://github.com/vladimir-kuzn/pheo.dev/settings/actions)
allow owner actions and selected external actions including GitHub's own
actions. The blanket verified Marketplace option is off. Full commit SHA
pins and approval for all external fork contributors are required. Default
token access is read-only for contents and packages. Workflows cannot
create or approve pull requests using that permission setting.

[CI/CD](../../.github/workflows/ci.yml) uses read-only contents by default.
Only the deployment job gains Pages and OIDC write permissions. It follows
the three mandatory jobs, verifies the downloaded artifact and checks main
before packaging and again before publication. See the
[production runbook](production.md) for recovery.

The [github-pages environment](https://github.com/vladimir-kuzn/pheo.dev/settings/environments)
selects one branch (`main`) and zero tags. Required reviewers and wait
timer are off. **Administrator bypass for environment protection is on.**
This is a separate setting from the empty branch ruleset bypass list.
No bypass was used. If the owner wants to prohibit deployment overrides,
review the administrator checkbox in that environment before changing it.
Do not infer the environment policy from the ruleset alone.

[Pages](https://github.com/vladimir-kuzn/pheo.dev/settings/pages) uses
GitHub Actions with custom domain `pheo.dev`. GitHub reported a successful
DNS check and enforced HTTPS.

## Dependency and security controls

Use the pinned npm and `npm ci` with the committed lockfile. Keep
[`strict-allow-scripts=true`](../../.npmrc). An unknown lifecycle script
fails installation. Inspect `npm install-scripts ls`, review the package
source and purpose, and record the decision in [allowScripts](../../package.json).
The optional macOS package `fsevents` is installable with its scripts denied.
Keep direct versions exact. Update the lockfile with pinned npm and review
the diff, notices, scripts and [security overrides](acceptance.md#25--dependencies--no_change_verified)
in the dependency PR. Resolve audit failures without bypassing policy.
See [private reporting](../../SECURITY.md).

[Advanced Security](https://github.com/vladimir-kuzn/pheo.dev/settings/security_analysis)
showed dependency graph, Dependabot alerts and security updates, private
vulnerability reporting, CodeQL default setup, Secret Protection and push
protection enabled. [Dependabot](../../.github/dependabot.yml) checks npm,
GitHub Actions and Python test dependencies weekly. Keep the separate
lockfile and Python audits in CI.

Use an authenticated settings view when administrative API reads are
unavailable. Record the date and any differences without exposing account
details, credentials or alert contents. Changing repository protections
requires owner authorization.
