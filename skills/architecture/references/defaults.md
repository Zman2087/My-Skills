# House defaults, and when to deviate

Each default is the boring, well-supported choice that fits most small and medium products. To deviate you need a
driver: a measured number, a hard constraint, or a team fact. Record the deviation in an ADR.

## System shape
- **Modular monolith first.** One repo and one deployable, with features as packages and boundaries enforced by
  imports (feature packages never import each other's internals). This gives most of the benefits of services
  without network failures, distributed transactions or deploy choreography.
- **Extract a service** only when one of these holds: it must scale or deploy independently (measured), a separate
  team owns it, it needs a different runtime (ML in Python, for example), or it has a different security or
  compliance boundary. Extract along a feature boundary that already exists in the monolith, behind the same
  interface.
- **Microservices rules** (once you have them): each service owns its data (no shared tables), talks through
  versioned contracts, has timeouts and retries on every call, and is observable end to end. Prefer async events
  between services and sync calls only for queries.

## Data
- **PostgreSQL** for transactional data: relational integrity, JSONB when you need it, full-text search for
  moderate sizes, `LISTEN/NOTIFY` and `SKIP LOCKED` queues. Managed in production, with point-in-time recovery on.
- Add, don't replace:
  - Redis or Valkey for cache, rate limits and ephemeral sessions (never as the only copy of data);
  - object storage (S3-compatible) for files, with pre-signed URLs;
  - OpenSearch or Meilisearch when search relevance or size outgrows Postgres;
  - ClickHouse, BigQuery or DuckDB for analytics, fed from Postgres by CDC or batch;
  - pgvector for embeddings until it measurably isn't enough.
- **Multi-tenancy:** a shared schema with `tenant_id` on every row and row-level security, by default. Schema or
  database per tenant only for strict isolation or per-tenant restore requirements.
- **Migrations:** expand, then contract (`lang-sql`). Never couple a deploy to a destructive migration.
- **IDs:** UUIDv7. **Time:** UTC. **Money:** integer minor units.

## Communication
- Sync HTTP for requests a user waits on. Async (a job queue) for anything slow, retryable or fan-out: email,
  webhooks, imports, AI calls.
- Queue progression: a Postgres-backed queue (River, pg-boss, Procrastinate, db-scheduler/JobRunr), then a managed
  broker (SQS or Pub/Sub), then Kafka or Redpanda only for high-throughput streams with replay.
- Use the outbox pattern when an event must match a DB write. Consumers are idempotent.

## Caching
Measure first. Then, in order: HTTP caching headers and a CDN for public reads, in-process memoisation for hot
config, then Redis with explicit TTLs and invalidation on write. Never cache personalised responses at a shared
layer.

## Identity and access
- Users: a managed IdP (Auth0, Clerk, Cognito, Entra ID, Keycloak self-hosted) via OIDC, or a mature framework
  library. Passkeys and MFA available. Sessions in secure, HttpOnly, SameSite cookies for web, and short-lived
  access tokens plus refresh in secure storage for mobile.
- Authorisation in the service layer: roles to start, then attribute or relationship-based (OpenFGA, Cedar) when
  sharing rules get complex. Check per object.
- Service-to-service: workload identity or mTLS. Short-lived credentials from the platform, not static keys.

## Front end and clients
- Marketing pages: static (`website-build`). Apps: an SPA (React + Vite) talking to the API. Use SSR or a
  framework (Next.js, Remix or Astro) only for SEO-critical or content-heavy app pages, and record that.
- Mobile: start with a responsive PWA if it meets the need (no store review, one codebase). Otherwise Expo or
  React Native (TypeScript teams, shared code with web) or Flutter (custom-UI-heavy apps, Dart teams). Go native
  only for deep platform features (`mobile-app`).
- A desktop app wraps the web app (Tauri preferred over Electron for size and security) only when it needs OS
  access.

## Hosting and operations
- Containers (the templates' Dockerfiles) on a managed platform (Cloud Run, Fly, Render, ECS/Fargate, Azure
  Container Apps, or a PaaS the team knows). Kubernetes only with a platform team, or more than about 10
  services.
- One region near the users. Multi-region only for a measured availability or latency need, and decide data
  residency first.
- Environments: dev, staging, then prod, with infrastructure as code (Terraform/OpenTofu), preview deployments per
  PR, and production changes only on an explicit go-ahead.
- Observability: JSON logs, then RED metrics per endpoint, then OpenTelemetry traces. Define SLOs and alert on
  burn rate, not on every error.
- Backups: automated, encrypted and tested by a restore every quarter. Write the RPO/RTO in the first ADR.

## Build vs buy
Buy (or use managed or open source) for anything that isn't the product's differentiator: auth, payments
(Stripe and similar), email delivery, search infrastructure, monitoring, feature flags. Build the domain. Check
exit costs before buying: data export, open standards, and price at 10× scale.

## AI features
- Call models through one adapter (provider-agnostic), with timeouts, retries and token or cost limits per user.
  Log prompts and outputs only with consent and redaction.
- Retrieval: pgvector plus hybrid search first. Evaluate with a fixed test set before shipping prompt or model
  changes.
- Expose the product to assistants with MCP (`integrations`). Treat model output as untrusted input.
