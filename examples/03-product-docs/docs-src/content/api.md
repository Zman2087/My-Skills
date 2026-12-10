---
title: Use the API
description: Call Notes from your own code: requests, errors, pagination and request IDs.
---

The API is HTTP + JSON under `/v1`. Every endpoint is listed in the [API reference](api-reference.md).

## Your first request

:::tabs
@tab curl
```bash
curl -sS 'http://localhost:8080/v1/notes?limit=5'
```
@tab JavaScript
```js
const res = await fetch("http://localhost:8080/v1/notes?limit=5", { signal: AbortSignal.timeout(5000) });
if (!res.ok) throw new Error((await res.json()).detail);
const { items, next_cursor } = await res.json();
```
@tab Python
```python
import httpx
r = httpx.get("http://localhost:8080/v1/notes", params={"limit": 5}, timeout=5)
r.raise_for_status()
page = r.json()
```
:::

## Errors

Every error is an [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem details document
(`application/problem+json`):

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "The note does not exist.", "instance": "/v1/notes/0190c0de-0000-7000-8000-000000000001" }
```

Validation errors (`422`) list each problem field. Quote the `X-Request-ID` response header when you report a
problem: it finds the matching log line.

## Pagination

`limit` is 1–100 (default 20). The response is `{"items": [...], "next_cursor": "..."}`. Pass `next_cursor` back
as `cursor` until it is `null`. Cursors are opaque, so don't build them yourself.

## Versions

The version is in the path. Changes that add fields stay in `/v1`. Anything that would break a client gets a new
version, announced in the [changelog](changelog.md).
