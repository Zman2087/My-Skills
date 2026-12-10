# HTTP API design

The service templates already implement this. Use it to design new endpoints and to review APIs.

## Resources and URLs
- Plural nouns, lowercase and kebab-case: `/v1/notes`, `/v1/notes/{id}`, `/v1/invoices/{id}/line-items`. Nest at
  most one level; use filters instead (`/v1/line-items?invoice_id=`).
- Methods mean what HTTP says. `GET` is safe. `PUT` and `DELETE` are idempotent. `POST` creates or acts.
  `PATCH` makes a partial update (JSON Merge Patch). Actions that aren't CRUD are sub-resources:
  `POST /v1/invoices/{id}/send`.
- IDs are opaque strings (UUIDv7). Never expose sequential IDs without authorisation checks.

## Requests and responses
- JSON field names in `snake_case`, the same in every endpoint. Timestamps are RFC 3339 UTC. Money is integer
  minor units plus a currency code. Enums are lowercase strings.
- Status codes:
  - success: `201` + `Location` for a create, `204` for a delete;
  - client errors: `400` malformed, `401` no or bad credentials, `403` not allowed, `404` not found (also for
    objects the caller may not see), `409` conflict, `412` precondition failed, `415` wrong media type,
    `422` validation failed, `429` rate limited;
  - server errors: `500`, and `503` with `Retry-After`.
- Errors use RFC 9457 `application/problem+json`. A `type` URI per error kind, `detail` for people, `errors[]`
  with `pointer` and `detail` for validation, and the request ID.
- Lists: `?limit=` (default 20, max 100) and an opaque `?cursor=`, returning `{"items": [...], "next_cursor": ...}`.
  Filters are query parameters. Sorting is a fixed default or `?sort=created_at,-title` from an allow-list.

## Safety and change
- **Idempotency:** `POST`s that create or charge accept `Idempotency-Key`. Store the key with the response for
  24 h and replay it on retry.
- **Concurrency:** `ETag` on reads and `If-Match` on updates (`412` on a mismatch) when lost updates matter.
- **Rate limits:** per token, returning `RateLimit` / `RateLimit-Policy` headers (or `X-RateLimit-*`), and `429`
  with `Retry-After`.
- **Versioning:** a major version in the path (`/v1`). Additive changes stay in `v1`. Breaking changes (a removed
  or renamed field, a new required field, a changed meaning) need `v2`. Announce deprecation with `Deprecation` and
  `Sunset` headers and a date in the changelog.
- **Caching:** `Cache-Control` on public reads. `no-store` on anything personal.
- **CORS:** an allow-list of origins, never `*` with credentials.

## Contract and tooling
- `api/openapi.yaml` (OpenAPI 3.1) is the source. Every operation has an `operationId`, a `summary`, `tags`,
  parameter and schema `description`s, request `example`s and every response it can return.
- Lint it in CI (Redocly or Spectral). Test the server against it (a contract test, or `schemathesis` fuzzing in
  CI for public APIs).
- Generate clients from it when you ship SDKs (openapi-generator, oapi-codegen, openapi-typescript). Never
  hand-write a second model.
- Generate the docs page from it: `product-docs/scripts/openapi-to-md.mjs`.

## GraphQL, gRPC and events
- GraphQL only when many clients need different shapes of the same graph. Add depth and complexity limits,
  persisted queries for public use, and per-field authorisation.
- gRPC for internal service-to-service calls with streaming or strict schemas. Use `buf` lint and breaking-change
  checks, and deadlines on every call.
- Events and queues: name events in the past tense (`invoice.paid`), version their schemas, deliver at least once
  with consumers deduping by event ID, and use the outbox pattern when an event must match a database write.
