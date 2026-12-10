# {{APP_NAME}}

A command-line client for the `notes` HTTP API (the API every new-app service template serves: `GET/POST /v1/notes`, `GET/PATCH/DELETE /v1/notes/{id}`, cursor pagination, RFC 9457 errors). Written in Go with the standard library only. It is the starting point for a real CLI: replace `notes` with your own API and keep the shape.

It follows the [Command Line Interface Guidelines](https://clig.dev): data on stdout, messages on stderr, meaningful exit codes, `--help` with examples on every command, JSON for scripts and tables for people, no secrets in flags.

## Install

From source (Go 1.26+):

```sh
make build                 # ./bin/{{APP_NAME}}, with version and commit stamped in
cp bin/{{APP_NAME}} ~/.local/bin/   # or anywhere on your PATH
```

Release binaries for linux, macOS and Windows (amd64 and arm64), with checksums:

```sh
make dist                  # dist/{{APP_NAME}}_<version>_<os>_<arch>[.exe] + dist/SHA256SUMS
```

As a container (distroless, non-root):

```sh
make docker-build
docker run --rm -e <APP>_API_URL=https://notes.example.com -e <APP>_TOKEN {{APP_NAME}}:dev list
```

## Quick start

You need a running notes service. Any service template works, e.g. `go-service`:

```sh
bash skills/new-app/scripts/new-app.sh go-service notes-api ./notes-api
cd notes-api && make setup && docker compose up -d db && make migrate && make run   # http://localhost:8080
```

Then, in this project:

```sh
make setup                              # dev tools, pre-commit hooks, .env
make run ARGS="create --title 'First note' --body 'Hello'"
make run ARGS="list"
```

`make run` passes `API_URL` and `TOKEN` from `.env` to the CLI. The built binary uses the default `http://localhost:8080`, so `./bin/{{APP_NAME}} list` works against a local service without any setup.

## Commands

Output defaults to a table on a terminal and to JSON when stdout is a pipe or file; `--output table|json` chooses. The examples below show the table form (the app is called `notes-cli` here).

### list

```sh
notes-cli list                    # first page (20), newest first
notes-cli list --limit 5          # page size 1-100
notes-cli list --cursor <c>       # the next page (the cursor is printed on stderr)
notes-cli list --all              # follow every page
notes-cli list --all --output json | jq -r '.items[].title'
```

```
ID                                    TITLE          UPDATED
01a25def-cb37-7e5f-8fa0-db282b327a18  Meeting notes  2026-12-10 03:12 UTC
01a25def-cb2a-7812-8c9b-7691f8236adc  Groceries      2026-12-10 03:12 UTC
```

JSON has the API's shape, one document per run: `{"items": [...], "next_cursor": "..." | null}`. With `--all`, `next_cursor` is `null`.

### get

```sh
notes-cli get 01a25def-cb2a-7812-8c9b-7691f8236adc
```

```
ID       01a25def-cb2a-7812-8c9b-7691f8236adc
Title    Groceries
Created  2026-12-10 03:12 UTC
Updated  2026-12-10 03:12 UTC

Milk, eggs, bread
```

A missing note exits with code 4:

```
$ notes-cli get 01960000-0000-7000-8000-00000000ffff
notes-cli: note "01960000-0000-7000-8000-00000000ffff" not found
Run 'notes-cli list' to see the IDs of existing notes.
$ echo $?
4
```

### create

```sh
notes-cli create --title "Groceries" --body "Milk, eggs, bread"
notes-cli create --title "Meeting notes" --body-file notes.md
echo "Agenda: roadmap, hiring" | notes-cli create --title "Meeting notes" --body-file -
id=$(notes-cli create --title "Draft" --quiet)     # --quiet prints only the new ID
```

```
Created note 01a25def-cb2a-7812-8c9b-7691f8236adc.        (stderr)
ID       01a25def-cb2a-7812-8c9b-7691f8236adc
Title    Groceries
...
```

Titles are 1-200 characters and bodies up to 10 000; the CLI checks this before sending (exit 2).

### update

```sh
notes-cli update <id> --title "New title"
notes-cli update <id> --body-file notes.md
notes-cli update <id> --body ""          # clear the body; fields you leave out stay as they are
```

Prints the updated note like `get`.

### delete

```sh
notes-cli delete <id>          # asks "Delete note <id>? This cannot be undone. [y/N]" on a terminal
notes-cli delete <id> --yes    # no question; required in scripts
```

Without a terminal and without `--yes` it refuses (exit 2) and deletes nothing:

```
notes-cli: refusing to delete without confirmation: stdin is not a terminal; pass --yes to delete without asking
```

### version

```sh
notes-cli version --output table            # notes-cli 0.0.0-dev (commit unknown) for an unstamped build
notes-cli version --server --output table   # adds: server 0.0.0-dev (commit unknown) at http://localhost:8080
notes-cli --version
```

`make build` and `make dist` stamp the version from `git describe` and the short commit.

### completion

```sh
source <(notes-cli completion bash)                              # bash (add to ~/.bashrc)
notes-cli completion zsh > "${fpath[1]}/_notes-cli"              # zsh
notes-cli completion fish > ~/.config/fish/completions/notes-cli.fish
```

Completes commands, each command's flags, `--output` values and shells.

### help

`notes-cli help`, `notes-cli help <command>`, `notes-cli <command> --help` and `-h` all print help with examples on stdout.

## Global flags

| Flag | Meaning |
|---|---|
| `--api-url URL` | API base URL (a path prefix such as `https://host/notes` is kept) |
| `--output table\|json` | output format (default: table on a terminal, json otherwise) |
| `--quiet`, `-q` | no messages on stderr; `create`/`update` in table mode print only the ID |
| `--no-color` | no colour (also `NO_COLOR=1` or `TERM=dumb`; colour is only used on a terminal anyway) |
| `--timeout DURATION` | whole-request timeout, e.g. `10s` (default `30s`) |
| `--version`, `--help`/`-h` | version, help |

Flags can come before or after arguments (`get <id> --output json`); everything after `--` is an argument.

## Configuration

Highest wins: **flags, then environment variables, then the config file, then defaults.** Empty variables count as unset. `<APP>` is the app name in upper snake case (`notes-cli` reads `NOTES_CLI_API_URL`); `{{APP_NAME}} help` prints the exact names.

| Setting | Flag | Environment | Config file key | Default |
|---|---|---|---|---|
| API URL | `--api-url` | `<APP>_API_URL` | `api_url` | `http://localhost:8080` |
| Token | (none, on purpose) | `<APP>_TOKEN` | `token` | none (no `Authorization` header) |
| Output | `--output` | | `output` | table on a terminal, else json |
| Timeout | `--timeout` | | `timeout` (e.g. `"10s"`) | `30s` |
| Colour | `--no-color` | `NO_COLOR`, `TERM=dumb` | | on, on a terminal |

The config file is JSON at `os.UserConfigDir()/{{APP_NAME}}/config.json`: `~/.config/{{APP_NAME}}/config.json` on Linux, `~/Library/Application Support/{{APP_NAME}}/config.json` on macOS, `%AppData%\{{APP_NAME}}\config.json` on Windows. Because it may hold a token it must not be readable by others; the CLI refuses a group- or world-readable file and tells you to `chmod 600` it. Unknown keys are errors (typos don't pass silently).

```sh
mkdir -p ~/.config/{{APP_NAME}}
install -m 600 /dev/null ~/.config/{{APP_NAME}}/config.json
cat > ~/.config/{{APP_NAME}}/config.json <<'JSON'
{"api_url": "https://notes.example.com", "token": "<your token>", "timeout": "10s"}
JSON
```

The token is sent as `Authorization: Bearer <token>`, never printed or logged, and only over HTTPS (plain `http://` is allowed for `localhost` and loopback addresses only). Every request also sends `User-Agent: {{APP_NAME}}/<version>` and a random `X-Request-ID`; server errors quote the request ID so you can find the matching log line.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | success (also when you answer "no" to a delete question) |
| 1 | runtime error: API error, network failure or timeout, bad config file |
| 2 | usage error: unknown command or flag, missing or extra argument, invalid value, delete without `--yes` in a script |
| 4 | the note does not exist |
| 130 | interrupted (Ctrl-C) |

Errors go to stderr as `{{APP_NAME}}: <what went wrong>` followed by what to do about it.

## Make targets

| Target | Does |
|---|---|
| `make setup` | download modules and dev tools, install pre-commit hooks, create `.env` |
| `make fmt` | format code (gofmt + goimports via golangci-lint) |
| `make lint` | format check, `go vet`, golangci-lint (gosec, errcheck, staticcheck, revive, errorlint, ...) |
| `make test` | all tests with `-race` and coverage; fails under 80% on `internal/cli`, `internal/api`, `internal/config`, `internal/notes` |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, govulncheck, gosec, trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | run the CLI with `API_URL`/`TOKEN` from `.env`: `make run ARGS="list --all"` |
| `make build` | static, stripped binary in `bin/{{APP_NAME}}` with version/commit stamped in |
| `make dist` | cross-compile linux/darwin/windows × amd64/arm64 into `dist/` with `SHA256SUMS` |
| `make upgrade` | update dependencies and tools within their major versions |
| `make docker-build` | build the container image (`IMAGE=name:tag`, default `{{APP_NAME}}:dev`) |
| `make clean` | remove `bin/`, `dist/` and coverage files |
| `make help` | list targets |

There is no `make migrate`: the CLI has no database.

## Project layout

```
cmd/{{APP_SNAKE}}/        main: wires stdin/stdout/stderr, env, config dir, HTTP client and signals; run() returns the exit code
internal/cli/             commands (one table in commands.go), flag parsing, help, completion, output, exit codes
internal/cli/testdata/    golden files: help pages, tables, completion scripts
internal/notes/           Note/Page/Draft/Patch types, validation, ListAll, sentinel errors, the Client interface
internal/api/             HTTP adapter implementing notes.Client (problem+json -> typed errors)
internal/api/apitest/     in-memory fake of the notes API for tests
internal/config/          flags > env > config file > defaults, file permission check
tools/go.mod              pinned dev tools (golangci-lint, govulncheck), run with `go tool -modfile=tools/go.mod`
docs/adr/                 architecture decision records
```

Dependencies point inward: `cli` -> `notes.Client` <- `api`. Only `main` knows both.

## Adding a command

1. Add the API call to the `notes.Client` interface (`internal/notes/note.go`) and implement it in `internal/api/client.go` (+ a test in `client_test.go`, and the route in `api/apitest/server.go`).
2. In `internal/cli/commands.go`, write a function returning a `*command`: `name`, `args`, `summary`, `description`, `examples`, `needsAPI`, and `setup`, which registers the flags on the `FlagSet` and returns the function that runs it. Return `usagef(...)` for command-line mistakes (exit 2) and wrap a missing note with `noteErr(id, err)` (exit 4).
3. Add it to `commands()`. Help, `help <name>` and shell completion pick it up automatically.
4. Print through `s.out()` (add a printer method in `output.go` for a new shape) so `--output json` keeps working; messages for people go through `s.info()` to stderr.
5. Add an end-to-end test in `internal/cli/cli_test.go` (`run(ctx, t, env, "your-command", ...)`) and a help golden: add the name to `TestHelpGolden`, then `go test ./internal/cli -update` and review the new files.
6. `make check`, security review, CHANGELOG entry.

## Security and maintenance

- [`SECURITY.md`](SECURITY.md): how to report a vulnerability, and how the token is handled.
- `make check` runs lint (incl. gosec), tests and `make scan` locally; CI runs the same.
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml): lint, tests, `make dist`, image build, SBOM (Syft) and image scan (Trivy, fails on fixable HIGH/CRITICAL). [`.github/workflows/security.yml`](.github/workflows/security.yml): the security scan on every push, PR and nightly.
- [`renovate.json`](renovate.json): Renovate keeps Go, tools, base images and actions up to date (and pins image and action digests).
- Server text (titles, bodies, error details) is stripped of terminal control characters before it is shown, so a hostile or broken server cannot rewrite your terminal.
