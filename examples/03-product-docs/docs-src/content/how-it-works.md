---
title: How it works
description: The parts of Notes, what happens to a request, where notes are stored and what Notes never does.
---

## The parts

| Part | What it is | Talks to |
|---|---|---|
| Notes service | An HTTP API (`/v1/notes`) | PostgreSQL |
| PostgreSQL | Where notes are stored | (nothing) |
| `notes-cli` | A command-line client | The Notes API |
| Notes MCP server | Lets AI assistants use Notes | The Notes API |

## What happens when you create a note

1. The service checks the request: JSON only, a title of 1–200 characters and a body of at most 10,000 characters.
2. It gives the note a time-ordered ID (UUIDv7) and saves it in one SQL statement with parameters, never with text
   pasted into SQL.
3. It answers `201 Created` with the note. Every response carries an `X-Request-ID` that also appears in the logs.

## What it stores and where

| Data | Where | How long |
|---|---|---|
| Notes (title, body, created and updated times) | The `notes` table in your PostgreSQL | Until you delete them |
| Request logs (method, path, status, timing, request ID) | Standard output, as JSON lines | As long as your log system keeps them |

Logs never contain note titles or bodies.

## What it never does

- It never sends your notes anywhere except to the client that asked.
- It never shows stack traces or SQL in an error. Errors are short, standard
  [problem details](api.md#errors).

## Limits

- Lists return at most 100 notes a page. Use the cursor to read more.
- There is no full-text search yet.
