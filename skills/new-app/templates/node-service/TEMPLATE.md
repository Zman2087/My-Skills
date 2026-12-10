summary: TypeScript notes HTTP service on Node 24: Fastify 5, zod, pino, pg, vitest + Testcontainers
lang-skill: lang-typescript

# node-service

The shared "notes" example service (see `references/template-spec.md`) in TypeScript on Node.js 24 LTS.

## What's inside
- `src/config.ts`: env config validated with zod at startup (fails fast listing every problem).
- `src/http/`: Fastify app factory (`buildApp`), routes, zod edge validation (`schemas.ts`) mapped to 422 problem+json, RFC 9457 problems, pino logger with the contract's field names.
- `src/notes/`: domain types and business rules, `NotesService`, the `NotesRepository` interface, opaque cursors, UUIDv7, and an in-memory fake (`testing/`) for tests.
- `src/postgres/`: `pg` pool (5s statement timeout), the repository (parameterised SQL only) and a small migration runner for `migrations/*.up.sql` / `.down.sql` (advisory lock, `schema_migrations` table, one transaction per file).
- `src/main.ts` wires everything; `src/migrate.ts` is the `make migrate` CLI (also shipped in the image).
- Tests: service (fake repo), HTTP (every endpoint via `app.inject`), config, and the Postgres repository via Testcontainers (skipped with a message when Docker is unavailable). Coverage gate 80% on `src/http` + `src/notes`.

## Stack and versions (checked 2026-12)
| Piece | Version |
|---|---|
| Node.js | 24 LTS (`.nvmrc`, `engines >=24`; runs TypeScript directly in dev via type stripping) |
| TypeScript | 6.0.3 (typescript-eslint 8.75 supports `<6.1`; TS 7 is not yet supported by typescript-eslint) |
| fastify | 5.12.8 |
| zod | 4.6.7 |
| pino | 10.4.0 |
| pg | 8.23.1 |
| vitest / @vitest/coverage-v8 | 5.1.2 |
| testcontainers / @testcontainers/postgresql | 12.2.2 |
| eslint / @eslint/js | 9.39.5 (eslint 10 is out, but the shared plugin set targets 9) |
| typescript-eslint | 8.75.0 (`strictTypeChecked` + `stylisticTypeChecked`) |
| eslint-plugin-security | 4.2.1 |
| prettier | 3.10.2 |
| Images | build `node:24.24.0-trixie-slim`, run `gcr.io/distroless/nodejs24-debian13:nonroot`, db `postgres:17-alpine` |
| Actions (pinned to commit SHAs) | checkout v7.0.1, setup-node v7.2.0, anchore/sbom-action v0.24.4, aquasecurity/trivy-action v0.36.0 |

## Choices
- **No build step in dev:** source uses `.ts` import specifiers with `erasableSyntaxOnly`, so Node runs `src/main.ts` directly (`make run`), and `tsc` (`rewriteRelativeImportExtensions`) emits `dist/` for the image.
- **Migrations:** a 100-line runner instead of node-pg-migrate, because the contract's `NNNN_name.up.sql`/`.down.sql` pairs don't match node-pg-migrate's file format.
- **Timestamps are set by the service at millisecond precision**, so `(created_at, id)` cursors round-trip exactly through JavaScript `Date`.
- **`.npmrc` sets `ignore-scripts=true`** (no dependency install scripts run) and `save-exact=true`.
- **Distroless Debian 13**: the Debian 12 `nodejs24` image still ships an older Node 24 patch release; Debian 13 tracks the current one.
- **Scanner config:** `trivy.yaml` skips `node_modules` (third-party sample Dockerfiles); `osv-scanner.toml` ignores four moderate, dev-only glob/minimatch advisories pulled in by Testcontainers, each with a reason and an expiry date.
