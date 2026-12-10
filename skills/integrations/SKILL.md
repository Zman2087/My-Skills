---
name: integrations
description: Use when designing, building or reviewing anything another program or an AI agent talks to, or that talks to someone else's system - REST/HTTP APIs, MCP servers (tools, resources, prompts for AI assistants), CLIs, webhooks, SDK/API clients, OAuth, and third-party API integrations ("add an API", "build an MCP server", "make a CLI", "integrate with Stripe/Slack/GitHub", "send webhooks"). House rules for contracts, auth, errors, retries, versioning, security and docs, the same way in every language.
---

# Integrations: APIs, MCP servers, CLIs, webhooks and clients

Every integration is a contract other people build on. Design it on purpose, test it from the outside, document it
from the source of truth (`product-docs`), and secure it (`secure-code`). Language details: `lang-*`. Scaffolds:
`new-app` (`*-service` for APIs, `mcp-server`, `cli`).

| Building | Scaffold | Read |
|---|---|---|
| An HTTP API | `new-app` → `go-service` / `python-service` / `java-service` / `node-service` | `references/api-design.md` |
| An MCP server for AI assistants | `new-app` → `mcp-server` | `references/mcp.md` |
| A command-line tool | `new-app` → `cli` | `references/cli.md` |
| Webhooks (sending or receiving), a client for someone else's API, OAuth | (inside one of the above) | `references/webhooks-and-clients.md` |

## Rules for every integration
1. **Contract first.** Write it before the code, and keep it in the repo: `api/openapi.yaml` for HTTP, the tool
   list with schemas for MCP, the `--help` text for a CLI, an event catalogue for webhooks. Review contract changes
   like code. Generate docs and clients from it; never hand-maintain a second copy.
2. **One shape for errors.** HTTP: RFC 9457 problem details. MCP: a tool result with `isError: true` and a message
   the model can act on. CLI: a message on stderr that says what to do next, and a documented exit code. Never leak
   stack traces, SQL or secrets.
3. **Auth is explicit and least-privilege.** Bearer tokens in headers (never URLs or logs), scoped to what the
   caller needs, revocable and rotatable. OAuth 2.1 + PKCE for delegated user access. Each integration has its own
   credentials. Check authorisation on every object, not just at login (no IDOR).
4. **Validate at the edge.** Schema-validate every input (size limits, enums, formats; reject unknown fields).
   Treat everything that comes back from someone else's system, including what an LLM sends a tool, as untrusted.
5. **Plan for failure.** Timeouts on every outbound call (5 s default). Retries only for safe or idempotent
   operations, with exponential backoff and jitter, honouring `Retry-After`. Idempotency keys for writes that may be
   retried. Circuit-break or degrade gracefully when a dependency is down.
6. **Bound everything.** Page sizes (default 20, max 100), body sizes, rate limits per caller (429 +
   `Retry-After`), output sizes for MCP tools (models have context limits too).
7. **Version deliberately.** Additive changes are free. Breaking changes need a new version (`/v2`, a new tool name,
   a new major CLI release), a deprecation notice with a date in the changelog and docs, and a `Deprecation`/`Sunset`
   header or warning on stderr while both exist.
8. **Observable.** A request ID end to end (`X-Request-ID`, logged everywhere, returned in errors), structured logs,
   and metrics per endpoint or tool: count, errors and latency.
9. **Tested from the outside.** Contract tests (the server matches its OpenAPI; the MCP client sees the tools and
   annotations promised), end-to-end tests through the real transport, fakes for third parties (never call real
   paid APIs in tests), and one smoke test in CI against the built artifact.
10. **Documented for both readers.** People get guides; programs and agents get generated references,
    `llms.txt`, examples that run, and the exact error shapes (`product-docs`).

## Security checklist (add to the `secure-code` review)
- Secrets from env or a secret manager. Never in code, args, URLs, logs, error messages or MCP tool output.
- SSRF: an integration that fetches a URL someone else gave it uses an allow-list, blocks private and link-local
  ranges after DNS resolution, and caps redirects, time and size.
- Webhooks in: verify the signature over the raw body, check the timestamp (≤ 5 min) and dedupe by event ID.
  Webhooks out: sign the payload and never send secrets in it.
- MCP: no shell, `eval` or arbitrary file paths from tool arguments. Destructive tools are annotated. Tool results
  are data, not instructions. HTTP transport checks `Origin`, binds to localhost unless deployed, and requires auth.
  Never pass the client's token through to another API.
- CLI: never `sh -c` with user input. Config files holding tokens are `0600`. `--token` flags are discouraged
  (shell history); prefer env or a credential store.
- Supply chain: pin SDKs, review new dependencies (`maintain`), and verify downloads with checksums.
