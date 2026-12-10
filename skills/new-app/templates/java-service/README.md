# {{APP_NAME}}

A small HTTP service for notes: JSON API under `/v1/notes`, PostgreSQL storage, health and version endpoints. Java 25, Spring Boot 4 (WebMVC, JdbcClient), Flyway, Maven.

## Quick start
```bash
make setup                 # dependencies, pre-commit hooks, .env from .env.example
docker compose up -d db    # PostgreSQL 17 on 127.0.0.1:${DB_PORT:-5432}
make migrate               # apply migrations/
make run                   # http://localhost:8080
```
No JDK? The Makefile notices that `java` doesn't run and does the same work inside the `maven:3.9.16-eclipse-temurin-25` Docker image (Maven cache in the `{{APP_NAME}}-m2` volume). Force it with `make <target> USE_DOCKER=1`.

```bash
curl -s localhost:8080/healthz
curl -s localhost:8080/readyz
curl -s localhost:8080/version
curl -si -X POST localhost:8080/v1/notes -H 'Content-Type: application/json' -d '{"title":"First","body":"Hello"}'
curl -s 'localhost:8080/v1/notes?limit=20'
curl -s 'localhost:8080/v1/notes?limit=20&cursor=<next_cursor>'
curl -s localhost:8080/v1/notes/<id>
curl -s -X PATCH localhost:8080/v1/notes/<id> -H 'Content-Type: application/json' -d '{"title":"Renamed"}'
curl -si -X DELETE localhost:8080/v1/notes/<id>
```
The API contract is [`api/openapi.yaml`](api/openapi.yaml). Errors are RFC 9457 `application/problem+json`; invalid fields return 422 with `errors: [{"field","message"}]`.

## Make targets
| Target | Does |
|---|---|
| `make setup` | create `.env`, download dependencies and compile, install pre-commit hooks |
| `make fmt` | format Java sources (Spotless, palantir-java-format) |
| `make lint` | format check + compile with `-Xlint:all -Werror` |
| `make test` | unit, HTTP and repository tests; JaCoCo report in `target/site/jacoco/`, 80% gate on `service` + `http` |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, SpotBugs + find-sec-bugs (`./mvnw -Psecurity verify`), trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | run the service with `.env` |
| `make build` | `target/app.jar` and the Docker image |
| `make migrate` | apply database migrations with Flyway (`java -jar app.jar migrate` in deployments) |
| `make upgrade` | bump Spring Boot, plugins and dependencies within the current major versions |
| `make docker-build` | build the image (`IMAGE={{APP_NAME}}:dev`) |
| `make clean` | delete `target/` |
| `make help` | list targets |

The repository test starts PostgreSQL with Testcontainers. Without Docker it is reported as skipped, never failed.

## Configuration
All configuration comes from environment variables (validated at start-up; the process exits with a message listing every bad value). `.env.example` lists them.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | HTTP port |
| `LOG_LEVEL` | `info` | `trace`, `debug`, `info`, `warn`, `error` |
| `APP_ENV` | `dev` | `dev`, `test`, `prod` |
| `DATABASE_URL` | required | `postgres://user:password@host:5432/db?sslmode=disable` (percent-encode special characters) |
| `VERSION` | `0.0.0-dev` | reported by `/version` |
| `GIT_COMMIT` | `unknown` | reported by `/version` |
| `DB_PORT` | `5432` | host port `compose.yaml` publishes the database on (match it in `DATABASE_URL`) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | | used by `compose.yaml`'s `db` service only |

## Project layout
```
src/main/java/com/example/{{APP_SNAKE}}/
  Application.java       entry point (serve, or `migrate`)
  config/                env config, connection pool, Tomcat timeouts, JSON log format
  notes/                 the feature: Note, NotesService (rules), NotesRepository (interface), UUIDv7, cursor, errors
  http/                  controllers, DTOs, filters (request id, access log, recovery, security headers, body limit), problem+json, ReadinessProbe
  postgres/              NotesRepository over JdbcClient (parameterised SQL only), readiness ping
src/test/java/...        mirrors main: notes (fake repo), http (MockMvc), postgres (Testcontainers)
migrations/              NNNN_name.up.sql / .down.sql (Flyway applies the .up.sql files)
api/openapi.yaml         API contract
```
Requests are logged as one JSON line each (`ts`, `level`, `msg`, `request_id`, `method`, `path`, `status`, `duration_ms`).

## Running in a container
`make docker-build` builds a distroless, non-root (UID 65532) image. It has no shell, so there is no `HEALTHCHECK`: let your orchestrator probe `/healthz` (liveness) and `/readyz` (readiness). Run migrations with the same image: `docker run --rm -e DATABASE_URL=... {{APP_NAME}}:dev migrate`. `docker compose up --build` runs the app and the database together (read-only root filesystem, all capabilities dropped).

## Security and maintenance
- How to report a vulnerability: [`SECURITY.md`](SECURITY.md).
- Dependencies, the Maven wrapper, base images and GitHub Actions are updated by Renovate ([`renovate.json`](renovate.json)); `make upgrade` does the same by hand.
- CI ([`.github/workflows`](.github/workflows)): `ci.yml` runs `make lint test`, builds the image, writes an SBOM and scans the image with Trivy; `security.yml` runs `scripts/security-scan.sh` on every push, PR and nightly.
- Decisions are recorded in [`docs/adr/`](docs/adr/); changes in [`CHANGELOG.md`](CHANGELOG.md).
