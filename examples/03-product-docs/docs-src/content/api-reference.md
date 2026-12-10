---
title: API reference
description: Every endpoint of the notes API (version 0.1.0), with parameters, responses and examples.
---

:::note Generated
This page is generated from `api/openapi.yaml`. Change the contract, then rebuild the docs.
:::

Notes service. All errors are RFC 9457 `application/problem+json`.
Every response carries `X-Request-ID` (echoed when the client sends a valid one, otherwise generated).

Base URL: `https://notes.example.com`

## Operations

### Liveness (no dependency checks)

```http
GET /healthz
```

| Status | Meaning |
|---|---|
| 200 | The process is alive. (`Status`) |

```bash
curl -sS 'https://notes.example.com/healthz'
```

Example response (200):

```json
{
  "status": "string"
}
```

### Readiness (the database answers a ping within 2s)

```http
GET /readyz
```

| Status | Meaning |
|---|---|
| 200 | Ready to serve traffic. (`Status`) |
| 503 | Error (RFC 9457 problem details). (`Problem`) |

```bash
curl -sS 'https://notes.example.com/readyz'
```

Example response (200):

```json
{
  "status": "string"
}
```

### Build version and commit

```http
GET /version
```

| Status | Meaning |
|---|---|
| 200 | Version information. (`Version`) |

```bash
curl -sS 'https://notes.example.com/version'
```

Example response (200):

```json
{
  "version": "0.0.0-dev",
  "commit": "unknown"
}
```

## Notes

### List notes, newest first

```http
GET /v1/notes
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | integer (1–100), default `20` | no |  |
| `cursor` | query | string (0–256 chars) | no | Opaque cursor from a previous page's `next_cursor`. |

| Status | Meaning |
|---|---|
| 200 | One page of notes. (`NoteList`) |
| 422 | Validation failed; `errors` lists each invalid field. (`Problem`) |

```bash
curl -sS 'https://notes.example.com/v1/notes'
```

Example response (200):

```json
{
  "items": [
    {
      "id": "0190c0de-0000-7000-8000-000000000001",
      "title": "string",
      "body": "string",
      "created_at": "2026-01-01T09:00:00Z",
      "updated_at": "2026-01-01T09:00:00Z"
    }
  ],
  "next_cursor": "string"
}
```

### Create a note

```http
POST /v1/notes
```

**Request body** (`application/json`, required): `NoteCreate`

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string (1–200 chars) | yes |  |
| `body` | string (0–10000 chars) | no |  |

| Status | Meaning |
|---|---|
| 201 | Created. (`Note`) |
| 400 | Error (RFC 9457 problem details). (`Problem`) |
| 413 | Error (RFC 9457 problem details). (`Problem`) |
| 422 | Validation failed; `errors` lists each invalid field. (`Problem`) |

```bash
curl -sS -X POST 'https://notes.example.com/v1/notes' \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","body":""}'
```

Example response (201):

```json
{
  "id": "0190c0de-0000-7000-8000-000000000001",
  "title": "string",
  "body": "string",
  "created_at": "2026-01-01T09:00:00Z",
  "updated_at": "2026-01-01T09:00:00Z"
}
```

### Get a note

```http
GET /v1/notes/{id}
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | string (uuid) | yes |  |

| Status | Meaning |
|---|---|
| 200 | The note. (`Note`) |
| 404 | Error (RFC 9457 problem details). (`Problem`) |

```bash
curl -sS 'https://notes.example.com/v1/notes/0190c0de-0000-7000-8000-000000000001'
```

Example response (200):

```json
{
  "id": "0190c0de-0000-7000-8000-000000000001",
  "title": "string",
  "body": "string",
  "created_at": "2026-01-01T09:00:00Z",
  "updated_at": "2026-01-01T09:00:00Z"
}
```

### Partially update a note

```http
PATCH /v1/notes/{id}
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | string (uuid) | yes |  |

**Request body** (`application/json`, required): `NoteUpdate`

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string, nullable (1–200 chars) | no |  |
| `body` | string, nullable (0–10000 chars) | no |  |

| Status | Meaning |
|---|---|
| 200 | The updated note. (`Note`) |
| 400 | Error (RFC 9457 problem details). (`Problem`) |
| 404 | Error (RFC 9457 problem details). (`Problem`) |
| 413 | Error (RFC 9457 problem details). (`Problem`) |
| 422 | Validation failed; `errors` lists each invalid field. (`Problem`) |

```bash
curl -sS -X PATCH 'https://notes.example.com/v1/notes/0190c0de-0000-7000-8000-000000000001' \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","body":"string"}'
```

Example response (200):

```json
{
  "id": "0190c0de-0000-7000-8000-000000000001",
  "title": "string",
  "body": "string",
  "created_at": "2026-01-01T09:00:00Z",
  "updated_at": "2026-01-01T09:00:00Z"
}
```

### Delete a note

```http
DELETE /v1/notes/{id}
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | string (uuid) | yes |  |

| Status | Meaning |
|---|---|
| 204 | Deleted. |
| 404 | Error (RFC 9457 problem details). (`Problem`) |

```bash
curl -sS -X DELETE 'https://notes.example.com/v1/notes/0190c0de-0000-7000-8000-000000000001'
```

## Schemas

### Status

| Field | Type | Required | Description |
|---|---|---|---|
| `status` | string | yes |  |

### Version

| Field | Type | Required | Description |
|---|---|---|---|
| `version` | string | yes |  |
| `commit` | string | yes |  |

### Note

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string (uuid) | yes | UUIDv7 |
| `title` | string (1–200 chars) | yes |  |
| `body` | string (0–10000 chars) | yes |  |
| `created_at` | string (date-time) | yes | RFC 3339, UTC |
| `updated_at` | string (date-time) | yes | RFC 3339, UTC |

### NoteCreate

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string (1–200 chars) | yes |  |
| `body` | string (0–10000 chars) | no |  |

### NoteUpdate

Absent (or null) fields are left unchanged.

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string, nullable (1–200 chars) | no |  |
| `body` | string, nullable (0–10000 chars) | no |  |

### NoteList

| Field | Type | Required | Description |
|---|---|---|---|
| `items` | Note[] | yes |  |
| `next_cursor` | string, nullable | yes | Pass as `cursor` to get the next page; null on the last page. |

### Problem

| Field | Type | Required | Description |
|---|---|---|---|
| `type` | string (uri-reference) | yes | `about:blank` or https://example.com/problems/<slug> |
| `title` | string | yes |  |
| `status` | integer (400–599) | yes |  |
| `detail` | string | no |  |
| `instance` | string | no | The request path. |
| `errors` | object[] | no | Present on 422 validation problems. |
