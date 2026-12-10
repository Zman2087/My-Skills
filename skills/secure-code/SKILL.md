---
name: secure-code
description: Use whenever code, dependencies, SQL, Dockerfiles, CI or infrastructure config are written or changed, before any commit or PR, and when asked for a security review or audit. Secure-coding rules per language (OWASP Top 10 / ASVS), secrets handling, supply chain, containers, the harness-agnostic review checklist, the scan script (secrets, SAST, dependency CVEs, container) and how to run Claude Code's /security-review every time.
---

# Secure code: rules, scan, review

Security is part of done, not a later phase. Every change ends with **scan + review** (eng-standards step 7).

## How to review, every time
1. **Claude Code:** invoke the `/security-review` skill (it reviews the pending changes on the branch). Then, after fixing its findings:
   `bash <my-skills>/skills/secure-code/scripts/mark-reviewed.sh`. This records the reviewed state so the Stop gate lets the session end. Change more code and the gate asks again.
2. **Every agent (Claude included):** `bash <my-skills>/skills/secure-code/scripts/security-scan.sh [repo]`, or `make scan` in repos built from the templates.
3. **Other agents without /security-review:** walk the checklist below against `git diff` (staged + unstaged + commits not on the base branch) and write the result in your report: *each item: OK / finding / n/a*.
4. Fix real findings in the same change. For anything you judge not exploitable, say why in the report. Never suppress a scanner without a reason comment next to it.

## Review checklist (diff-focused)
- **Injection:** every SQL query parameterised (no string building, including `ORDER BY`, which uses an allowlist); no shell built from input (`exec` with an argv array, never `sh -c`); no template, LDAP or XPath injection; no `eval`, `pickle`, `yaml.load`, Java native deserialisation or `ObjectInputStream` on untrusted data.
- **Authn/authz:** every new endpoint checks who the caller is **and** whether they may touch *this* object (IDOR); deny by default; authz decided in the service layer, not the UI; admin paths separate.
- **Input:** validated at the edge (type, length, range, format, allowlists); size limits on bodies and uploads; file uploads checked by content, stored outside the web root under random names.
- **Output:** context-aware escaping (HTML, attribute, JS, URL); no `innerHTML`/`dangerouslySetInnerHTML` with untrusted data; strict CSP on web apps.
- **SSRF / outbound:** user-supplied URLs fetched only through an allowlist (scheme, host, port); block private, link-local and metadata IPs after DNS resolution; timeouts on every call.
- **Secrets:** none in code, tests, logs, URLs, error messages, Docker layers or CI output. Read from env or a secret manager. `.env` gitignored. Rotate anything that leaked, since deleting the commit isn't enough.
- **Crypto:** no home-made crypto. Passwords: argon2id (or bcrypt cost ≥ 12). Tokens: CSPRNG, ≥ 128 bits. TLS everywhere. Compare secrets in constant time. No MD5/SHA1 for security.
- **Sessions/cookies:** `HttpOnly; Secure; SameSite=Lax|Strict`; CSRF protection on cookie-authenticated state changes; short-lived JWTs with `aud`/`iss`/`exp` validated and the algorithm pinned (never `none`).
- **Errors/logging:** no stack traces or SQL to clients (problem+json only); security events logged (login, authz failure, admin action) without secrets or full PII.
- **Concurrency/limits:** rate limits on auth and expensive endpoints; timeouts; bounded queues and pools; no unbounded memory from user input.
- **Dependencies:** new dependency justified, maintained, licence OK, pinned in the lockfile, no known CVEs (scan). No `curl | sh` in builds.
- **Containers/CI:** non-root user, minimal/distroless base pinned by digest, no secrets in `ARG`/`ENV`, read-only FS where possible; CI actions pinned to a commit SHA, least-privilege `permissions:`, no `pull_request_target` with checkout of PR code.
- **Data:** least-privilege DB user; migrations reviewed for destructive changes; PII minimised and encrypted at rest where required.

## The scan (`scripts/security-scan.sh`)
Runs what applies to the repo. It uses local binaries when installed, otherwise Docker images, and skips (and says so) when neither is available:
| Layer | Tool |
|---|---|
| Secrets | gitleaks (working tree + history) |
| SAST | semgrep (`p/default` + language packs) |
| Dependencies | osv-scanner (all lockfiles), plus govulncheck (Go), pip-audit (Python), `npm audit` (Node) |
| Language linters | gosec (Go), bandit (Python), SpotBugs/find-sec-bugs via the Maven profile (Java) |
| Containers / IaC | trivy (`fs` for Dockerfile/IaC misconfig; `image` when `IMAGE=` is set) |
Exit code non-zero on any HIGH/CRITICAL finding. CI runs the same script on every push and nightly.

## Per-language must-dos
- **Go:** `database/sql`/pgx placeholders; `html/template` not `text/template` for HTML; `http.Server` with timeouts; `crypto/rand`; `govulncheck` clean; `gosec` clean.
- **Python:** parameterised queries (psycopg `%s` params, SQLAlchemy bound params); `subprocess.run([...], shell=False)`; `yaml.safe_load`; `secrets` module; pydantic validation at the edge; `pip-audit` + `bandit` clean.
- **Java:** `PreparedStatement`/JPA parameters, never string-built JPQL; Spring Security on by default; Bean Validation on DTOs; no Java serialisation; Jackson default typing off; dependency-check/OSV clean.
- **TypeScript/Node:** parameterised queries; `zod` validation at the edge; `helmet` + strict CSP; no `eval`/`new Function`; `npm audit --omit=dev` clean; lockfile committed; `npm ci` in CI.
- **SQL:** least-privilege roles; row-level security where it's multi-tenant; no dynamic SQL in functions without `format('%I')`/`%L`.
- **HTML/CSS/JS front ends:** CSP, SRI for any third-party script, no inline event handlers, `rel="noopener"` on `target=_blank`, forms with CSRF tokens, no secrets in client bundles.

## When something is found in production code
Fix on a `sec/` branch, add a regression test, note it in `CHANGELOG.md` under *Security*, and follow `SECURITY.md` for disclosure. Rotate exposed credentials immediately.
