---
name: product-docs
description: Use when writing or updating product documentation for an app, service, API, MCP server or CLI ("write the docs", "document how it works", "API docs", "MCP docs", "docs site", "user guide", "llms.txt"). Produces a searchable docs site plus agent-readable Markdown and llms.txt from Markdown sources in the repo, with the API, MCP and CLI reference pages generated from the contract, the running server and the binary so they never drift.
---

# Product docs

A docs site for a product, built from `docs-src/` in the product's own repo:
- **Guides people read:** what it is, quickstart, how it works, one page per task, troubleshooting.
- **References generated from the source of truth:** the API from `api/openapi.yaml`, MCP tools from the running
  server, CLI commands from `--help`. Never hand-written, so they never drift.
- **Every page twice:** as HTML (search ⌘K, tabs, steps, callouts, copy buttons, dark mode) and as Markdown, plus
  `llms.txt` and `llms-full.txt`, so AI assistants can read the docs as well as people can.

No dependencies: Node 20+ only. Contract: `eng-standards` (docs are part of the change). Writing rules: below and
`references/writing.md`.

## Start
```bash
bash <my-skills>/skills/product-docs/scripts/new-docs.sh "Product name" .   # docs-src/ + make docs / docs-check
```
This copies the starter set (`starter/`): 14 pages in five groups (Start here, Guides, Connect, Run it, Help) and
`docs.config.json` (name, nav groups, header links, footer, accent colours). Delete the pages the product doesn't
need (no API → drop `api` and `api-reference`; no MCP server → drop `connect-assistant` and `mcp-tools`) and remove
them from the config.

## The method (in order)
1. **Read the product, not your memory.** Run it. Read the README, `api/openapi.yaml`, the MCP server's tool list,
   the CLI's `--help`, `.env.example`, the migrations and the UI labels. Every name, label, default and limit in the
   docs must match what ships. Never invent features, numbers, limits, prices or promises; use `[placeholder]` and
   list the gaps for the user.
2. **Know the readers.** Usually three: a user doing a task, a developer integrating (API/CLI), and an AI assistant
   (MCP + llms.txt). Write each page for one of them.
3. **Plan the pages** with Diátaxis: tutorials (quickstart), how-to guides (one task per page, title starts with a
   verb), reference (generated tables), explanation (how it works, design decisions). Don't mix them on one page.
4. **Generate the references:**
   ```bash
   node <skill>/scripts/openapi-to-md.mjs api/openapi.yaml > docs-src/content/api-reference.md
   node <skill>/scripts/mcp-to-md.mjs --name "Product MCP server" -- node dist/main.js > docs-src/content/mcp-tools.md
   node <skill>/scripts/cli-to-md.mjs --commands list,get,create -- ./bin/app > docs-src/content/cli.md
   ```
   If a generated page reads badly, fix the source: the OpenAPI `summary`/`description`, the MCP tool's
   `title`/`description`/argument `.describe()`, or the CLI help text. That improves the product too.
5. **Write the guides** (rules below). Every command and code sample must run as written; run it.
6. **Build and check:** `make docs` (or `node <skill>/engine/build.mjs --src docs-src --out docs`). Open
   `docs/index.html`, use search, check one page at phone width and in dark mode. `make docs-check` in CI fails if
   `docs/` is stale. Commit `docs-src/` and the built `docs/` together.
7. **Report** the pages written, what was generated, and the placeholders the user must fill.

## Page rules
- Title says what the page is for; the front-matter `description` is one sentence a search result could show.
- Open with what the reader will be able to do, then the steps. Requirements before step 1, with versions.
- Steps use `:::steps`; alternatives per platform or language use `:::tabs` (`@tab curl`, `@tab JavaScript`…);
  warnings use `:::warning` and are rare. Real UI labels in **bold**, values in `code`.
- Show the expected result after anything the reader runs ("You should see…").
- Explain how it works honestly: what data goes where, what it stores and for how long, what it never does, its
  limits. Name every outside service that receives data.
- Link instead of repeating. Every page reachable from the nav; no dead links (the engine's tests check).
- Plain, short sentences. No hype words, no "simply"/"just"/"easy". Australian or US spelling, one per site.

## API docs (with `integrations` for the design)
The `api` guide covers: base URL and versions, authentication (header, never query string), a first request in
curl / JavaScript / Python tabs, errors (RFC 9457 example and the request-ID header), pagination, rate limits,
idempotency keys for retried writes, webhooks (payload, signature check, retries) if any, and the deprecation
policy. The `api-reference` page is generated from OpenAPI, so every endpoint needs a `summary`, parameter and
schema `description`s and an `example` on request bodies.

## MCP docs
`connect-assistant` gives copy-paste setup for Claude Code (`claude mcp add …`), Claude Desktop, Cursor and VS Code,
the env vars, a first prompt to try, and what the token can do. `mcp-tools` is generated from the server: every tool
with its arguments, what it returns and whether it is read-only or **destructive** (from the tool annotations).
Add a "prompt recipes" page of plain-words requests that combine tools when the product has more than a few.

## CLI docs
A `cli` guide (install for each OS, authenticate, config file and env vars with precedence, output formats, exit
codes, shell completion) plus the generated `cli` reference.

## Engine
`engine/build.mjs` + `engine/markdown.mjs` (tested: `node --test engine/test/*.test.mjs scripts/test/*.test.mjs`).
Markdown subset: front matter, headings (h2/h3 make "On this page"), lists, tables, code fences, quotes, bold,
italic, links (`other-page.md` links become site links), `<!-- writer's notes -->` (dropped from the output) and the
directives `:::steps`, `:::note|tip|warning|danger Title`, `:::tabs` with `@tab Name`, `:::cards`. Output is static
files with relative links: host the `docs/` folder anywhere (under `/docs/` of the app, a static host, GitHub
Pages). No inline scripts or styles, so a strict CSP works. Set `basePath` in the config to where it is served.
Theme: set `theme.accent*` (keep `accentInk` at 4.5:1 on the light ground) and optionally `theme.font`; add
`docs-src/logo.svg` for a header mark and favicon.
