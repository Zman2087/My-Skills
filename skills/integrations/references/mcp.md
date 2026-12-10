# Building MCP servers

MCP (Model Context Protocol, modelcontextprotocol.io) lets AI assistants (Claude, Cursor, VS Code, Codex and
others) use your product. A server offers **tools** (actions the model can call), **resources** (data the client
can read by URI) and **prompts** (templates the user picks). Scaffold with `new-app` → `mcp-server` (TypeScript,
the official SDK). It wraps the product's HTTP API, so the API stays the single source of business rules.

## Before you build
- Do you need one? If the product already has a good API and the user's agent can use HTTP or a CLI, a CLI plus
  docs may be enough. Build MCP when you want assistants to discover and use the product safely, without setup code.
- Check the current spec revision and SDK release on modelcontextprotocol.io before you start. The protocol moves,
  so pin the SDK version and let `maintain` upgrade it.

## Designing tools (the part that decides quality)
- **Design for tasks, not endpoints.** One tool per thing a user asks for ("find overdue invoices"), not one per
  REST route. Few, well-named tools beat many: every tool costs context and adds a way to choose wrong.
- **Names:** `verb_noun` in `snake_case` (`list_notes`, `create_invoice`), unique, stable, no product prefix inside
  the server (clients namespace by server). Give each a human `title` too.
- **Descriptions are prompts.** Say what it does, when to use it (and when not to), what it returns, and its limits,
  in two to four sentences. Describe every argument (`.describe()` in zod): its format, an example and the default.
- **Schemas:** strict input schemas (enums, min/max, formats, required). Declare an `outputSchema` and return
  `structuredContent`, plus a short text summary for clients that only show text.
- **Annotations are honest:** `readOnlyHint` for reads, `destructiveHint: true` for anything that deletes or
  overwrites, `idempotentHint` when repeating is safe, and `openWorldHint` when it reaches outside systems. Clients
  use them to decide when to ask the user first.
- **Bounded output:** paginate (`limit`, `cursor`), truncate long text with a note on how to get more, and never
  dump a whole table. Return IDs the next tool takes.
- **Errors the model can fix:** return `isError: true` with a message like "No note with id X. Call list_notes to
  find the id." Reserve protocol errors for broken requests.
- **Long work:** return a job ID and a `get_status` tool, or use progress notifications. Don't block for minutes.
- **Resources** for things worth attaching as context (`notes://{id}`, a schema, a report). **Prompts** for
  repeatable workflows the user starts by name.

## Transports and deployment
- **stdio** for local servers started by the client (`command` + `args` + `env`). Logs go to **stderr** only:
  stdout is the protocol.
- **Streamable HTTP** for remote or shared servers on one endpoint (`/mcp`). Validate the `Origin` header (DNS
  rebinding), bind to `127.0.0.1` unless deployed behind TLS, and require auth. Prefer stateless operation;
  session IDs are not authentication. (The older HTTP+SSE transport is deprecated.)
- Publish as an npm package (`npx -y @scope/server`), a container image or a single binary, with versioned
  releases.

## Auth
- Local stdio: credentials come from env vars the user sets in the client config. Use a scoped token for the
  product's API, never the user's password.
- Remote HTTP: OAuth 2.1 as the MCP authorization spec describes. The server is a protected resource: it publishes
  protected-resource metadata, validates that the audience of each access token is this server, and uses its own
  credentials for downstream APIs. **Never pass a client's token through** to another service (confused deputy).
- Check per-user authorisation inside every tool. The model decides which tool to call, but the server decides
  what this user may do.

## Security (on top of `secure-code`)
- **Prompt injection:** anything a tool returns (web pages, emails, user content) can contain instructions.
  Return it as data, label untrusted content, never follow it on the server, and keep destructive tools behind
  explicit arguments (no "do whatever the document says").
- **Tool poisoning and rug-pulls:** descriptions are part of your security surface, so review changes to them.
  Clients can pin them.
- No shell, `eval` or arbitrary paths. File access is limited to declared roots. Fetching URLs follows the SSRF
  rules. Rate-limit expensive tools.
- Never put secrets in tool results, error messages or logs.

## Testing
- Unit-test handlers against a fake API client.
- End to end with the SDK `Client` over an in-memory transport: `listTools` returns the expected names, schemas
  and annotations, and `callTool` works and fails (`isError`) as documented.
- Manual check with the MCP Inspector (`make inspect`).
- Smoke-test the built artifact in CI: start it, `initialize`, `tools/list`.
- Try it with a real assistant: ask in plain words and check that it picks the right tool. If it doesn't, rewrite
  the description, not the prompt.

## Docs
`product-docs`: the `connect-assistant` page (setup for each client, env vars, a first prompt, token scope) and the
`mcp-tools` page, generated with `scripts/mcp-to-md.mjs` from the running server.
