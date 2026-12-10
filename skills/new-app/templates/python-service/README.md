# {{APP_NAME}}

A small HTTP API for notes, written in Python 3.14 with FastAPI and PostgreSQL. It is built on the shared engineering contract: the same `make` targets, layout, logging, error format and security checks as every other service made from these templates.

- **API:** `GET/POST /v1/notes`, `GET/PATCH/DELETE /v1/notes/{id}`, plus `/healthz`, `/readyz` and `/version`. The contract is in [`api/openapi.yaml`](api/openapi.yaml).
- **Errors:** RFC 9457 `application/problem+json`, with `errors: [{field, message}]` on 422.
- **Logs:** one JSON object per line on stdout, each carrying the request's `X-Request-ID`.

## Quick start

You need [uv](https://docs.astral.sh/uv/) and Docker. uv installs Python 3.14 for you.

```sh
make setup                 # Python 3.14, dependencies, pre-commit hooks
docker compose up -d db    # PostgreSQL 17 on 127.0.0.1:5432
make migrate               # create the tables
make run                   # http://localhost:8080 (Ctrl-C to stop)
```

Try it:

```sh
curl -s localhost:8080/healthz
curl -s localhost:8080/readyz
curl -s localhost:8080/version

# create (201 + Location header)
curl -si -X POST localhost:8080/v1/notes \
  -H 'content-type: application/json' -d '{"title":"Groceries","body":"milk, eggs"}'

# list, newest first; pass next_cursor back as ?cursor= for the next page
curl -s 'localhost:8080/v1/notes?limit=2'
curl -s 'localhost:8080/v1/notes?limit=2&cursor=<next_cursor>'

# get, update (partial), delete
curl -s localhost:8080/v1/notes/<id>
curl -s -X PATCH localhost:8080/v1/notes/<id> -H 'content-type: application/json' -d '{"body":"milk"}'
curl -si -X DELETE localhost:8080/v1/notes/<id>

# errors are problem+json
curl -s localhost:8080/v1/notes/does-not-exist                                   # 404
curl -s -X POST localhost:8080/v1/notes -H 'content-type: application/json' -d '{"title":""}'  # 422
```

Interactive docs are at `http://localhost:8080/docs` when `APP_ENV` is not `prod`.

To run the app in a container as well: `docker compose up --build` (the container listens on 8080; `PORT` in `.env` picks the host port).

## Make targets

| Target | What it does |
|---|---|
| `make setup` | Install Python 3.14 (uv), the locked dependencies and the pre-commit hooks |
| `make fmt` | Format with ruff and apply safe lint fixes |
| `make lint` | `ruff format --check`, `ruff check`, `mypy --strict` |
| `make test` | pytest with coverage; fails under 80% on the `notes` and `http` packages. Repository tests run against a real PostgreSQL via Testcontainers and are skipped (with a message) when Docker isn't available |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, pip-audit, bandit, trivy config |
| `make check` | `lint` + `test` + `scan`, what CI runs |
| `make run` | Run the service with `.env` |
| `make build` | Build the image (`docker-build`) and a wheel in `dist/` |
| `make migrate` | Apply pending migrations (`python -m {{APP_SNAKE}}.migrate up`) |
| `make upgrade` | Upgrade dependencies within the ranges in `pyproject.toml` and the pre-commit hooks |
| `make docker-build` | Build the container image (`IMAGE=name:tag`, default `{{APP_NAME}}:dev`) |
| `make clean` | Remove `.venv`, caches, coverage and build output |
| `make help` | List the targets |

`IMAGE=... bash scripts/security-scan.sh .` also scans a built image with trivy.

## Configuration

Environment variables only, validated at startup (the process exits with a clear message if one is wrong). `.env.example` lists them all with safe local values; `make run` and `make migrate` read `.env`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | HTTP port |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warning` or `error` |
| `APP_ENV` | `dev` | `dev`, `test` or `prod`. `prod` turns off `/docs`, `/redoc` and `/openapi.json`. The image sets `prod` |
| `DATABASE_URL` | *(required)* | `postgresql://user:password@host:5432/db` |
| `VERSION` | `0.0.0-dev` | Reported by `/version` (the image bakes it in from the `VERSION` build arg) |
| `GIT_COMMIT` | `unknown` | Reported by `/version` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | see `.env.example` | Only for the local `db` container in `compose.yaml` |

In the dev container, the database runs on the host: set the host in `DATABASE_URL` to `host.docker.internal`.

## Project layout

```
src/{{APP_SNAKE}}/
  main.py             composition root: config -> pool -> repository -> service -> app; runs uvicorn
  config.py           Settings (pydantic-settings), validated at startup
  logs.py             JSON log formatter, request-ID context
  migrate.py          tracked SQL migration runner (python -m {{APP_SNAKE}}.migrate up|down|status)
  http/               transport: app factory, routes, schemas, middleware, problem+json handlers
  notes/              domain types, business rules (service.py), repository protocol
  postgres/           connection pool and the repository (parameterised SQL, psycopg 3)
migrations/           NNNN_name.up.sql / .down.sql, applied in order, recorded in schema_migrations
tests/                service (fake repo), HTTP (every endpoint), Postgres (Testcontainers)
api/openapi.yaml      the API contract
```

Requests pass through, in order: request ID -> access log -> error recovery (500/timeout problem) -> security headers -> 1 MiB body limit -> route. Handlers call one service method; the service depends only on the `NotesRepository` protocol, so tests swap in an in-memory fake.

Runtime limits: 15s per request, 60s idle keep-alive, 16 KiB of headers, 5s database statement timeout, 2s readiness ping, 10s graceful drain on SIGTERM/SIGINT before the pool closes.

## Database migrations

`make migrate` applies every pending `migrations/NNNN_*.up.sql` in its own transaction under an advisory lock. `python -m {{APP_SNAKE}}.migrate down` reverts the latest one; `status` lists them. In production, run migrations as a separate step before the new version starts: `docker run --rm -e DATABASE_URL=... <image> python -m {{APP_SNAKE}}.migrate up`. Treat applied migrations as immutable: add a new file instead of editing one.

## Security and maintenance

- Report vulnerabilities as described in [`SECURITY.md`](SECURITY.md).
- `make check` runs the security scan locally; [`.github/workflows/security.yml`](.github/workflows/security.yml) runs it on every push, PR and nightly, and [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs lint and tests, builds the image, writes an SBOM and fails on fixable HIGH/CRITICAL image vulnerabilities.
- [`renovate.json`](renovate.json) keeps dependencies, base images, pre-commit hooks and GitHub Actions current. `uv` ignores releases younger than 7 days (`exclude-newer` in `pyproject.toml`).
- The image runs as a non-root user without pip, with the code read-only; `compose.yaml` adds a read-only root filesystem, drops all capabilities and sets `no-new-privileges`.
- Change `PROBLEM_BASE` in `src/{{APP_SNAKE}}/http/problems.py` from `https://example.com/problems/` to a URL you own.
