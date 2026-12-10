summary: TypeScript MCP server on Node 24 for the notes HTTP API: MCP SDK 1.32, zod, stdio + Streamable HTTP, vitest
lang-skill: lang-typescript

# mcp-server

An MCP server that lets AI assistants use the notes HTTP API every service template exposes (`references/template-spec.md`, `api/openapi.yaml` in the service templates). Same toolchain, config files, Makefile names, Dockerfile style, CI and scanning as `node-service`.

## What's inside
- `src/config.ts`: env config validated with zod (`NOTES_API_URL` required; `MCP_HTTP_TOKEN` required in HTTP mode; values never echoed in errors).
- `src/logger.ts`: JSON lines to **stderr** only (stdout is the protocol on stdio), secret-looking fields redacted.
- `src/notes/`: the `NotesApi` interface, note types, typed errors and limits; `HttpNotesApi` (fetch, `AbortSignal.timeout` 5 s, optional bearer token, `redirect: 'error'`, 2 MiB response cap, problem+json → `NotFoundError` / `ValidationError` / `NotesApiError`); `testing/MemoryNotesApi` fake.
- `src/mcp/`: `createNotesServer` (5 tools, `notes://{id}` resource template, `summarise_notes` prompt), tool definitions and handlers (`tools.ts`), and the Streamable HTTP server (`http-server.ts`: stateless `POST /mcp`, `GET /healthz`, Origin + Host + bearer checks, 1 MiB body cap, contract timeouts).
- `src/main.ts`: wiring only; picks the transport from `MCP_TRANSPORT`; graceful shutdown.
- Tests: tool handlers against the fake, end to end with the SDK `Client` over `InMemoryTransport` (tools + annotations, create → get → list → delete, `isError` on unknown id, resource, prompt), `HttpNotesApi` against a local `node:http` fake (problem+json mapping, timeout, auth header, redirects, size cap), config, logger, and HTTP transport auth/origin/host rejection. Coverage gate 80% on everything except `main.ts` and fakes.
- `docs/adr/0002-mcp-transports-and-auth.md`, and an `AGENTS.md` that replaces the common one (no database layers here).

## Where it differs from the service spec
- **No database, migrations, `make migrate`, `/readyz` or `/version`.** It owns no data; it calls the notes API.
- **`/healthz` exists only in HTTP mode.** stdio has no port; the client watches the process.
- **No `api/openapi.yaml`.** The contract it consumes is the service templates' one; its own interface is the MCP tool list (schemas are served by `tools/list`).
- **No problem+json responses.** MCP speaks JSON-RPC: HTTP-level rejections on `/mcp` (401, 403, 405, 413, 400) carry JSON-RPC error bodies; tool failures are `isError` results.
- **Logs go to stderr**, not stdout.
- **Middleware order** is origin → host → token → method → body size, then the SDK transport; request ID (`X-Request-ID` accepted or generated, echoed) and one JSON access-log line per HTTP request.
- **`compose.yaml`** runs only this server in HTTP mode (no `db`); the notes service runs from its own template.
- **`make inspect`** is an extra target (MCP Inspector). The Makefile has no Docker fallback for a missing Node: `node-service` has none to copy, so `inspect` stops with a clear message instead; use the dev container.

## Stack and versions (checked 2026-12)
| Piece | Version |
|---|---|
| Node.js | 24 LTS (`.nvmrc`, `engines >=24`; runs TypeScript directly in dev via type stripping) |
| @modelcontextprotocol/sdk | 1.32.2 (exact pin) |
| zod | 4.6.7 |
| TypeScript | 6.0.3 |
| vitest / @vitest/coverage-v8 | 5.1.2 |
| eslint / @eslint/js | 9.39.5 |
| typescript-eslint | 8.75.0 (`strictTypeChecked` + `stylisticTypeChecked`) |
| eslint-plugin-security | 4.2.1 |
| prettier | 3.10.2 |
| MCP Inspector (`make inspect`, via npx) | 2.17.0 (2.18.0 is newer than `.npmrc`'s 7-day `min-release-age`) |
| Images | build `node:24.24.0-trixie-slim`, run `gcr.io/distroless/nodejs24-debian13:nonroot` |
| Actions (pinned to commit SHAs) | checkout v7.0.1, setup-node v7.2.0, anchore/sbom-action v0.24.4, aquasecurity/trivy-action v0.36.0 |

## Choices
- **Stateless Streamable HTTP** (a new `McpServer` + transport per request, `enableJsonResponse`): no session store, trivially scalable; no server-initiated notifications, which these tools don't need.
- **Own Origin/Host/token checks on `node:http`** instead of Express middleware: no extra framework, and the checks run before any MCP parsing.
- **Errors as tool results.** Not-found, validation and upstream failures return `isError: true` with a next step for the model; only malformed protocol requests get JSON-RPC errors.
- **Bounded output:** list previews (280 chars), text blocks clipped at 1 000 chars (full body in `structuredContent`), 2 MiB upstream cap.
- **`openWorldHint: false`** on every tool: they touch one known service, not the open web.
- **`.npmrc`** is node-service's (`ignore-scripts`, `save-exact`, 7-day `min-release-age`). The lockfile was seeded from node-service's so shared packages resolve to identical versions.
