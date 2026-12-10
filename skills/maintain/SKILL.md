---
name: maintain
description: Use when updating, patching or upgrading dependencies, runtimes, base images or frameworks; triaging a CVE or Renovate/Dependabot PR; doing routine maintenance on a repo ("keep it patched", "upgrade Go/Python/Java/Node", "fix vulnerable deps", "monthly maintenance"); or setting up automated updates. Same cadence, policy and procedure in every language.
---

# Maintain: patched, upgraded, boring

## Policy (all repos)
| Thing | Policy |
|---|---|
| Security fixes (HIGH/CRITICAL with a fix) | patch within **7 days** (CRITICAL exploitable: 48 h) |
| Patch and minor updates | weekly (Renovate, automerge patches once they are 7 days old and CI is green; security fixes skip the wait) |
| Major updates | monthly review; one major per PR, with an ADR if behaviour changes |
| Runtimes | stay on a supported line: Go latest or previous minor; Python ≥ the latest-but-one minor; Java current LTS (25); Node current Active LTS; Postgres a supported major |
| Base images | pinned by digest, rebuilt weekly so OS patches land even without code changes |
| Abandoned dependency (no release in 18 months, or unfixed CVE) | replace it, recording the plan in an ADR |

## Automation (set up once per repo)
- `renovate.json` (from the `new-app` templates): weekly schedule, vulnerability PRs at any time, `minimumReleaseAge`, patch automerge, major updates need approval, GitHub Actions pinned to SHAs, lockfile maintenance monthly. Install the Renovate GitHub App on the repo (or use Dependabot with the same grouping if Renovate isn't allowed).
- `security.yml` runs the security scan on every push and **nightly**, so new CVEs in unchanged code are caught.
- Branch protection: CI + security required; no direct pushes to `main`.

## Routine maintenance (`make upgrade`, then this checklist)
1. Branch `chore/maintenance-YYYY-MM`.
2. Baseline: `make check` green before you start (fix or note pre-existing failures).
3. Update within policy, one ecosystem per commit:
   - **Go:** `go get -u=patch ./... && go mod tidy` (minors: `go get -u ./...`); bump the `go` directive and toolchain; `govulncheck ./...`.
   - **Python (uv):** `uv lock --upgrade` (or `--upgrade-package X`); `uv sync`; bump `requires-python` and the Docker base when changing minor version; `pip-audit`.
   - **Java (Maven):** `./mvnw versions:display-dependency-updates versions:display-plugin-updates`, bump the Spring Boot parent (it manages most versions), then explicit versions; `./mvnw -Psecurity verify`.
   - **Node:** `npm outdated`, `npm update` for in-range updates, `npx npm-check-updates -u --target minor` for minors, majors one by one; `npm audit --omit=dev`.
   - **Docker:** bump base tags, let Renovate re-pin digests; rebuild and `IMAGE=... make scan`.
   - **pre-commit / Actions:** `pre-commit autoupdate`; Actions via Renovate.
4. Read the changelogs of every minor/major you took. Note breaking changes and deprecations in the PR.
5. `make check` + security review. CHANGELOG `### Security` / `### Changed` entries.
6. PR titled `chore(deps): maintenance YYYY-MM`. Never merge a red build. Never "fix" an update by pinning an old vulnerable version without an issue and an expiry date.

## Triage a CVE alert
1. Is the vulnerable code reachable? (`govulncheck` says so for Go; otherwise trace the call path). Reachable or unknown → treat as exploitable.
2. A fixed version exists → upgrade (direct or via an override/resolution for transitive deps) and add a regression test if the bug class is testable.
3. No fix → mitigate (config, input validation, WAF rule, disable the feature), document it in `SECURITY.md` known issues with an expiry, and re-check weekly.
4. Record what was done in CHANGELOG under *Security*.

## Upgrading a runtime major (e.g. Java 21 → 25, Python 3.13 → 3.14)
Do it on its own branch: devcontainer image, CI setup action, Dockerfile builder + runtime, build config (`go`, `requires-python`, `maven.compiler.release`, `engines.node`) in one commit. Then fix deprecations, run the full suite and load-test the hot paths if performance-sensitive. ADR if anything behaves differently.
