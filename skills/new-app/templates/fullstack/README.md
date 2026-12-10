# {{APP_NAME}}

A notes application in one repository: an HTTP API in [`api/`](api/) and a web front end in [`web/`](web/). Each part is a complete project with its own README, Makefile, tests, Dockerfile and `.env`; the root ties them together.

## Quick start
```bash
make setup                  # both parts: dependencies and tooling
docker compose up -d db     # PostgreSQL 17 on 127.0.0.1 (credentials in .env)
make migrate                # the API's migrations
make run                    # API on http://localhost:8080, web on http://localhost:5173
```

Everything in containers, as it will run in production:
```bash
make docker-build
docker compose up -d db && make migrate
docker compose up -d        # web on http://localhost:3000 (nginx proxies /v1 to the API)
```

## Make targets
Every target runs in `api/` then `web/` unless noted. `make -C api <target>` or `make -C web <target>` runs one part.

| Target | Does |
|---|---|
| `make setup` | install dependencies and pre-commit hooks |
| `make fmt` | format |
| `make lint` | format check, linters, type checks |
| `make test` | tests with coverage gates |
| `make scan` | security scan of each part (secrets, SAST, dependency CVEs, container config) |
| `make check` | `lint` + `test` + `scan` in both parts (what CI runs) |
| `make run` | the API and the web dev server together; Ctrl-C stops both |
| `make build` | production artifacts |
| `make migrate` | the API's database migrations |
| `make upgrade` | dependency updates within policy |
| `make docker-build` | `{{APP_NAME}}-api:dev` and `{{APP_NAME}}-web:dev` |
| `make clean` | remove build output |
| `make help` | list targets |

## Configuration
- `.env` (from `.env.example`): compose settings: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, host ports `DB_PORT`, `API_PORT`, `WEB_PORT`, and `API_DATABASE_URL` (the API's database URL inside the compose network). Keep the credentials in step with `api/.env`'s `DATABASE_URL`.
- `api/.env`, `web/.env`: each part's own settings; see their READMEs.
- The browser only ever talks to one origin: in development Vite proxies `/v1` to the API, in containers nginx does. So the API needs no CORS and the web CSP keeps `connect-src 'self'`.

## Layout
```
api/            the notes API (its README lists its stack, endpoints and env vars)
web/            the web front end (React, Vite; nginx in production)
compose.yaml    db + api + web
Makefile        delegates to api/ and web/
.github/        ci.yml (both parts + images), security.yml (scan per part)
docs/adr/       architecture decisions for the whole repo
```

## Security and maintenance
- [`SECURITY.md`](SECURITY.md) explains how to report a vulnerability.
- `make scan` locally; [`security.yml`](.github/workflows/security.yml) runs the scan for each part on every push, PR and nightly; [`ci.yml`](.github/workflows/ci.yml) builds both images, writes SBOMs and fails on fixable HIGH/CRITICAL CVEs.
- [`renovate.json`](renovate.json) updates dependencies, images and actions in both parts.
