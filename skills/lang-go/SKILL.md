---
name: lang-go
description: Use when writing, reviewing or testing Go code. House Go style on top of eng-standards: layout, errors, context, logging, HTTP, database access, concurrency, testing, linting and security tooling.
---

# Go house style
Template: `new-app` → `go-service`. Contract: `eng-standards`. Security: `secure-code`.

- **Toolchain:** the current stable Go; `go.mod` `go` directive matches CI and Docker. Dev tools via the `tool` directive (`go tool golangci-lint`, `go tool govulncheck`, `go tool goose`), not global installs.
- **Layout:** `cmd/<app>/main.go` (wiring only), `internal/<feature>` (domain + service + repository interface), `internal/http`, `internal/postgres`, `internal/config`. No `pkg/` unless it really is a public library. No `utils`/`common` packages.
- **Naming:** `MixedCaps`, never underscores; exported `PascalCase`, unexported `camelCase`; initialisms keep their case (`ID`, `URL`, `HTTP`: `noteID`, `ServeHTTP`); short names for short scopes (`i`, `n`, `r`), descriptive for package-level ones; package names short, lowercase, singular, no stutter (`notes.Service`, not `notes.NotesService`); interfaces named for behaviour (`Store`, `Reader`); no `Get` prefix on getters.
- **Docs:** a doc comment on every exported identifier starting with its name (`// Service applies the notes rules.`), a package comment in one file per package, `Example` tests for non-obvious APIs. Functions under ~40 lines; return early, keep the happy path at the left margin.
- **Style:** `gofmt`/`goimports`; golangci-lint v2 clean (gosec, errcheck, staticcheck, revive, errorlint, bodyclose, noctx, sqlclosecheck). Small interfaces defined by the consumer. Accept interfaces, return structs. Zero values useful.
- **Errors:** return them, wrapping with context `fmt.Errorf("get note %s: %w", id, err)`; sentinel errors (`ErrNotFound`) checked with `errors.Is/As`; map them to HTTP status in one place (the problem mapper). No `panic` outside `main` init failures.
- **Context:** first parameter of every function that does I/O; respect cancellation; never store it in structs; timeouts via `context.WithTimeout` at the edge.
- **HTTP:** `net/http` with method+path patterns (`mux.HandleFunc("GET /v1/notes/{id}", ...)`), `http.Server` with all timeouts set, `MaxBytesReader` on bodies, `json.Decoder.DisallowUnknownFields()`.
- **Logging:** `log/slog` JSON handler, attributes not string formatting, request-scoped logger carrying `request_id`.
- **DB:** pgx/v5 pool; SQL in the repository only, `$1` placeholders; `pgx.CollectRows`/`RowToStructByName`; transactions via a `WithTx(ctx, func(tx) error)` helper.
- **Performance:** benchmarks (`testing.B`, `b.Loop()`) and `pprof` before optimising; preallocate slices when the size is known; stream with `io.Reader`/row iteration instead of loading everything.
- **Concurrency:** no goroutine without an owner that waits for it (`errgroup`); channels for ownership transfer, mutexes for state; `-race` in tests always.
- **Tests:** table-driven with `t.Run`, `t.Parallel()` where safe, `httptest` for handlers, fakes over mocks, testcontainers-go for Postgres, `go test -race -cover ./...`. Golden files for large JSON.
- **Security:** `govulncheck` + `gosec` clean; `crypto/rand`; `html/template` for HTML; never `os/exec` with a shell.
