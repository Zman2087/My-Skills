---
title: Configuration
description: Every environment variable, what it does and its default.
---

| Variable | Required | Default | What it does |
|---|---|---|---|
| `PORT` | no | `8080` | Port the server listens on. |
| `LOG_LEVEL` | no | `info` | `debug`, `info`, `warn` or `error`. |
| `DATABASE_URL` | yes | | Postgres connection string. Keep it secret. |

<!-- Copy every row from .env.example; keep the two in step (a test can check this). -->
