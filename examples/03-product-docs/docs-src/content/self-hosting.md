---
title: Self-hosting
description: Run Notes on your own server with Docker, update it and back it up.
---

You need: a Linux server with Docker 27+ and Compose, and a PostgreSQL database (the bundled one, or a managed one).

:::steps
### Build the image
```bash
make docker-build
```
### Configure it
Copy `.env.example` to `.env` and set `DATABASE_URL` to your database. Every variable is in
[Configuration](configuration.md).
### Migrate, then start
```bash
make migrate
docker compose up -d
curl -sS http://localhost:8080/readyz
```
:::

## Update

Pull the new version, run `make migrate`, then restart. Read the [changelog](changelog.md) first for anything that
needs a step of its own.

## Back up

```bash
docker compose exec db pg_dump -U app -Fc notes > notes-$(date +%F).dump
```

Restore with `pg_restore --clean -d notes notes-YYYY-MM-DD.dump`. Test a restore before you need one.
