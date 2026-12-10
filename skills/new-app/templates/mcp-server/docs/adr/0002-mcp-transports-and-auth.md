# 2. MCP transports, auth and tool errors

Date: {{DATE}}

## Status
Accepted

## Context
This server gives AI assistants access to the notes API. Assistants run it in two ways: as a local child process (stdio), or as a network service several clients share. A model reads every tool result, including note text written by other people, and may be tricked by it.

## Decision
- **stdio by default.** The client starts the process; there is no port to protect. Logs go to stderr because stdout carries the protocol.
- **Streamable HTTP, stateless, on `POST /mcp`** when `MCP_TRANSPORT=http`. A fresh MCP server per request, JSON responses, no sessions. Bound to `127.0.0.1` by default.
- **Every HTTP request is checked** for a browser `Origin` (only `MCP_ALLOWED_ORIGINS` pass), a loopback `Host` when bound to loopback (both stop DNS rebinding), and a bearer token (`MCP_HTTP_TOKEN`, at least 32 characters, compared in constant time). No OAuth: this is for local or private-network use. Put it behind a gateway that does OAuth before exposing it more widely.
- **The notes API token is the server's, not the user's.** Least privilege: a token that can only touch notes.
- **Expected failures are tool results with `isError: true`** (not found, validation, API down), so the model can recover. Protocol errors are for bad requests only.
- **Output is bounded:** list pages carry body previews; one note is at most the API's 10 000-character body.

## Consequences
Clients configure a token for HTTP mode. Scaling HTTP mode horizontally is trivial (no session state), but server-to-client notifications and resumable streams are not available; add sessions with an event store if a tool ever needs them.
