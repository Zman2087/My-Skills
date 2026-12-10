---
title: Troubleshooting
description: Fixes for the problems people hit most, by symptom.
---

## `/readyz` says `not ready`

**Cause:** the service can't reach PostgreSQL. **Fix:** check `docker compose ps db` and that `DATABASE_URL`
matches its user, password, host and port.

## `port is already allocated` when starting the database

**Cause:** something else uses port 5432. **Fix:** set `DB_PORT=55432` in `.env` and change the port in
`DATABASE_URL` to match.

## `notes-cli` exits with code 4

**Cause:** no note has that ID. **Fix:** run `notes-cli list` to see the IDs.

## My assistant doesn't see the Notes tools

**Cause:** the MCP server didn't start. **Fix:** run the same command from your config in a terminal. It prints
its error to stderr. Check that `NOTES_API_URL` is set.
