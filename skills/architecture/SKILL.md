---
name: architecture
description: Use when making or reviewing an architecture or technical design decision - choosing a stack, database, hosting, monolith vs services, sync vs async, auth, caching, queues, multi-tenancy, web vs mobile, build vs buy - or when asked "what's the best way to build this", "how should I structure this", "design review", "write an ADR", "system design". Gives a decision method, house defaults with when to deviate, ADRs, C4 diagrams and a design-review checklist, so every agent makes the same sound choices and records why.
---

# Architecture and design decisions

Make the decision, write down why, move on. Most choices are reversible and cheap. Spend time only on the
one-way doors: the data model, public contracts, the hosting and data-residency platform, and identity.

## The method (every significant decision)
1. **Frame it.** One sentence: what are we deciding and by when? What happens if we don't decide?
2. **Drivers.** Collect the requirements that actually constrain it, with numbers where possible: users and load,
   latency, availability target, data size and growth, security and compliance (PII, data residency), team skills,
   budget, deadline. Ask the user only for facts only they know: budget, compliance needs, expected scale, team.
   Otherwise assume sensible defaults and state them.
3. **Options.** At least two real options, one of them the house default (`references/defaults.md`). Include "do
   nothing" or "buy" when they are real choices.
4. **Trade-offs.** Score the options against the drivers in a small table. Name the cost of each: run cost, build
   time, operational load, lock-in, and how hard it is to reverse.
5. **Decide.** Pick one and say why in a sentence. Prefer the boring, well-known option unless a driver rules it
   out. Don't hand the user a menu: recommend, and flag only real trade-offs they must own (money, risk,
   compliance).
6. **Record it** as an ADR in `docs/adr/NNNN-title.md` (`references/adr-template.md`): context, decision,
   options considered, consequences, and a revisit trigger ("revisit if writes exceed 1k/s").
7. **Prove it** when the risk is high: a spike or load test of the riskiest assumption before building on it.

## House defaults (details and deviation rules in `references/defaults.md`)
| Decision | Default | Deviate when |
|---|---|---|
| Shape | A **modular monolith**: one deployable app, packaged by feature (`eng-standards` Source layout) | Independent scaling, team ownership or a different runtime is *measured* to be needed. Split out one service at a time |
| Language | Go for services; TypeScript for web and Node teams; Python for data/ML; Java for JVM estates | The team or existing system says otherwise |
| Database | **PostgreSQL** (`lang-sql`) | Analytics at scale (a columnar store, as an addition), a key-value cache (Redis/Valkey), full-text at scale (OpenSearch), files (object storage) |
| API | REST + OpenAPI 3.1, contract first (`integrations`) | Many clients with different shapes (GraphQL); internal streaming (gRPC) |
| Async | None until needed. Then a Postgres-backed job queue, then a broker | Throughput or fan-out the DB can't carry |
| Auth | A managed identity provider or a proven library (OIDC), sessions or short JWTs; never hand-rolled crypto | Regulated environments with mandated IdPs |
| Front end | Static HTML for sites (`website-build`); React + Vite SPA for apps (`new-app` web-app); SSR only for SEO-critical app pages | — |
| Mobile | Expo/React Native for TS teams, Flutter for custom-UI-heavy apps (`mobile-app`); a PWA first if it covers the need | Deep platform features: native |
| AI access | An MCP server over the product's API (`integrations`) | — |
| Hosting | Containers on a managed platform, one region near users, managed Postgres | Data residency, cost at scale or an existing platform |
| Observability | JSON logs + request IDs (built into templates), then metrics and tracing (OpenTelemetry) | — |

## Non-functional targets (state them in the first ADR, test against them)
Availability (e.g. 99.9%), p95 latency per key endpoint, RPO/RTO for data, max page and payload sizes, a cost
ceiling per month, supported browsers and devices, accessibility (WCAG 2.2 AA), and data retention.

## Diagrams
C4 model, kept as code in `docs/architecture/`: a **context** diagram (the system, its users, outside systems)
and a **container** diagram (apps, databases, queues and what talks to what, with protocols). Add a sequence
diagram for each tricky flow. Use Mermaid in Markdown so diffs are reviewable (`references/diagrams.md`). Show
them in the product docs' "How it works" (`product-docs`).

## Design reviews
Before building anything larger than a feature, and before any one-way door, run `references/design-review.md`:
data model, contracts, failure modes, security (a light STRIDE pass), privacy, scale, cost, operations and
reversibility. Record the findings in the ADR.

## UI and product design decisions
Visual and interaction design follow `hallmark` (the art-direction floor), `scroll-craft`/`website-build` for
marketing pages, `motion-dev` for motion, `lang-html-css` for markup and tokens, and `mobile-app` for platform
conventions (Human Interface Guidelines, Material 3). Decide the design system once (tokens, type scale,
components) and record it as an ADR like any other decision.
