summary: Go 1.26 notes service: net/http routing, slog, pgx, goose, Testcontainers, distroless
lang-skill: lang-go

# go-service

The reference "notes" service (see `references/template-spec.md`) in Go, standard library first.

```sh
bash skills/new-app/scripts/new-app.sh go-service my-service ./my-service --module github.com/your-org/my-service
```

`--module` sets the Go module path (default `github.com/your-org/<app-name>`).

## What's inside
- `cmd/__APP_SNAKE__/main.go`: config, wiring, HTTP server with timeouts, graceful shutdown, `migrate [up|down|status]` subcommand (the cmd directory is snake_case because the scaffolder only renames `__APP_SNAKE__` in paths; the binary is still named `{{APP_NAME}}`).
- `internal/config` (env validation), `internal/logging` (slog JSON + request ID), `internal/http` (package `httpapi`: handlers, middleware, problem+json), `internal/notes` (domain, service, repository interface, in-memory fake in `notestest`), `internal/postgres` (pgx repository, goose runner).
- `migrations/` with `.up.sql`/`.down.sql` pairs, embedded via `embed.FS`; joined into goose's single-file format in memory.
- Tests: service (fake repo), HTTP (every endpoint, problem shapes, headers, request ID, panic recovery), repository + migrations via Testcontainers (skipped without Docker). Coverage gate 80% on `internal/notes` + `internal/http` (`scripts/coverage-gate.sh`).
- Dev tools pinned in a separate `tools/go.mod` (Go 1.24+ `tool` directive) and run with `go tool -modfile=tools/go.mod`, so nothing is installed globally and the tools' large dependency graph stays out of the app's `go.sum` (and out of govulncheck/osv results for the app). `tools/doc.go` is an empty package so the shared scan script, which runs govulncheck/gosec on every Go module with `./...`, has something to match there.
- `.golangci.yml` (v2): standard set + gosec, bodyclose, noctx, sqlclosecheck, errorlint, revive, misspell, unconvert; formatters gofmt + goimports.
- `.pre-commit-config.yaml` replaces the common one: all common hooks plus `golangci-lint fmt` and `go mod tidy`.

## Versions (checked 2026-12-10)
| Component | Version |
|---|---|
| Go | 1.26.12 (`go` directive; older local Go 1.21+ installs download it automatically via GOTOOLCHAIN=auto) |
| github.com/jackc/pgx/v5 | v5.13.0 |
| github.com/pressly/goose/v3 | v3.30.2 |
| github.com/google/uuid | v1.6.0 (UUIDv7 via `NewV7`) |
| github.com/testcontainers/testcontainers-go (+ modules/postgres) | v0.45.0 |
| golangci-lint | v2.16.0 (tool) |
| golang.org/x/vuln (govulncheck) | v1.10.0 (tool) |
| Build image | `golang:1.26.12-trixie` |
| Runtime image | `gcr.io/distroless/static-debian12:nonroot` |
| Database | `postgres:17-alpine` |
| Dev container | `mcr.microsoft.com/devcontainers/go:1.26` |
| Actions (pinned to commit SHAs) | actions/checkout v7.0.1, actions/setup-go v7.1.0, anchore/sbom-action v0.24.4, aquasecurity/trivy-action v0.36.0 |

## Notes
- No web framework: Go 1.22+ `ServeMux` patterns (`GET /v1/notes/{id}`). Unmatched routes are rendered as problem+json 404/405 (405 keeps the `Allow` header).
- Malformed IDs return 404 (an invalid UUID cannot name a note). Unknown JSON fields are 400; wrongly typed fields are 422 with a field error.
- `make scan` is the shared scan script, which already runs govulncheck and gosec for Go repos.
