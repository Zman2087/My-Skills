# {{APP_NAME}}: notes for coding agents

This repo follows the My-Skills engineering contract (`eng-standards`). Load `eng-standards`, `secure-code` and `{{LANG_SKILL}}` before changing code.

- **What it is:** an MCP server that lets AI assistants use the notes HTTP API. It has no database of its own.
- **Commands:** `make setup`, `make run`, `make inspect`, `make check` (must pass before you finish), `make scan`, `make upgrade`.
- **Layers:** `mcp/` (tools, resource, prompt, HTTP transport) → `NotesApi` interface in `notes/domain.ts` → `HttpNotesApi`. `main.ts` only wires.
- **stdout is the protocol** on stdio: never `console.log`; use the logger (JSON to stderr).
- **Tools:** every tool has a title, a description written for a model, zod input and output schemas, correct annotations, bounded output, and returns `isError: true` results for expected failures. See README → "Adding a tool".
- **Config:** env vars only, documented in `.env.example`. Never commit `.env` or secrets; never log tokens.
- **Every change ends with:** tests, `make check`, a security review (`/security-review` in Claude Code, or the `secure-code` checklist + `make scan`), CHANGELOG entry, Conventional Commit on a branch.

## Project facts
<!-- Keep this short and current: domain terms, external services, gotchas. -->
