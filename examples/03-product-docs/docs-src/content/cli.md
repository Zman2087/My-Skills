---
title: CLI reference
description: Every notes-cli command and flag, taken from the program's own help.
---

:::note Generated
This page is generated from `notes-cli --help`. Change the help text in the code, then rebuild the docs.
:::

## Overview

```text
notes-cli works with notes in a notes service from the command line.

Usage:
  notes-cli <command> [flags] [arguments]

Commands:
  list        List notes, newest first
  get         Show one note
  create      Create a note
  update      Change a note's title or body
  delete      Delete a note
  version     Show the version
  completion  Print a shell completion script
  help        Show help for a command

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Environment:
  NOTES_CLI_API_URL
      API base URL (--api-url wins)
  NOTES_CLI_TOKEN
      bearer token sent to the API (never printed)
  NO_COLOR
      disable colour

Config file (JSON: api_url, token, output, timeout; must not be readable by others):
  Linux    ~/.config/notes-cli/config.json
  macOS    ~/Library/Application Support/notes-cli/config.json
  Windows  %AppData%\notes-cli\config.json
Precedence: flags, then environment, then the config file, then defaults.

Exit codes:
  0    success
  1    error (API, network, config)
  2    usage error
  4    note not found
  130  interrupted

Examples:
  notes-cli list
  notes-cli create --title "Groceries" --body "Milk, eggs"
  notes-cli get <id> --output json

Run 'notes-cli <command> --help' for more about a command.
```

## notes-cli list

```text
List notes, newest first

Usage:
  notes-cli list [flags]

Lists one page of notes, newest first. When there are more, the next page's cursor is
printed on stderr (table) or in next_cursor (json). --all follows the cursors to the end.

Flags:
  --all            fetch every page
  --cursor CURSOR  start at CURSOR from a previous page's output
  --limit N        fetch N notes per page, 1-100 (default 20)

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Examples:
  notes-cli list
  notes-cli list --limit 5
  notes-cli list --all --output json
```

## notes-cli get

```text
Show one note

Usage:
  notes-cli get <id> [flags]

Shows one note with its body.

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Examples:
  notes-cli get 01960000-0000-7000-8000-000000000001
  notes-cli get <id> --output json
```

## notes-cli create

```text
Create a note

Usage:
  notes-cli create [flags]

Creates a note. The body comes from --body, from a file with --body-file, or from stdin
with --body-file - (or --body -). With --quiet only the new note's ID is printed.

Flags:
  --body TEXT       set the body to TEXT ("-" reads stdin)
  --body-file FILE  read the body from FILE ("-" reads stdin)
  --title TITLE     set the title to TITLE (required, up to 200 characters)

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Examples:
  notes-cli create --title "Groceries" --body "Milk, eggs"
  notes-cli create --title "Meeting notes" --body-file notes.md
  echo "Remember the keys" | notes-cli create --title "Reminder" --body-file -
  id=$(notes-cli create --title "Draft" --quiet)
```

## notes-cli update

```text
Change a note's title or body

Usage:
  notes-cli update <id> [flags]

Changes the title, the body or both. Fields you leave out stay as they are; --body "" clears the body.

Flags:
  --body TEXT       change the body to TEXT ("-" reads stdin)
  --body-file FILE  read the new body from FILE ("-" reads stdin)
  --title TITLE     change the title to TITLE

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Examples:
  notes-cli update <id> --title "New title"
  notes-cli update <id> --body-file notes.md
```

## notes-cli delete

```text
Delete a note

Usage:
  notes-cli delete <id> [flags]

Deletes a note. On a terminal it asks first; in scripts and pipes it refuses unless
you pass --yes.

Flags:
  --yes, -y  delete without asking

Global flags:
  --api-url URL       notes API base URL (default http://localhost:8080)
  --output FORMAT     table or json (default: table on a terminal, json otherwise)
  --quiet, -q         print only essential output
  --no-color          disable colour (also NO_COLOR=1 or TERM=dumb)
  --timeout DURATION  request timeout, e.g. 10s (default 30s)
  --version           show the version
  --help, -h          show help

Examples:
  notes-cli delete <id>
  notes-cli delete <id> --yes
```
