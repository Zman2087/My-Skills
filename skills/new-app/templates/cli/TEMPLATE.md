summary: Go 1.26 command-line client for the notes API: stdlib flag subcommands, typed problem+json errors, golden tests
lang-skill: lang-go

# cli

A command-line client, in Go with the standard library only, for the "notes" HTTP API that every service template exposes (see `references/template-spec.md` and `go-service/api/openapi.yaml`). The binary is named after the app.

```sh
bash skills/new-app/scripts/new-app.sh cli my-cli ./my-cli --module github.com/your-org/my-cli
```

`--module` sets the Go module path (default `github.com/your-org/<app-name>`).

## What's inside
- `cmd/__APP_SNAKE__/main.go`: wiring only. Builds the real environment (stdin/stdout/stderr, TTY detection, `os.Getenv`, `os.UserConfigDir`, the HTTP client) and calls `run(ctx, args, stdin, stdout, stderr) int`; `signal.NotifyContext` turns Ctrl-C into exit 130 (a second Ctrl-C kills). The directory is snake_case because the scaffolder only renames `__APP_SNAKE__`; the binary is still `{{APP_NAME}}`.
- `internal/notes`: the `Note`, `Page`, `Draft`, `Patch` types, client-side validation (same limits as the service), `ValidID`, `ListAll` (follows `next_cursor`, stops on a repeated cursor), sentinel errors and the `Client` interface. No HTTP or terminal imports.
- `internal/api`: the HTTP adapter implementing `notes.Client`: base URL (a path prefix is kept), bearer token, timeouts (whole request, dial, TLS handshake; TLS 1.2+), `User-Agent: <app>/<version>`, a random `X-Request-ID` per request, IDs path-escaped, bounded response reads, RFC 9457 problem+json parsed into `*api.ProblemError` (mapped to `notes.ErrNotFound`/`ErrInvalid`/`ErrUnauthorized`/`ErrServer` with `errors.Is`), network failures as `*api.NetworkError` (`ErrUnreachable`/`ErrTimeout`). `api/apitest` is an in-memory fake of the notes API with deterministic IDs and times.
- `internal/cli`: commands (`list`, `get`, `create`, `update`, `delete`, `version`, `completion`, `help`) as one table in `commands.go`; one `flag.FlagSet` per command with flags allowed before or after arguments and `--` respected; help and bash/zsh/fish completion generated from the table; `text/tabwriter` tables or one JSON document; exit codes and "what to do next" hints in `errors.go`; colour only on a TTY and never with `--no-color`, `NO_COLOR` or `TERM=dumb`; server text stripped of control characters before printing.
- `internal/config`: flags > `<APP>_API_URL`/`<APP>_TOKEN` > `os.UserConfigDir()/<app>/config.json` > defaults. The file must not be group/world readable (refused with the `chmod 600` fix), unknown keys are errors, the token is never accepted as a flag, `Config.String()` redacts it, and a token is refused over plain `http://` except to loopback.
- Tests: `run()` end to end against the fake API (pagination and `--all`, 404 → exit 4, create from stdin and files, delete refusal without `--yes` and the TTY prompt, json vs table, usage errors → exit 2, token sent and never printed, network/timeout/5xx hints, interrupt → 130, colour, hostile control characters); config precedence and permissions; the HTTP client against `httptest`; golden files for every help page, the tables and the completion scripts (`go test ./internal/cli -update` rewrites them). Coverage gate 80% on `internal/cli`, `internal/api`, `internal/config`, `internal/notes`.
- Same tooling as `go-service`: `tools/go.mod` (`tool` directive: golangci-lint, govulncheck), `.golangci.yml`, `.pre-commit-config.yaml`, `scripts/coverage-gate.sh`, CI (lint, test, `make dist`, image, SBOM, Trivy).
- Overrides of `_common`: `AGENTS.md`, `CHANGELOG.md`, `SECURITY.md` (CLI wording: no HTTP/DB layers, token handling); adds `docs/adr/0002-standard-library-cli.md`.

## Differences from the service template spec
- No HTTP server, database, migrations, `compose.yaml`, `api/openapi.yaml` or health endpoints: it is a client of the service, not a service. So no `make migrate`, no Postgres/Testcontainers tests, no `EXPOSE`/`HEALTHCHECK` in the image.
- Extra make target `dist`: cross-compiles linux/darwin/windows × amd64/arm64 into `dist/` with `SHA256SUMS` (no goreleaser).
- `.env` is only read by `make run`, which passes `API_URL`/`TOKEN` on as `<APP>_API_URL`/`<APP>_TOKEN`; the binary itself reads the real environment and its config file.
- The dev container forwards no ports.

## Versions (checked 2026-12-10)
| Component | Version |
|---|---|
| Go | 1.26.12 (`go` directive; older local Go 1.21+ installs download it automatically via GOTOOLCHAIN=auto) |
| Third-party Go modules in the binary | none |
| golangci-lint | v2.16.0 (tool) |
| golang.org/x/vuln (govulncheck) | v1.10.0 (tool) |
| Build image | `golang:1.26.12-trixie` |
| Runtime image | `gcr.io/distroless/static-debian12:nonroot` |
| Dev container | `mcr.microsoft.com/devcontainers/go:1.26` |
| Actions (pinned to commit SHAs) | actions/checkout v7.0.1, actions/setup-go v7.1.0, anchore/sbom-action v0.24.4, aquasecurity/trivy-action v0.36.0 |
