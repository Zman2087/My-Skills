# Template spec: what every service template must provide

Every template in `templates/<name>/` implements the **same** example service so they're interchangeable. Read `skills/eng-standards/SKILL.md` (the contract) and `skills/secure-code/SKILL.md` first. `_common/` is copied in first, then the template on top. Don't duplicate `_common` files except where noted.

## The example service: "notes"
Resource `notes`: `id` (UUIDv7 string, or UUIDv4 if v7 isn't available in the stdlib/framework), `title` (1–200 chars, required), `body` (0–10 000 chars), `created_at`, `updated_at` (RFC 3339 UTC).

| Method | Path | Behaviour |
|---|---|---|
| GET | `/healthz` | `200 {"status":"ok"}`, no dependency checks |
| GET | `/readyz` | `200 {"status":"ok"}` if the DB pings within 2s, else `503` problem+json |
| GET | `/version` | `{"version": "<VERSION env or 0.0.0-dev>", "commit": "<GIT_COMMIT env or unknown>"}` |
| GET | `/v1/notes?limit=&cursor=` | `{"items":[...],"next_cursor":"..."\|null}`, newest first, limit default 20, max 100, opaque base64 cursor of `(created_at,id)` |
| POST | `/v1/notes` | validate → `201` + `Location: /v1/notes/{id}` + the note |
| GET | `/v1/notes/{id}` | `200` note or `404` problem+json |
| PATCH | `/v1/notes/{id}` | partial update of title/body, `200` / `404` / `422` |
| DELETE | `/v1/notes/{id}` | `204` / `404` |

- Errors: RFC 9457 `application/problem+json` with `type` (`about:blank` or `https://example.com/problems/<slug>`), `title`, `status`, `detail`, `instance` (request path); validation errors add `errors: [{"field","message"}]` with status 422. Malformed JSON → 400. Unknown route → 404 problem. Body > 1 MiB → 413.
- Middleware in this order: request ID (`X-Request-ID` accept/generate, echo back) → access log (JSON: ts, level, msg, request_id, method, path, status, duration_ms) → panic/exception recovery to 500 problem → security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on API responses) → body size limit.
- Config from env, validated at startup: `PORT`=8080, `LOG_LEVEL`=info, `APP_ENV`=dev, `DATABASE_URL` (required), `VERSION`, `GIT_COMMIT`. `.env.example` lists them all with safe values.
- Server timeouts (read header 5s, read 15s, write 15s, idle 60s), DB statement timeout 5s, graceful shutdown on SIGTERM/SIGINT (drain 10s, close pool).
- Folders (identical in every language, see `eng-standards` → Source layout): a `notes` feature package (domain types, errors, the service with its business rules, the `NotesRepository` interface; no web or database imports), an `http` adapter (handlers, middleware, problem mapping), a `postgres` adapter (the repository, parameterised SQL only) and `config`. Wiring only in the entry point. Tests mirror the source. No `utils`/`common` packages, no layer-first folders.
- Database: PostgreSQL 17+. Migrations in `migrations/0001_create_notes.up.sql` / `.down.sql` (`notes` table, `ix_notes_created_at_id` index on `(created_at DESC, id DESC)`). The service applies migrations with the language's standard tool (goose / Alembic or plain SQL runner / Flyway / node-pg-migrate) via `make migrate`.
- `api/openapi.yaml` (OpenAPI 3.1) describing exactly the above, including the problem schema.

## Client templates
`web-app`, `mcp-server`, `cli`, `expo-app` and `flutter-app` are clients of the notes API, not services. They keep the
same folder idea (a `notes` feature with the domain and an API-client interface, adapters beside it, wiring only in
the entry point), the same Makefile targets where they make sense, `.env.example`, CI, Renovate and the security
scan. They skip the database, migrations, compose `db` and the `/healthz` / `/readyz` endpoints (an HTTP-mode MCP
server keeps `/healthz`). Each `TEMPLATE.md` says exactly which parts of this spec apply.

## Files the template must add
- `TEMPLATE.md`, starting with front-matter-ish lines `summary: <one line>` and `lang-skill: lang-<x>`, then what's inside and the stack choices with versions.
- `README.md`: name `{{APP_NAME}}`, what it is, quick start (`make setup`, `docker compose up -d db`, `make migrate`, `make run`, curl examples), all make targets, env vars table, project layout, how security/maintenance work (links to `SECURITY.md`, `renovate.json`, `.github/workflows`).
- `Makefile` with **exactly** these targets (plus private helpers if needed): `setup fmt lint test scan check run build migrate upgrade docker-build clean help`. `scan` = `bash scripts/security-scan.sh .` plus any language-native extra; `check` = `lint test scan`; `help` lists targets. Must work with GNU make 3.81 (macOS default): no `.ONESHELL`, no `::=`.
- `.env.example`, `.gitignore` (language-specific only; shared entries come from `_common`).
- `Dockerfile`: multi-stage, build as non-root where possible, final stage distroless or slim, `USER` non-root (65532 for distroless), `EXPOSE 8080`, `HEALTHCHECK` only if the base image has a shell/binary for it (distroless: omit and document that the orchestrator probes `/healthz`), pinned base image tags (Renovate pins digests), no secrets in ARG/ENV, `.dockerignore`.
- `compose.yaml`: `db` (postgres:17-alpine, healthcheck, named volume, password from `.env`), `app` (build ., depends_on db healthy, env_file .env, read_only: true, tmpfs /tmp, cap_drop ALL, security_opt no-new-privileges).
- `.github/workflows/ci.yml`: on push/PR, `permissions: contents: read`, set up toolchain with caching, run `make lint test`, build the image, generate an SBOM (`anchore/sbom-action`) and scan the image (`aquasecurity/trivy-action`, fail on HIGH/CRITICAL fixed vulns). Actions pinned to a full commit SHA with a `# vX.Y.Z` comment (semgrep blocks mutable tags; Renovate updates the SHA). (`security.yml` comes from `_common`.)
- `.devcontainer/devcontainer.json`: language image (`mcr.microsoft.com/devcontainers/<lang>:<version>`) + language features/extensions + a postgres service via `dockerComposeFile` is NOT required: keep it single-container, the app connects to compose's db at `host.docker.internal`. The shared features are merged in by the scaffolder from `_common/.devcontainer/devcontainer.common.json`, so only put language-specific keys here (`name`, `image`, `features`, `customizations`).
- `.pre-commit-config.yaml` is in `_common`; a template may need language hooks. If so, provide the full file (it replaces the common one) keeping every common hook.
- Placeholders: `{{APP_NAME}}` (kebab), `{{APP_SNAKE}}`, `{{APP_PASCAL}}`, `{{MODULE}}` (Go module or Java groupId, e.g. `github.com/your-org/notes` or `com.example.notes`; the Go template writes it as the parseable `placeholder.invalid/module` so the raw template still builds and scans), `{{DATE}}`. Directory names may contain `__APP_SNAKE__`.

## Tests (must pass with `make test`)
- Service layer: unit tests with an in-memory fake repository (validation, not found, pagination cursor round-trip).
- HTTP layer: tests for every endpoint including problem+json shapes, 422 validation, 400 malformed JSON, 404, request-id echo, security headers.
- Repository: integration test against real Postgres via Testcontainers (or the language equivalent), **skipped automatically when Docker isn't available** (with a clear skip message), never failing the build for that reason.
- Coverage report produced; gate 80% on service + http packages.

## Verification you must do before reporting
1. Scaffold it for real: `bash skills/new-app/scripts/new-app.sh <template> demo-notes /private/tmp/claude-501/s/080170203988/scratchpad/tpl-<template>/demo-notes`.
2. In the scaffolded copy: `make setup`, `make lint`, `make test` all pass. If Docker is running: `docker compose up -d db`, `make migrate`, `make run` (background) and curl every endpoint (create, list with cursor, get, patch, delete, 404, 422, healthz, readyz, version); `make docker-build` succeeds; stop everything afterwards (`docker compose down -v`).
3. `bash scripts/security-scan.sh .` in the scaffolded copy: no HIGH/CRITICAL findings in your code (report scanner availability honestly).
4. Delete the scaffolded copy; never leave build output (`bin/`, `target/`, `.venv/`, `node_modules/`, `dist/`, coverage files) inside `skills/new-app/templates/`.

## Versions
Use the current stable releases (check: `go version`, `uv python list`, `npm view <pkg> version`, Maven Central / `curl -s https://search.maven.org/solrsearch/select?q=g:<group>+AND+a:<artifact>&rows=1&wt=json`, `git ls-remote --tags <repo>` for pre-commit/actions). Pin exact versions in lockfiles. Record the versions you chose in `TEMPLATE.md`.
