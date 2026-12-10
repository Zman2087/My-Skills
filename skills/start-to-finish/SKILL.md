---
name: start-to-finish
description: Use when starting or driving a whole project from idea to release, or when unsure which skill applies - "build me an app", "I have an idea for…", "take this from zero to shipped", "what's next on this project", a new product, SaaS, mobile app, API, MCP server, CLI, website or internal tool. Routes the work through the right skills in order (brief, architecture, scaffold, build, design, docs, security, release, maintain) with a gate at each stage, so any agent gets a developer from start to finish the same way.
---

# Start to finish

The conductor. It doesn't replace the other skills: it decides which one runs when, and doesn't move on until each
stage's gate is met. Keep a short `PLAN.md` (or the agent's task list) with the stages below, and tick them off.

## 0. Pick the track
| The user wants… | Track | Lead skills |
|---|---|---|
| A marketing site, landing page or demo | Site | `website-build` (or `slop-fix` for an existing page) |
| An API or backend service | Service | `new-app` (`*-service`), `integrations` |
| A web app with a UI | App | `new-app` (`fullstack` or `web-app` + a service) |
| A mobile app | Mobile | `mobile-app` (+ a service if it has a backend) |
| An AI-assistant integration | MCP | `integrations` → `new-app` (`mcp-server`) |
| A command-line tool | CLI | `integrations` → `new-app` (`cli`) |
| A change to an existing repo | Change | `eng-standards` work loop (skip stages 1–3) |
| A local model | Local LLM | `local-llm` |

A product often needs several tracks: an API, plus a web app, mobile app, MCP server and docs. Build the API first,
since everything else is a client of its contract.

## 1. Brief (gate: the user agrees in one message)
Ask everything that changes the build in **one round** before starting, each question with a recommended default
(the Site track uses `website-build/references/intake.md`). After that round, decide and build.
Write five lines: who it's for, the problem, the one core task, what "done" looks like for v1, and constraints
(deadline, budget, platforms, compliance). Ask only for facts only the user knows (money, accounts, audience,
compliance). Decide everything else and state it.

## 2. Architecture (gate: ADR 0002+ written)
`architecture`: drivers, house defaults, a decision per one-way door, a C4 context and container diagram, and
non-functional targets. Contracts next (`integrations`): `api/openapi.yaml`, the MCP tool list and the CLI command
list, before the code.

## 3. Scaffold (gate: `make check` green on the empty app)
`new-app` with the chosen templates, `dev-env` for the container, and `agent-workflows` for `AGENTS.md`, CI review
and hooks. Replace the example `notes` feature with the first real feature (`eng-standards` → Adding a feature).

## 4. Build in slices (gate per slice: tests, `make check`, security review, docs updated)
One user-visible slice at a time, end to end: migration, feature package, adapters, UI, tests, docs.
`eng-standards` work loop with the language skill (`lang-*`, `mobile-app`). Never more than ~400 lines per change.

## 5. Design and UX (gate: `site-qa` passes, design ADR recorded)
Design tokens and components decided once (`hallmark`, `lang-html-css`; `mobile-app` for platform conventions),
motion via `motion-dev`, and accessibility (WCAG 2.2 AA). Marketing pages via `website-build`; check with
`site-qa` (desktop, phone, reduced motion, no-JS).

## 6. Docs (gate: `make docs-check` green, placeholders listed)
`product-docs`: quickstart, how it works, task guides, generated API/MCP/CLI references, troubleshooting, and
`llms.txt`.

## 7. Security and quality (gate: clean scan, review recorded)
`secure-code`: `/security-review` (or the checklist), `security-scan.sh`, the design-review security pass
(`architecture`), dependency pins, secrets only in env or a manager. Load or smoke tests against the
non-functional targets.

## 8. Release (gate: the user's explicit go-ahead to go live)
Preview or staging deploy first, with a smoke test there. Production, app-store submission or package publishing
only when the user says so. Tag the release, update `CHANGELOG.md` and the docs changelog, and keep a rollback
ready.

## 9. Maintain
`maintain`: Renovate/Dependabot policy (7-day minimum release age), monthly patching, runtime upgrades and CVE
triage. Revisit the ADRs whose triggers fire.

## Always
- Decide and act. Bring back only money, accounts, outside messages, going live, and facts only the user can
  confirm, as one short list with a recommended default for each.
- Verify before saying done: run it, test it, screenshot it. Report failures plainly.
- Never invent facts in copy or docs. Placeholders are visible and listed.
