# {{APP_NAME}}

A small, production-shaped HTTP service in Go: a `notes` REST API on PostgreSQL, built with the standard library (`net/http` routing, `log/slog`), `pgx` and `goose`. It is the starting point for a real service: replace `notes` with your own domain and keep the shape.

## Quick start

Prerequisites: Go 1.26+, Docker, GNU make. Optional: [pre-commit](https://pre-commit.com).

```sh
make setup                 # deps, dev tools, pre-commit hooks, creates .env from .env.example
docker compose up -d db    # PostgreSQL 17 on localhost:5432 (set DB_PORT + DATABASE_URL in .env if taken)
make migrate               # apply migrations
make run                   # serve on http://localhost:8080
```

Try it:

```sh
curl -s localhost:8080/healthz
curl -s localhost:8080/readyz
curl -s localhost:8080/version
curl -si -X POST localhost:8080/v1/notes -H 'Content-Type: application/json' -d '{"title":"First note","body":"Hello"}'
curl -s 'localhost:8080/v1/notes?limit=2'                       # next page: &cursor=<next_cursor>
curl -s localhost:8080/v1/notes/<id>
curl -s -X PATCH localhost:8080/v1/notes/<id> -H 'Content-Type: application/json' -d '{"body":"Edited"}'
curl -si -X DELETE localhost:8080/v1/notes/<id>
```

Everything in containers instead: `docker compose up --build` (then `docker compose run --rm app migrate up`).

## Make targets

| Target | Does |
|---|---|
| `make setup` | download modules and dev tools, install pre-commit hooks, create `.env` |
| `make fmt` | format code (gofmt + goimports via golangci-lint) |
| `make lint` | format check, `go vet`, golangci-lint (gosec, errcheck, staticcheck, revive, bodyclose, noctx, sqlclosecheck, errorlint, ...) |
| `make test` | all tests with `-race` and coverage; fails under 80% on `internal/notes` + `internal/http` |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, govulncheck, gosec, trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | run the service with `.env` |
| `make build` | static, stripped binary in `bin/{{APP_NAME}}` with version/commit stamped in |
| `make migrate` | apply migrations (`MIGRATE=down` rolls back one, `MIGRATE=status` lists them) |
| `make upgrade` | update dependencies and tools within their major versions |
| `make docker-build` | build the container image (`IMAGE=name:tag`, default `{{APP_NAME}}:dev`) |
| `make clean` | remove `bin/` and coverage files |
| `make help` | list targets |

The integration test in `internal/postgres` starts a throwaway PostgreSQL with Testcontainers. Without Docker it is **skipped** (with a message), never failed. `go test -short ./...` skips it on purpose.

## Configuration

Environment variables only, validated at startup (the service exits with every problem listed if any is wrong). `.env.example` has safe local values.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | HTTP port |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `APP_ENV` | `dev` | `dev`, `test` or `prod` |
| `DATABASE_URL` | (required) | `postgres://user:pass@host:5432/db?sslmode=...` (use `sslmode=require` or stricter outside local dev) |
| `VERSION` | build-time value, else `0.0.0-dev` | reported by `GET /version` |
| `GIT_COMMIT` | build-time value, else `unknown` | reported by `GET /version` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_PORT` | see `.env.example` | local database in `compose.yaml` only |

In the dev container, the database from `docker compose` is reachable at `host.docker.internal`: change the host in `DATABASE_URL` in `.env`.

## API

Contract: [`api/openapi.yaml`](api/openapi.yaml) (OpenAPI 3.1).

| Method | Path | Result |
|---|---|---|
| GET | `/healthz` | `200 {"status":"ok"}` (no dependency checks) |
| GET | `/readyz` | `200` when the database answers within 2s, else `503` |
| GET | `/version` | `{"version","commit"}` |
| GET | `/v1/notes?limit=&cursor=` | `{"items":[...],"next_cursor":...}`, newest first, `limit` 1-100 (default 20) |
| POST | `/v1/notes` | `201` + `Location` + the note |
| GET | `/v1/notes/{id}` | `200` / `404` |
| PATCH | `/v1/notes/{id}` | partial update of `title`/`body`: `200` / `404` / `422` |
| DELETE | `/v1/notes/{id}` | `204` / `404` |

Errors are RFC 9457 `application/problem+json` (`type`, `title`, `status`, `detail`, `instance`; validation errors add `errors: [{field, message}]` with `422`). Malformed JSON and unknown fields are `400`, bodies over 1 MiB `413`, unknown routes `404`, wrong methods `405`.

Runtime behaviour: JSON logs on stdout (`ts`, `level`, `msg`, `request_id`, `method`, `path`, `status`, `duration_ms`), `X-Request-ID` accepted or generated and echoed, security headers on every response, server timeouts (read header 5s, read/write 15s, idle 60s), a 5s database statement timeout and graceful shutdown on SIGTERM/SIGINT (10s drain, then the pool is closed).

## Project layout

```
cmd/{{APP_SNAKE}}/       main: config, wiring, HTTP server, `migrate` subcommand, graceful shutdown
internal/config/         env var loading and validation
internal/logging/        slog JSON logger + request ID in context
internal/http/           package httpapi: routes, handlers, middleware, problem+json mapping
internal/notes/          domain types, Service (business rules), Repository interface
internal/notes/notestest in-memory Repository for service and HTTP tests
internal/postgres/       pgx pool, NotesRepository (parameterised SQL), goose migration runner
migrations/              NNNN_name.up.sql / .down.sql, embedded into the binary
api/openapi.yaml         the HTTP contract
tools/go.mod             pinned dev tools (golangci-lint, govulncheck), run with `go tool -modfile=tools/go.mod`
docs/adr/                architecture decision records
```

Dependencies point inward: `http` -> `notes` (service) -> `notes.Repository` <- `postgres`. Only `main` knows every package.

## Migrations

Add `migrations/NNNN_description.up.sql` and a matching `.down.sql`. They are embedded in the binary and applied by goose (the runner joins each pair into goose's format, so goose annotations such as `-- +goose StatementBegin` still work inside the files). In production run the image as a one-off job: `docker run --rm -e DATABASE_URL=... <image> migrate up`. Treat migrations as forward-only in production; `down` is for local development.

## Container

`Dockerfile` builds a static binary (`CGO_ENABLED=0 -trimpath -ldflags "-s -w"`) as a non-root user and ships it on `gcr.io/distroless/static-debian12:nonroot` (UID 65532, no shell). There is no `HEALTHCHECK` because distroless has no shell or curl; let the orchestrator probe `GET /healthz` (liveness) and `GET /readyz` (readiness). `compose.yaml` runs the app read-only with all capabilities dropped and `no-new-privileges`.

## Security and maintenance

- [`SECURITY.md`](SECURITY.md): how to report a vulnerability.
- `make check` runs lint (incl. gosec), tests and `make scan` locally; CI runs the same.
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml): lint, tests, image build, SBOM (Syft) and image scan (Trivy, fails on fixable HIGH/CRITICAL). [`.github/workflows/security.yml`](.github/workflows/security.yml): the security scan on every push, PR and nightly.
- [`renovate.json`](renovate.json): Renovate keeps Go modules, tools, base images and actions up to date (and pins image and action digests).
- `make upgrade` updates dependencies by hand; review the diff and run `make check`.
