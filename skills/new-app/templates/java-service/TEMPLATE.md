summary: Java 25 + Spring Boot 4 (WebMVC, JdbcClient, Flyway), Maven wrapper, Testcontainers
lang-skill: lang-java

# java-service

The "notes" example service from `references/template-spec.md`, in Java.

## Scaffold
```bash
bash skills/new-app/scripts/new-app.sh java-service my-app --module com.yourorg.myapp
```
Pass `--module` with a **reverse-DNS Maven groupId** (`com.yourorg.myapp`). The scaffolder's default (`github.com/your-org/<name>`) is a Go module path and is not a valid Java groupId style.

`{{MODULE}}` is used **only** for the Maven `groupId`. Java packages can't contain hyphens and directory names can't hold dots, so the code lives in a fixed package: `com.example.{{APP_SNAKE}}` (`src/main/java/com/example/__APP_SNAKE__/`). Rename the package with your IDE's refactoring if you want it to match the groupId.

## What's inside
- `Application` (entry point; `java -jar app.jar migrate` runs migrations and exits), `config/` (env config validated at start-up, Hikari pool, Tomcat timeouts, JSON log formatter), `notes/` (the feature: rules, `NotesRepository` interface, UUIDv7, cursor), `http/` (controllers, filters, problem mapping, `ReadinessProbe`), `postgres/` (JdbcClient SQL, DB readiness). Same shape as the Go, Python and Node templates: one package per feature, plus `http/` and `postgres/` adapters.
- Filters in spec order: request ID → access log → recovery → security headers → 1 MiB body limit.
- Tests: service unit tests with an in-memory fake, MockMvc HTTP tests through the full filter chain, a Testcontainers repository test (`@Testcontainers(disabledWithoutDocker = true)`: reported as skipped without Docker), config tests. JaCoCo gates 80% line coverage on the `service` and `http` packages.

## Stack and versions (checked 2026-12-10)
| Piece | Version |
|---|---|
| Java | 25 (LTS), Temurin 25.0.4.1 |
| Spring Boot | 4.2.0 (Spring Framework 7.1.0, Jackson 3.1, Tomcat, JUnit 6.1) |
| Maven / wrapper | 3.9.16 / maven-wrapper 3.3.4 (`only-script`, committed `mvnw`, `mvnw.cmd`) |
| Flyway | 12.11.0 (managed by Boot), `flyway-database-postgresql` |
| PostgreSQL JDBC | 42.7.14 (managed by Boot) |
| Testcontainers | 2.0.5 (`testcontainers-postgresql`, `testcontainers-junit-jupiter`) |
| JaCoCo | 0.8.16 |
| Spotless / palantir-java-format | 3.12.0 / 2.103.0 |
| SpotBugs plugin / find-sec-bugs | 4.10.5.0 / 1.14.0 (profile `security`) |
| Images | build `eclipse-temurin:25.0.4.1_1-jdk-noble`, runtime `gcr.io/distroless/java25-debian13:nonroot`, db `postgres:17-alpine`, Maven-in-Docker fallback `maven:3.9.16-eclipse-temurin-25` |

## Choices and deviations from the spec
- **No local JDK needed.** The Makefile uses `./mvnw` when `java -version` works, otherwise runs it in `maven:3.9.16-eclipse-temurin-25` with `~/.m2` in a named volume, the Docker socket mounted and `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal`, so the Testcontainers test still runs. `make run`/`make migrate` rewrite `localhost` in `DATABASE_URL` to `host.docker.internal`. On Linux the fallback writes `target/` as root, so install a JDK there.
- **Migrations:** files keep the spec names (`migrations/0001_create_notes.up.sql`). Flyway is configured with an empty prefix, `_` separator and `.up.sql` suffix; Maven packages `migrations/` as `classpath:db/migration`, so the jar (and image) carries them. `.down.sql` is ignored by Flyway (forward-only) and kept for manual local rollback. Flyway's history table is `flyway_schema_history`.
- **Migrations never run on start-up:** `make migrate` runs the app in `migrate` mode (non-web Spring context, same config and logging). In deployments run the image with the argument `migrate` as a job.
- **Health endpoints are plain controllers** so they behave exactly like the other templates; Spring Boot Actuator is not included (nothing extra is exposed). Add it if you want Micrometer metrics, and keep its endpoints off the public port.
- **Logs:** a custom `StructuredLogFormatter` emits exactly `ts`, `level` (lower case), `msg`, then `logger`, MDC (`request_id`) and SLF4J key/values (`method`, `path`, `status`, `duration_ms`), plus `stack_trace` on errors. Spring's built-in `ecs`/`logstash` formats use other field names.
- **Server timeouts:** Tomcat `connection-timeout` 5s (header read), body read 15s (`connectionUploadTimeout`), keep-alive idle 60s. Tomcat has no separate response-write timeout. Graceful shutdown drains for 10s, then the Hikari pool closes. DB `statement_timeout` is 5s (set per connection).
- **Errors:** Spring `ProblemDetail`. A `ResponseBodyAdvice` fills `type` (`about:blank`, which Spring 7 otherwise omits), `title` and `instance` on every problem. Validation is 422 with `type: https://example.com/problems/validation-error` and `errors[]`; `limit` outside 1..100 and an invalid cursor are also 422. A malformed note id is 404.
- **IDs:** UUIDv7 generated in `notes/UuidV7` (the JDK has no v7 generator).
- **Spring Security is not included**: the example has no auth. Add it (deny by default) before exposing anything that isn't public.
- **Maven wrapper checksum:** not pinned. `mvnw` downloads the `.tar.gz` instead of the `.zip` when `unzip` is missing (as in the Maven/Temurin images), so one `distributionSha256Sum` can't cover both; the download is HTTPS from Maven Central.
- `compose.yaml` publishes the db on `127.0.0.1:${DB_PORT:-5432}` and the app on `${PORT:-8080}` (both from `.env`), so several scaffolds can run side by side.
- `.pre-commit-config.yaml` comes from `_common` unchanged (formatting is enforced by `make lint`).
