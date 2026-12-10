# Design review checklist

Run this on a design doc or ADR before building. Answer each item in a line, or mark it N/A with the reason.
Findings go into the ADR's consequences or into follow-up tasks.

## Problem and scope
- [ ] The user problem and success measure are written down.
- [ ] Non-goals are listed.
- [ ] Non-functional targets are stated: availability, p95 latency, RPO/RTO, cost ceiling, accessibility.

## Data
- [ ] An entity diagram, with ownership of each table by one feature.
- [ ] Constraints are in the database: keys, FKs, checks, NOT NULL.
- [ ] Migrations are expand → contract; any backfill plan is written down.
- [ ] PII is identified, minimised, protected (encrypted where needed) and has a retention and deletion path.
- [ ] Growth over 12 months is estimated, with indexes planned for the main queries.

## Contracts
- [ ] OpenAPI, MCP tool or CLI changes are written first and reviewed (`integrations`).
- [ ] They are backwards-compatible, or versioned with a deprecation plan.
- [ ] Errors, pagination, idempotency and rate limits are defined.

## Failure modes
- [ ] For each dependency: what happens when it is slow, down or wrong? Timeouts, retries, fallbacks.
- [ ] Partial failures: no half-written state (transactions, outbox, idempotent consumers).
- [ ] Load: the expected peak, plus how it degrades past that (shed, queue, rate-limit).

## Security (light STRIDE)
- [ ] **Spoofing:** how every caller is authenticated, users and services alike.
- [ ] **Tampering:** input validated at the edge, signatures on webhooks.
- [ ] **Repudiation:** audit log for sensitive actions.
- [ ] **Information disclosure:** per-object authorisation, no secrets in logs or URLs, encryption in transit and at rest.
- [ ] **Denial of service:** size, time and rate limits.
- [ ] **Elevation of privilege:** least-privilege roles, admin paths separated.
- [ ] Third parties and AI: what data leaves, and whether model or tool output is treated as untrusted.

## Operations
- [ ] Deploy and rollback steps, feature flags for risky changes, and migrations safe to run before the code.
- [ ] Logs, metrics, traces and alerts tied to the targets above.
- [ ] Backups and a tested restore.
- [ ] A runbook entry for the likely incidents.
- [ ] Cost estimate at today's load and at 10×.

## Reversibility
- [ ] Which parts are one-way doors? Are they the minimum?
- [ ] The exit path for any vendor: export, standards, migration effort.

## People
- [ ] Who runs it. Is the team able to operate this stack?
- [ ] Docs to write or update: the product docs' how-it-works, the API docs, a runbook (`product-docs`).
