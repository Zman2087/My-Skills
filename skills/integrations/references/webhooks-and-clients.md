# Webhooks, API clients, OAuth and third-party integrations

## Sending webhooks
- **Events:** `resource.past_tense` (`invoice.paid`). The payload is
  `{ id, type, created_at, data: { object } }` with an event ID and a schema version. Keep the payload small, or send
  IDs and let the receiver fetch the object.
- **Signing:** HMAC-SHA256 over `timestamp + "." + raw_body` with a per-endpoint secret, sent as
  `Webhook-Signature: t=…,v1=…` (or the Standard Webhooks headers). Rotate secrets with an overlap period.
- **Delivery:** at least once. Retry with exponential backoff for about 24 h on non-2xx responses or timeouts
  (10 s). Disable an endpoint after repeated failures and tell the owner. Keep a delivery log the customer can see
  and replay from.
- Register only HTTPS endpoints. Resolve and block private IP ranges (SSRF). Never put secrets in payloads.

## Receiving webhooks
- Verify the signature over the **raw** body before parsing, using a constant-time comparison, and reject
  timestamps more than 5 minutes old.
- Respond `2xx` fast, then process asynchronously from a queue. Dedupe by event ID, because the same event will
  arrive twice.
- Never trust the payload for anything important. Fetch the object from the provider's API.

## Calling someone else's API (clients)
- Use the provider's official SDK if it is maintained. Otherwise write one thin typed client in the adapter
  package (`internal/<provider>`, `src/<provider>`). Business code depends on an interface, never on the SDK
  directly.
- Every call has a timeout, retries with backoff and jitter only on idempotent calls or 429/503 (honouring
  `Retry-After`), and a circuit breaker for hot paths.
- Paginate fully, respect rate limits (a client-side limiter for bulk jobs), and log the provider's request ID.
- Store provider IDs. Keep your own data model, and map at the edge.
- Tests use recorded fixtures or a fake server, never the live API. Run one opt-in smoke test against the
  provider's sandbox in CI with a sandbox key.
- Read the provider's terms: rate limits, data use, and what you may store and for how long.

## OAuth and API keys
- **Users connecting their account:** OAuth 2.1 with authorization code + PKCE, `state`, exact redirect-URI
  matching, and the minimal scopes. Store refresh tokens encrypted, refresh before expiry, and handle revocation.
- **Your service calling an API:** client credentials, or a scoped API key from the secret manager, with one key
  per environment and per integration.
- **Issuing keys to your customers:** show a key once, store only its hash, give it a visible prefix (`sk_live_`)
  so secret scanners can find it, and support scopes, expiry, rotation and a last-used timestamp.

## SDKs you publish
- Generate them from OpenAPI, then add a hand-written ergonomic layer only where it helps (pagination iterators,
  retries, webhook verification).
- Semver, with a changelog, typed errors carrying the problem details and the request ID, and no global state.
