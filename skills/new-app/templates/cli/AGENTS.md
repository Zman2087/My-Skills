# {{APP_NAME}}: notes for coding agents

This repo follows the My-Skills engineering contract (`eng-standards`). Load `eng-standards`, `secure-code` and `{{LANG_SKILL}}` before changing code.

- **What it is:** a command-line client for the notes HTTP API. No server, no database, no migrations.
- **Commands:** `make setup`, `make run ARGS="list"`, `make check` (must pass before you finish), `make scan`, `make build`, `make dist`, `make upgrade`.
- **Layers:** `cmd/` wiring only → `internal/cli` (flags, commands, output) → `internal/notes` (types, rules, `Client` interface) ← `internal/api` (HTTP adapter). `internal/cli` never imports `internal/api`; `main` connects them.
- **CLI rules (clig.dev):** data on stdout, messages and errors on stderr; exit codes 0 ok, 1 error, 2 usage, 4 not found, 130 interrupted; every command has `--help` with examples; JSON output is one document with the API's field names; destructive commands confirm on a TTY and need `--yes` otherwise.
- **Standard library only** for the CLI (`flag`, `net/http`, `text/tabwriter`). Adding a dependency needs a reason in an ADR.
- **Secrets:** the token comes from `<APP>_TOKEN` or the 0600 config file, never from a flag, and is never printed or logged. Never commit `.env`.
- **Help and table output** are golden files in `internal/cli/testdata/`; after an intended change run `go test ./internal/cli -update` and review the diff.
- **Every change ends with:** tests, `make check`, a security review (`/security-review` in Claude Code, or the `secure-code` checklist + `make scan`), CHANGELOG entry, Conventional Commit on a branch.

## Project facts
<!-- Keep this short and current: domain terms, external services, gotchas. -->
