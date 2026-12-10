# Command-line tools

Follows the Command Line Interface Guidelines (clig.dev). Scaffold with `new-app` → `cli` (Go, standard library,
one static binary).

## Shape
- `tool <noun|verb> [args] [flags]` with a small set of subcommands (`list`, `get`, `create`, `update`, `delete`) and
  `help`, `version` and `completion` built in. Long flags are `--kebab-case`, with short `-x` aliases only for the
  common ones.
- `tool`, `tool help` and `tool <cmd> --help` all work. Help leads with examples, then flags with their defaults.
  Suggest the right command on a typo.
- Positional arguments only for the obvious required thing (`get <id>`). Everything else is a flag.

## Input and output
- Data goes to **stdout** and messages, progress and errors to **stderr**, so pipes stay clean.
- On a terminal, print human tables. When piped, print JSON (or use `--output json|table`). JSON output is stable
  and documented like an API.
- Read from stdin when given `-` (`--body-file -`). Never prompt when stdin isn't a TTY; fail with a hint instead.
- Respect `NO_COLOR`, `--no-color` and `TERM=dumb`. `--quiet` for scripts. Show a spinner or progress only on a TTY.
- Destructive commands ask for confirmation on a TTY and need `--yes` (or `--force`) otherwise.

## Errors and exit codes
- `0` success, `1` error, `2` bad usage, plus documented specific codes (e.g. `4` not found, `130` interrupted).
- Error messages say what happened and what to do: `note 123 not found. Run 'notes list' to see ids.` No stack
  traces unless `--debug`.
- Handle Ctrl-C: cancel in-flight requests and exit with 130.

## Config and credentials
- Precedence: flags > env vars (`TOOL_*`) > the config file (`$XDG_CONFIG_HOME/tool/config.json`, or
  `os.UserConfigDir()`) > defaults. `tool config` shows where each value came from.
- Tokens come from env or the OS keychain. A token in the config file is allowed only if the file is `0600`,
  which the tool checks. Never print tokens. `--token` flags end up in shell history, so discourage them.

## Distribution
- Versioned releases with binaries for macOS, Linux and Windows (amd64 and arm64), `SHA256SUMS`, and signing or
  provenance where possible. Package managers (Homebrew tap, Scoop, apt) once there are users.
- `tool version` prints the version, commit and build date. The User-Agent is `tool/<version>`.
- Shell completion for bash, zsh and fish. Man page or docs generated from the help text
  (`product-docs/scripts/cli-to-md.mjs`).

## Testing
- Make `run(args, stdin, stdout, stderr) -> exit code` the whole program, and test it end to end against a fake
  server.
- Golden files for help and table output. Every exit code covered. Test pipes vs a TTY by injecting the TTY check.
