---
title: Configuration
description: Every environment variable Notes and its clients read, with defaults.
---

## Notes service

| Variable | Required | Default | What it does |
|---|---|---|---|
| `DATABASE_URL` | yes | | PostgreSQL connection string. Keep it secret. |
| `PORT` | no | `8080` | Port the API listens on. |
| `LOG_LEVEL` | no | `info` | `debug`, `info`, `warn` or `error`. |
| `APP_ENV` | no | `dev` | `dev`, `test` or `prod`. |

## MCP server

| Variable | Required | Default | What it does |
|---|---|---|---|
| `NOTES_API_URL` | yes | | Where the Notes API is. |
| `NOTES_API_TOKEN` | no | | Bearer token sent to the API. Never logged. |
| `MCP_TRANSPORT` | no | `stdio` | `stdio` for local assistants, `http` for a shared server. |
| `MCP_HTTP_TOKEN` | with `http` | | Token clients must send (32+ characters). |

## notes-cli

| Variable | What it does |
|---|---|
| `NOTES_CLI_API_URL` | API base URL (`--api-url` wins). |
| `NOTES_CLI_TOKEN` | Bearer token (never printed). |
| `NO_COLOR` | Turns colour off. |
