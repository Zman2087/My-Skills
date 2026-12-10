---
title: Write, find and change notes
description: Create, list, read, update and delete notes, from the API or the command line.
---

:::tabs
@tab Command line
```bash
notes-cli create --title "Groceries" --body "Milk, eggs, bread"
notes-cli list
notes-cli get <id>
notes-cli update <id> --title "Shopping"
notes-cli delete <id> --yes
```
@tab API
```bash
curl -sS -X POST http://localhost:8080/v1/notes -H 'Content-Type: application/json' -d '{"title":"Groceries","body":"Milk"}'
curl -sS 'http://localhost:8080/v1/notes?limit=20'
curl -sS -X PATCH http://localhost:8080/v1/notes/<id> -H 'Content-Type: application/json' -d '{"title":"Shopping"}'
curl -sS -X DELETE http://localhost:8080/v1/notes/<id>
```
:::

## Reading every page

Lists come newest first, one page at a time. When `next_cursor` is not `null`, pass it back as `cursor` to get
the next page. `notes-cli list --all` does this for you.

## Deleting

Deleting is permanent. `notes-cli delete` asks first on a terminal, and needs `--yes` in scripts.
