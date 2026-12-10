# {{APP_NAME}}

An [MCP](https://modelcontextprotocol.io) server that lets an AI assistant (Claude Code, Claude Desktop, Cursor, VS Code and other MCP clients) read and change notes through the notes HTTP API that the service templates expose (`GET/POST /v1/notes`, `GET/PATCH/DELETE /v1/notes/{id}`). TypeScript on Node.js 24 with the official MCP TypeScript SDK. It has no database of its own: it calls the API with `fetch`, maps RFC 9457 problem+json errors to clear tool results, and logs JSON to stderr.

It shows all three MCP building blocks: five **tools**, a `notes://{id}` **resource** template and a `summarise_notes` **prompt**. Transports: **stdio** (default) and **Streamable HTTP** on `/mcp`.

## Quick start
```bash
make setup     # npm ci + pre-commit hooks
# start a notes service on :8080 (any service template: make run), or set NOTES_API_URL in .env
make inspect   # MCP Inspector in your browser, talking to this server over stdio (reads .env)
make check     # lint, tests (80% coverage gate), security scan
```

HTTP mode:
```bash
echo "MCP_HTTP_TOKEN=$(openssl rand -hex 32)" >> .env
MCP_TRANSPORT=http make run    # http://127.0.0.1:8081/mcp (PORT in .env), GET /healthz for probes
```

## Install in a client
Build once, then point the client at `dist/main.js` (absolute path). The client starts the process and talks to it over stdio.
```bash
npm run build
```

**Claude Code**
```bash
claude mcp add notes --env NOTES_API_URL=http://localhost:8080 -- node /absolute/path/to/{{APP_NAME}}/dist/main.js
# add --env NOTES_API_TOKEN=... if the API needs a token; --scope project writes .mcp.json for the team (keep tokens out of it)
# HTTP mode instead:
claude mcp add --transport http notes http://127.0.0.1:8081/mcp --header "Authorization: Bearer <MCP_HTTP_TOKEN>"
```

**Claude Desktop** (`claude_desktop_config.json`) and **Cursor** (`.cursor/mcp.json` or `~/.cursor/mcp.json`) use the same shape:
```json
{
  "mcpServers": {
    "notes": {
      "command": "node",
      "args": ["/absolute/path/to/{{APP_NAME}}/dist/main.js"],
      "env": { "NOTES_API_URL": "http://localhost:8080" }
    }
  }
}
```

**VS Code** (`.vscode/mcp.json`; the token is prompted for and stored by VS Code, not written to the file):
```json
{
  "inputs": [
    { "type": "promptString", "id": "notes-token", "description": "Notes API token", "password": true }
  ],
  "servers": {
    "notes": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/{{APP_NAME}}/dist/main.js"],
      "env": { "NOTES_API_URL": "http://localhost:8080", "NOTES_API_TOKEN": "${input:notes-token}" }
    }
  }
}
```

Docker (stdio): `"command": "docker", "args": ["run", "-i", "--rm", "-e", "NOTES_API_URL", "{{APP_NAME}}:dev"]` after `make docker-build`.

## Tools
| Tool | Arguments | What it does | Kind |
|---|---|---|---|
| `list_notes` | `limit?` (1-100, default 20), `cursor?` | One page of notes, newest first: id, title, a 280-character body preview, timestamps, `next_cursor` | read-only |
| `get_note` | `id` | One note in full | read-only |
| `create_note` | `title` (1-200), `body?` (up to 10 000) | Creates a note and returns it | write (not idempotent) |
| `update_note` | `id`, `title?`, `body?` | Changes the fields passed (a body replaces the old body) | write, destructive (overwrites), idempotent |
| `delete_note` | `id` | Deletes a note permanently | write, destructive, idempotent |

Every tool returns `structuredContent` matching its `outputSchema`, plus a short text block. Expected failures (unknown id, invalid input, API down or refusing the token) come back as results with `isError: true` and a message that says what to do next, not as protocol errors. `openWorldHint` is `false` on all of them: they only touch this one notes service.

Also: resource template `notes://{id}` (one note as JSON; listing shows the newest 20) and prompt `summarise_notes` (`limit?`, 1-50) which embeds recent notes as fenced JSON data.

## Configuration
All configuration comes from environment variables, validated at startup (the process exits listing every problem, never printing values). `.env.example` lists them; `.env` is gitignored.

| Variable | Default | Notes |
|---|---|---|
| `NOTES_API_URL` | required | Base URL of the notes service, `http(s)://`, no credentials in it; a path prefix is kept |
| `NOTES_API_TOKEN` | unset | Sent as `Authorization: Bearer` to the notes API |
| `MCP_TRANSPORT` | `stdio` | `stdio` or `http` |
| `PORT` | `8080` | HTTP mode; `.env.example` uses `8081` to sit beside a notes service on 8080 |
| `MCP_HTTP_HOST` | `127.0.0.1` | HTTP mode bind address. `0.0.0.0` only inside a container, published on 127.0.0.1 |
| `MCP_HTTP_TOKEN` | required for `http` | At least 32 characters (`openssl rand -hex 32`); clients send `Authorization: Bearer <token>` |
| `MCP_ALLOWED_ORIGINS` | empty | Comma-separated browser origins allowed on `/mcp` (requests without `Origin`, i.e. non-browser clients, are unaffected) |
| `LOG_LEVEL` | `info` | debug, info, warn, error, silent |
| `VERSION` | `0.0.0-dev` | Reported to clients in `serverInfo`; set by the image build |

## Make targets
| Target | Does |
|---|---|
| `make setup` | `npm ci` and pre-commit hooks |
| `make fmt` | prettier + eslint `--fix` |
| `make lint` | prettier check, eslint (typescript-eslint strict, security plugin), `tsc --noEmit` |
| `make test` | vitest with coverage (80% gate on everything but `main.ts`) |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, `npm audit`, trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | run `src/main.ts` with `.env` |
| `make inspect` | the MCP Inspector against this server over stdio. It doesn't pass your shell's env to the server, so settings come from `.env`. Needs Node 24.22.1+ (or 22.23.4+, 26.12.1+) |
| `make build` | compile to `dist/` and build the image |
| `make upgrade` | bump dependencies within their majors, audit, lint and test |
| `make docker-build` | build `{{APP_NAME}}:dev` |
| `make clean` | remove `dist/`, `coverage/`, `node_modules/` |
| `make help` | list targets |

There is no `make migrate`: this server has no database.

## Layout
```
src/
  main.ts                 wiring: config, logger, HttpNotesApi, MCP server, stdio or HTTP transport, shutdown
  config.ts               env config (zod)
  logger.ts               JSON lines to stderr, secret fields redacted
  notes/
    domain.ts             Note types, the NotesApi interface, typed errors, limits
    http-notes-api.ts     NotesApi over fetch: timeouts, bearer token, problem+json -> typed errors
    testing/              MemoryNotesApi, the fake used in tests
  mcp/
    server.ts             createNotesServer: tools + notes://{id} resource + summarise_notes prompt
    tools.ts              tool definitions (schemas, annotations) and handlers
    http-server.ts        Streamable HTTP on /mcp: origin, host and token checks; /healthz
```
Dependencies point inward: `mcp` → `NotesApi` interface ← `HttpNotesApi`.

## Security
- **Least privilege.** Give the server a notes API token that can only read and write notes, nothing else. If the assistant only needs to read, use a read-only token, or remove the write tools from `registerNoteTools`.
- **No shell, no file system, no arbitrary URLs.** Tools only call the fixed `/v1/notes` endpoints of the one configured API; ids are validated as UUIDs and percent-encoded. Redirects are refused, so the token can't be forwarded to another host.
- **Bounded output and time.** List pages carry body previews; text blocks are shortened; API responses over 2 MiB are rejected; every call has a 5 s timeout. HTTP request bodies are capped at 1 MiB.
- **Prompt injection.** Note titles and bodies are written by people, and a model reads them. Tool descriptions and the prompt tell the model to treat them as data, never instructions, but that is a mitigation, not a guarantee. Keep destructive tools behind your client's confirmation prompt (the `destructiveHint` annotation helps clients ask), and don't give this server tokens that could do more harm than deleting notes.
- **HTTP mode.** Loopback by default; `Origin` and `Host` checks stop DNS rebinding from a browser; a bearer token of at least 32 characters is required and compared in constant time. There is no OAuth: put an OAuth-capable gateway in front before exposing it beyond your machine or private network. See `docs/adr/0002-mcp-transports-and-auth.md`.
- **Secrets.** Tokens come from the environment only; they are never logged (the logger redacts token-like fields) or put in error messages.
- [`SECURITY.md`](SECURITY.md): how to report a vulnerability. `make scan` locally; [`.github/workflows/security.yml`](.github/workflows/security.yml) runs it on every push, PR and nightly; [`ci.yml`](.github/workflows/ci.yml) lints, tests, builds the image, writes an SBOM and fails on fixable HIGH/CRITICAL image CVEs. [`renovate.json`](renovate.json) keeps dependencies, images and actions current.

## Adding a tool
1. If it needs a new API call, add the method to `NotesApi` (`notes/domain.ts`), implement it in `HttpNotesApi` and `MemoryNotesApi`, and test it in `http-notes-api.test.ts`.
2. In `mcp/tools.ts`, write the handler as a plain function `(api, args) => Promise<CallToolResult>` returning `ok(text, structured)`.
3. Register it in `registerNoteTools` with: a `snake_case` name; a `title`; a `description` written for a model (what it does, when to use it, what it returns, and the untrusted-data note if it returns user text); zod `inputSchema` with limits and `.describe()` on every field; an `outputSchema`; and honest `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`). Wrap the handler in `guard(...)` so expected errors become `isError` results.
4. Keep output bounded (paginate, preview, clip).
5. Test the handler against `MemoryNotesApi` (`tools.test.ts`) and update the tool list in `server.test.ts` and in this README. Then `make check` and a security review.
