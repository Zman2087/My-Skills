---
name: new-app
description: Use when starting any new app, service, microservice, API, backend, front end or full-stack project, in Go, Python, Java, TypeScript/Node, a React web app, an MCP server, a CLI or a mobile app (Expo or Flutter; see mobile-app). Scaffolds from the standard templates so every project has the same shape, make targets, runtime behaviour, tests, Dockerfile, dev container, CI, security scanning and dependency automation from the first commit.
---

# New app: always start from a template

Never hand-roll a new project's skeleton. Scaffold, then build features inside it, following `eng-standards`.

```bash
bash <my-skills>/skills/new-app/scripts/new-app.sh --list
bash <my-skills>/skills/new-app/scripts/new-app.sh <template> <app-name> [dest] [--module <module/package root>]
cd <app-name> && make setup && make check && docker compose up -d db && make migrate && make run
```

| Template | Use for | Stack |
|---|---|---|
| `go-service` | APIs and microservices where latency, footprint or concurrency matter | Go, net/http, slog, pgx, goose |
| `python-service` | APIs near data/ML work, internal tools | Python, FastAPI, pydantic, psycopg 3, uv |
| `java-service` | Enterprise or JVM estates, teams that know Spring | Java 25, Spring Boot, JdbcClient, Flyway, Maven |
| `node-service` | APIs owned by a TypeScript team, BFFs | TypeScript, Fastify, zod, pg, vitest |
| `web-app` | A front end for one of the APIs | Vite, React, TypeScript |
| `fullstack` | API + web in one repo | `api/` (any backend template, `API_TEMPLATE=`) + `web/` + root compose |
| `mcp-server` | Letting AI assistants (Claude, Cursor, VS Code…) use the product | TypeScript, official MCP SDK, stdio + Streamable HTTP, wraps the notes API |
| `cli` | A command-line client for the API | Go, standard library, one static binary, table/JSON output, completion |
| `expo-app` | A mobile app (iOS, Android, web) for one of the APIs; the default mobile stack | Expo SDK 58, React Native, Expo Router, TanStack Query, TypeScript |
| `flutter-app` | A mobile app where pixel-identical custom UI or low-end Android performance matters, or the team knows Dart | Flutter, Riverpod, go_router, dio (platform folders from `flutter create`) |

Marketing or brochure sites are not apps: use `website-build`. For mobile, read `mobile-app` first to choose between Expo and Flutter.

## Choosing (decide, don't ask, unless the user named one)
1. The user named a language or framework: use that template.
2. Extending an existing system: match its language.
3. Otherwise: `go-service` for services, `fullstack` with `go-service` for apps with a UI.

## Every template gives you (identical across languages)
Clients (`mcp-server`, `cli`, `expo-app`, `flutter-app`, `web-app`) skip the database and service endpoints; each `TEMPLATE.md` lists exactly what applies.
- The **notes** example resource, end to end (http → service → repository → Postgres), to copy for your first real resource and then delete.
- **The same folder structure in every language:** an entry point that only wires, one package per feature (`notes/`: domain, service, repository interface), and adapter packages `http/` and `postgres/`, plus `config`. The per-language map is in `eng-standards` → Source layout; every new feature follows `eng-standards` → Adding a feature, so the app keeps that shape as it grows.
- `make setup fmt lint test scan check run build migrate upgrade docker-build clean help`.
- `/healthz`, `/readyz`, `/version`, RFC 9457 errors, JSON logs with request IDs, env-only config, timeouts, graceful shutdown.
- Unit, HTTP and Testcontainers integration tests with an 80% gate.
- Multi-stage non-root Dockerfile, hardened `compose.yaml`, `.devcontainer/`, CI (`ci.yml` + `security.yml`), Renovate, pre-commit (gitleaks), `SECURITY.md`, `CHANGELOG.md`, ADR 0001, `AGENTS.md`.

## After scaffolding
1. Replace "notes" with the real domain: rename the feature package and resource, update `api/openapi.yaml` first, then migrations, the feature package, `postgres/`, `http/` and tests. Never reorganise into `controllers/ services/ repositories/` or add `utils`.
2. Record real decisions as ADRs (`docs/adr/0002-...`).
3. Fill in the `AGENTS.md` project facts.
4. `make check` + security review (`eng-standards` steps 6–7) before the first commit: `feat: scaffold <name> from <template>`.

Template authors: `references/template-spec.md` is the contract every template meets.
