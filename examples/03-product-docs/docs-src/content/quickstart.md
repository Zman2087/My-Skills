---
title: Quickstart
description: Run Notes on your computer with Docker and write your first note in about five minutes.
---

You need: Docker 27 or newer with Compose, `git`, `make` and `curl`.

:::steps
### Start the service and its database
```bash
make setup      # copies .env.example to .env and installs the tools
docker compose up -d db
make migrate && make run
```
### Check it is up
```bash
curl -sS http://localhost:8080/readyz
```
You should see `{"status":"ready"}`.
### Write your first note
```bash
curl -sS -X POST http://localhost:8080/v1/notes \
  -H 'Content-Type: application/json' \
  -d '{"title":"Groceries","body":"Milk, eggs, bread"}'
```
The response is the new note, with its `id`, and a `Location` header pointing to it.
:::

Next: [list and edit notes](first-task.md), or [connect your AI assistant](connect-assistant.md).
