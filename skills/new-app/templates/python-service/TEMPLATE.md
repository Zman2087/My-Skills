summary: Python 3.14 HTTP service: FastAPI, psycopg 3 + PostgreSQL 17, uv, ruff, mypy --strict
lang-skill: lang-python

# python-service

The "notes" example service from `references/template-spec.md`, in Python.

## What's inside
- `src/{{APP_SNAKE}}/` (directory `src/__APP_SNAKE__/` here): `config.py` (pydantic-settings), `logs.py` (stdlib logging + JSON formatter), `http/` (app factory, routes, schemas, pure-ASGI middleware, problem+json handlers), `notes/` (domain, service, repository protocol), `postgres/` (pool + repository, plain parameterised SQL), `migrate.py` (tracked SQL migration runner), `main.py` (composition root, uvicorn).
- `tests/`: service tests with an in-memory fake, HTTP tests for every endpoint and middleware, entry-point tests, and Postgres integration tests with Testcontainers (skipped when Docker isn't available).
- `migrations/0001_create_notes.{up,down}.sql`, `api/openapi.yaml`, `Dockerfile`, `compose.yaml`, `.github/workflows/ci.yml`, `.devcontainer/devcontainer.json`, `.pre-commit-config.yaml` (the common hooks plus ruff and mypy).
- `uv.lock` is committed with the project name as `{{APP_NAME}}`; after scaffolding, `uv sync --locked` works as is.

## Stack and versions (checked 2026-12)
| Piece | Choice | Version |
|---|---|---|
| Language | CPython (`.python-version`, `requires-python >=3.14`) | 3.14 (3.14.9 local, `python:3.14.11-slim-trixie` image) |
| Package manager | uv (`[project]` + `[dependency-groups] dev`, `uv_build` backend, `exclude-newer = "7 days"`) | 0.13.x (image `ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim`) |
| HTTP | FastAPI / Starlette / uvicorn (plain, h11) | 0.165.0 / 1.10.0 / 0.55.0 |
| Validation, config | pydantic / pydantic-settings | 2.14.4 / 2.16.3 |
| Database | psycopg[binary,pool] / psycopg-pool, PostgreSQL | 3.3.9 / 3.3.3, `postgres:17-alpine` |
| Lint, types | ruff (lint + format), mypy `--strict` + pydantic plugin | 0.17.6, 2.4.1 |
| Tests | pytest, pytest-cov, anyio plugin, httpx2 (Starlette's TestClient), testcontainers | 9.2.0, 7.1.0, 4.16.0, 2.17.0, 4.15.0 |
| Hooks | pre-commit, ruff-pre-commit | 4.7.0, v0.17.6 |
| CI actions | checkout, setup-uv, sbom-action, trivy-action (pinned to commit SHAs) | v7.0.1, v10.4.2, v0.24.4, v0.36.0 |

Versions are the newest releases older than uv's 7-day cooldown at the time of writing; `uv.lock` pins them exactly.

## Choices worth knowing
- **No ORM.** SQL lives in `postgres/notes_repository.py` as literal, parameterised statements. Migrations are plain SQL files run by `migrate.py` (one transaction per file, `schema_migrations` table, advisory lock), not Alembic.
- **IDs** are UUIDv7 from the standard library (`uuid.uuid7()`, new in 3.14), generated in the service.
- **Middleware** is pure ASGI (not `BaseHTTPMiddleware`), in the contract's order. FastAPI's default 422 body is replaced by the problem+json shape; malformed JSON and non-object bodies are 400.
- **Timeouts.** uvicorn has no per-phase read/write timeouts, so the template uses a 15s whole-request deadline (503 problem), a 60s keep-alive idle timeout and a 16 KiB header limit. Put a reverse proxy or load balancer in front for slow-header (slowloris) protection; the 5s read-header timeout from the spec is not enforceable in uvicorn itself.
- **Image:** multi-stage, builder runs as a non-root user, final `python:3.14-slim` (distroless `python3-debian13` ships Debian's Python 3.13, not 3.14), non-root UID 10001, pip removed, `HEALTHCHECK` via the image's Python.
