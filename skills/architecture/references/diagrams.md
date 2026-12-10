# Architecture diagrams as code

Keep the diagrams in `docs/architecture/*.md` as Mermaid, so they diff in reviews and render on GitHub. Export to
SVG for the docs site only when it needs one: `npx -y @mermaid-js/mermaid-cli -i in.mmd -o out.svg`.

## Context (C4 level 1): who uses the system and what it talks to
```mermaid
flowchart LR
  user([User]) -->|uses, HTTPS| app[Notes app]
  assistant([AI assistant]) -->|MCP| mcp[Notes MCP server]
  mcp -->|HTTPS + token| app
  app -->|sends email| email[(Email provider)]
```

## Container (C4 level 2): the deployable parts and how they talk
```mermaid
flowchart LR
  web[Web app<br/>React + Vite] -->|JSON / HTTPS| api[API<br/>Go, notes + http + postgres packages]
  cli[CLI<br/>Go binary] -->|JSON / HTTPS| api
  mcp[MCP server<br/>TypeScript, stdio or HTTP] -->|JSON / HTTPS| api
  api -->|SQL| db[(PostgreSQL)]
  api -->|enqueue| jobs[(Job queue in Postgres)]
  worker[Worker] -->|dequeue| jobs
```

## Sequence: one tricky flow per diagram
```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant D as Postgres
  C->>A: POST /v1/notes (Idempotency-Key)
  A->>D: insert note + outbox row (one transaction)
  A-->>C: 201 Created + Location
  Note over A,D: a worker publishes the outbox rows as events
```

Rules:
- One diagram, one question.
- Label every arrow with what flows and the protocol.
- Show trust boundaries.
- Keep it under about 12 boxes.
- Update the diagrams in the same PR as the change.
