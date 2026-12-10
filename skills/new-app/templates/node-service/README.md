# {{APP_NAME}}

A notes HTTP service in TypeScript on Node.js 24: Fastify, zod validation, PostgreSQL via `pg`, JSON logs with pino. Errors are RFC 9457 `application/problem+json`. The API contract is in [`api/openapi.yaml`](api/openapi.yaml).

## Quick start
```bash
make setup                 # npm ci + pre-commit hooks
docker compose up -d db    # PostgreSQL 17 on 127.0.0.1:5432 (credentials from .env)
make migrate               # apply migrations/
make run                   # http://localhost:8080, restarts on change
```

```bash
curl -s localhost:8080/healthz
curl -s localhost:8080/readyz
curl -s localhost:8080/version
curl -si localhost:8080/v1/notes -H 'content-type: application/json' -d '{"title":"First","body":"Hello"}'
curl -s 'localhost:8080/v1/notes?limit=10'
curl -s 'localhost:8080/v1/notes?limit=10&cursor=<next_cursor>'
curl -s localhost:8080/v1/notes/<id>
curl -s -X PATCH localhost:8080/v1/notes/<id> -H 'content-type: application/json' -d '{"title":"Renamed"}'
curl -si -X DELETE localhost:8080/v1/notes/<id>
```

## Make targets
| Target | Does |
|---|---|
| `make setup` | `npm ci` and pre-commit hooks |
| `make fmt` | prettier + eslint `--fix` |
| `make lint` | prettier check, eslint (typescript-eslint strict, security plugin), `tsc --noEmit` |
| `make test` | vitest with coverage (80% gate on `src/http` + `src/notes`); Postgres tests run when Docker is available |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, `npm audit`, trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | run `src/main.ts` with `.env`, watching for changes |
| `make build` | compile to `dist/` and build the image |
| `make migrate` | apply pending migrations (`npm run migrate -- down` reverts the latest) |
| `make upgrade` | bump dependencies within their majors, audit, lint and test |
| `make docker-build` | build `{{APP_NAME}}:dev` |
| `make clean` | remove `dist/`, `coverage/`, `node_modules/` |
| `make help` | list targets |

## Configuration
All configuration comes from environment variables, validated at startup. `.env.example` lists them; `.env` is gitignored.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `8080` | |
| `LOG_LEVEL` | `info` | trace, debug, info, warn, error, fatal, silent |
| `APP_ENV` | `dev` | dev, test, prod |
| `DATABASE_URL` | required | `postgres://user:pass@host:5432/db` |
| `VERSION` | `0.0.0-dev` | reported by `/version`; set by the image build |
| `GIT_COMMIT` | `unknown` | reported by `/version`; set by the image build |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | | only for the local compose database |
| `DB_PORT`, `APP_PORT` | `5432`, `8080` | host ports compose publishes (on 127.0.0.1) |
| `MIGRATIONS_DIR` | `migrations` | only for the migration CLI |

## Layout
```
src/
  main.ts            wiring: config, logger, pool, repository, service, HTTP app, graceful shutdown
  migrate.ts         migration CLI (make migrate)
  config.ts          env config (zod)
  http/              Fastify app factory, routes, edge validation, problem+json, logger
  notes/             domain, NotesService, NotesRepository interface, cursor, UUIDv7, testing fakes
  postgres/          pool, PostgresNotesRepository, migration runner
migrations/          NNNN_name.up.sql / .down.sql
api/openapi.yaml     the HTTP contract
```
Dependencies point inward: `http` → `notes` (service) → `NotesRepository` interface, implemented by `postgres`.

## Runtime behaviour
- Request ID: a well-formed `X-Request-ID` is accepted, otherwise one is generated; it is echoed back and in every log line.
- One JSON access-log line per request: `ts`, `level`, `msg`, `request_id`, `method`, `path`, `status`, `duration_ms`.
- Headers on every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- Limits: 1 MiB request bodies (413), headers 5s, request 15s, socket inactivity 15s, keep-alive 60s, DB statements 5s.
- Graceful shutdown on SIGTERM/SIGINT: stop accepting, drain for up to 10s, close the pool.
- The container image is distroless (non-root uid 65532, no shell), so it has no `HEALTHCHECK`: point your orchestrator's liveness probe at `/healthz` and readiness at `/readyz`.

## Security and maintenance
- [`SECURITY.md`](SECURITY.md): how to report a vulnerability.
- `make scan` locally; [`.github/workflows/security.yml`](.github/workflows/security.yml) runs it on every push, PR and nightly. [`ci.yml`](.github/workflows/ci.yml) lints, tests, builds the image, writes an SBOM and fails on fixable HIGH/CRITICAL image CVEs.
- [`renovate.json`](renovate.json) keeps dependencies, images and actions current (pins digests and SHAs). `make upgrade` does the same by hand.
- `.npmrc` disables dependency install scripts and saves exact versions; CI and the Dockerfile use `npm ci` with the committed `package-lock.json`.
