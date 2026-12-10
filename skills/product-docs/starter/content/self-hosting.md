---
title: Self-hosting
description: Run {{PRODUCT}} on your own server with Docker Compose, keep it updated and back it up.
---

You need: [a Linux server with Docker 27+, 2 GB RAM, a domain name].

:::steps
### Get the code and configure it
```bash
git clone [repo] && cd [dir] && cp .env.example .env
```
Fill in `.env` (every variable is described in [Configuration](configuration.md)).
### Start it
```bash
docker compose up -d && docker compose ps
```
### Check it
```bash
curl -sS http://localhost:8080/readyz
```
:::

## Update

[Pull, migrate, restart. What to back up first.]

## Back up and restore

[Exact commands for the database and any files.]
