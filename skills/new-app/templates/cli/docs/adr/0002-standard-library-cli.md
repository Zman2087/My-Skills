# 2. Build the CLI on the standard library

Date: {{DATE}}

## Status
Accepted

## Context
The CLI needs subcommands, flags, an HTTP client, aligned tables and JSON. Frameworks such as cobra or urfave/cli add generated help and completion, but also a dependency tree to patch and scan, and their own conventions on top of Go's.

## Decision
Use only the standard library: `flag` (one `FlagSet` per subcommand, flags allowed before or after arguments), `net/http`, `encoding/json` and `text/tabwriter`. Help text and shell completion are generated from one command table in `internal/cli/commands.go`. The token is read from the environment or a 0600 config file, never from a flag.

## Consequences
- No third-party code in the binary: nothing to patch but Go itself, and `govulncheck` covers it.
- Short flags only exist where declared as aliases (`-q`, `-y`); there is no `-abc` flag bundling.
- If the command tree grows deep (nested subcommands, many shared flags), revisit this with a new ADR.
