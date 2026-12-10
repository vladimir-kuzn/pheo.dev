# Repository settings — owner checklist

P01; apply in GitHub Settings, not by editing application code. The connected
GitHub API cannot write these administrative settings. Re-check required
checks whenever P07/P08 introduces new gates.

## General and branch rules

[General](https://github.com/vladimir-kuzn/pheo.dev/settings):
enable squash merging; prefer squash only (disable merge commits/rebase if no
other workflow needs them). Do not enable automatic merging without the gates.

[Rulesets](https://github.com/vladimir-kuzn/pheo.dev/settings/rules):
create an active branch ruleset targeting only the default branch/main.

- Require a pull request before merging; no mandatory independent approval
  for this solo repository (0 approvals). No code-owner approval requirement.
- Require status checks to pass: choose the GitHub Actions check names
  `validate`, `browser`, `audit` once the latter has been observed on the PR.
  Require branches to be up to date before merging. Do not require `deploy`:
  it intentionally runs only on main.
- Require linear history. Block force pushes. Restrict deletions.
- No blanket bypass actor; review existing bypass entries.
- Keep required signed commits off until the protected squash path is verified.
  P00 squash commit 3999d0da702964dddec0de7eda9dbb58ada07e0f is verified by GitHub;
  that proves the unprotected GitHub squash path, not every protected workflow
  or individual API-created branch commit. Never upload private signing keys.

## Actions and Pages

[Actions](https://github.com/vladimir-kuzn/pheo.dev/settings/actions):
allow the official GitHub Actions pinned in ci.yml (and Dependabot updates),
prefer read-only default workflow token permissions, do not allow workflows to
create/approve pull requests unless independently needed. Restrict third-party
actions where compatible with the actual pinned set. No pull_request_target
execution of untrusted code. Existing job-specific deploy permissions remain.

[Environments](https://github.com/vladimir-kuzn/pheo.dev/settings/environments):
confirm github-pages environment allows deployments only from main; do not
require a reviewer for unattended owner-approved deployment. Check
[Pages](https://github.com/vladimir-kuzn/pheo.dev/settings/pages): GitHub Actions
source, pheo.dev custom domain, Enforce HTTPS enabled. Do not change DNS here.

## Security

[Security settings](https://github.com/vladimir-kuzn/pheo.dev/settings/security_analysis):
verify dependency graph, Dependabot alerts/security updates, secret scanning,
push protection and private vulnerability reporting where available. Enable
applicable features; record unavailable plan/feature limitations. Review
existing alerts without publishing secrets or personal data.

Provide screenshots or exact status values (redact credentials and tokens)
if the API cannot return the settings. The baseline API reports no rulesets
and an unprotected main; Pages/environment/alerts endpoints are inaccessible,
not assumed enabled. P01 administrative acceptance remains pending until the
owner actions and checks are verified or explicitly deferred in accordance
with the specification.
