---
title: Use the API
description: Authenticate, make your first request and handle errors, pagination and limits.
---

The API is HTTP + JSON. Every endpoint is listed in the [API reference](api-reference.md).

## Authenticate

[How to get a token, and the header: `Authorization: Bearer <token>`. Never put tokens in URLs.]

## Your first request

:::tabs
@tab curl
```bash
curl -sS https://[host]/v1/[resource] -H "Authorization: Bearer $TOKEN"
```
@tab JavaScript
```js
const res = await fetch("https://[host]/v1/[resource]", { headers: { Authorization: `Bearer ${token}` } });
if (!res.ok) throw new Error((await res.json()).detail);
const { items, next_cursor } = await res.json();
```
@tab Python
```python
import httpx
r = httpx.get("https://[host]/v1/[resource]", headers={"Authorization": f"Bearer {token}"}, timeout=10)
r.raise_for_status()
page = r.json()
```
:::

## Errors

Errors use [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem details (`application/problem+json`):

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "note not found", "instance": "/v1/notes/…" }
```

Send `X-Request-ID` (or read it from the response) and quote it when you report a problem.

## Pagination

List endpoints take `limit` (1–100, default 20) and return `next_cursor`. Pass it back as `cursor` until it is `null`.

## Limits and versions

[Rate limits and what a 429 looks like. The version is in the path (`/v1`); breaking changes get a new version and
at least [N] months' notice in the [changelog](changelog.md).]
