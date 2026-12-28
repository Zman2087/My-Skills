# My-Skills

A portable skill set that makes every coding agent work the same way. Install it once and Claude Code, Codex, Gemini CLI, Cursor, OpenCode and Copilot all follow one engineering contract, the same project templates, the same security review and the same maintenance routine, in Go, Python, Java, TypeScript, SQL, HTML and CSS. They also share the same procedures for dev containers, local LLMs and agent setups, and the same design standard for websites that look **made, not generated**.

The point is consistency: ask any agent for a microservice, a full-stack app, a dependency upgrade, a dev container, a local model or a landing page, and you get the same shape, the same commands and the same checks every time.

- **One format:** every skill is `skills/<name>/SKILL.md` in the open Agent Skills format (`name` + `description` frontmatter, with scripts and references beside it).
- **One rule file:** `AGENTS.md` holds the house rules and a skill index. It is linked or imported into each harness's global instructions.
- **One installer:** `./install.sh` links the skills into every agent on the machine. `--project` copies them into a repo for cloud agents and CI.

## See it work

Each video is 60 seconds: 15 seconds of the AI-generated page, the agent at work, then 15 seconds of the finished page, with the real check results. Click a preview to watch the full video with sound.

| `slop-fix`: a generated café page, edited | `website-build`: a pottery studio, built from a one-line brief |
|---|---|
| [![Before and after: the café page](examples/01-slop-fix/media/preview.webp)](examples/01-slop-fix/media/promo.mp4) | [![Before and after: the pottery studio](examples/02-scroll-craft-build/media/preview.webp)](examples/02-scroll-craft-build/media/promo.mp4) |
| [▶ Watch the 60 s video](examples/01-slop-fix/media/promo.mp4) · slopscan 38 → 0 fails | [▶ Watch the 60 s video](examples/02-scroll-craft-build/media/promo.mp4) · slopscan 16 → 0 fails |

The page footage is captured frame by frame by `scripts/demo-capture.mjs`, so every frame is sharp and the scroll is even. See [`examples/`](examples/) for the source, the plans, the lint results and the raw before and after films.

### A V12, from the road to the crankshaft (film, 3D, drag and click)

[![A coupe on a mountain road, then its V12 coming apart](examples/04-exploded-engine/media/preview.webp)](examples/04-exploded-engine/media/v12-engine.mp4)

`website-build` + `motion-dev` + `nano-banana`: built like a car commercial, from one round of intake questions. A drone shot of a coupe on a mountain pass plays (AI film of a fictional car), then your scroll drives it into the engine bay, where the filmed engine becomes a 3D V12 built in code and lifts out of the car. It comes apart slowly; drag it any way and click parts to see what they do. [How it's made](examples/04-exploded-engine/README.md).

### A travel brand site (recipe B)

[![A small-group travel site: a layered hero with a trip finder, then a route map that draws as you scroll](examples/media/travel-site.webp)](examples/media/travel-site.mp4)

`website-build` recipe B, the service brand site: a layered hero that settles into a card with a trip finder, destination tiles, a route map that draws stop by stop while photo cards deal in, tour cards from one data file, and an enquiry. A fictional brand; images made with AI. [▶ Watch the 48 s scroll](examples/media/travel-site.mp4) · [the recipe](skills/website-build/references/recipes.md). The page's source isn't in this repo; the recipe is how to build one.

## What you get

Real output from the templates and skills, trimmed. Everything below was run, not written by hand.

<details>
<summary><b>API</b> (<code>new-app</code> go-service, python-service, java-service or node-service): JSON, problem details, request IDs</summary>

```text
$ curl -si -X POST localhost:8080/v1/notes -H "Content-Type: application/json" -d '{"title":"Groceries","body":"Milk, eggs, bread"}'
HTTP/1.1 201 Created
Content-Type: application/json
Location: /v1/notes/01a25dff-2715-7664-a2ae-cf548541fdae
X-Request-Id: ae09ed83-9746-4386-bb78-e24ee7b749da

{"id":"01a25dff-2715-7664-a2ae-cf548541fdae","title":"Groceries","body":"Milk, eggs, bread","created_at":"2026-12-10T03:28:52.501419Z","updated_at":"2026-12-10T03:28:52.501419Z"}

$ curl -si -X POST localhost:8080/v1/notes -H "Content-Type: application/json" -d '{"title":""}'
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json

{"type":"https://example.com/problems/validation-error","title":"Validation failed","status":422,"detail":"One or more fields are invalid.","instance":"/v1/notes","errors":[{"field":"title","message":"is required"}]}
```
</details>

<details>
<summary><b>MCP server</b> (<code>new-app</code> mcp-server + <code>integrations</code>): honest tool hints, structured results, errors the model can act on</summary>

```text
tools/list            list_notes, get_note: read-only · create_note: writes · update_note, delete_note: destructive, idempotent

tools/call create_note {"title":"Demo note","body":"Created over MCP stdio by the demo client."}
  content:            "Created note 01a25dea-…: Demo note"
  structuredContent:  {"id":"01a25dea-4d08-7f64-983e-dea451dbdeb7","title":"Demo note","body_truncated":false, …}

tools/call get_note {"id":"0190f3a0-0000-7000-8000-00000000dead"}
  isError: true       "No note has id 0190f3a0-…dead. Call list_notes to find valid ids."

HTTP mode (MCP_TRANSPORT=http): no token → 401 · foreign Origin → 403 · stdout carries only JSON-RPC, logs go to stderr
```
</details>

<details>
<summary><b>CLI</b> (<code>new-app</code> cli): tables for people, JSON for scripts, exit codes that mean something</summary>

```text
$ notes-cli list --output table
ID                                    TITLE          UPDATED
01a25df0-f245-70d2-8849-47de4f50038f  Meeting notes  2026-12-10 03:13 UTC
01a25df0-f237-70a7-a634-6d929802c0f7  Groceries      2026-12-10 03:13 UTC

$ notes-cli get 01960000-0000-7000-8000-00000000ffff; echo "exit code: $?"
notes-cli: note "01960000-0000-7000-8000-00000000ffff" not found
Run 'notes-cli list' to see the IDs of existing notes.
exit code: 4

$ notes-cli delete "$id" < /dev/null; echo "exit code: $?"
notes-cli: refusing to delete without confirmation: stdin is not a terminal; pass --yes to delete without asking
exit code: 2
```
</details>

<details>
<summary><b>Product docs</b> (<code>product-docs</code>): a docs site with API, MCP and CLI references generated from the real thing</summary>

| Home | MCP tools reference (from the running server) |
|---|---|
| ![Docs home](examples/03-product-docs/media/docs-home.jpg) | ![Generated MCP tools table](examples/03-product-docs/media/docs-tools.jpg) |

```text
$ node skills/product-docs/engine/build.mjs --src docs-src --out docs
Built 14 pages into docs (34 file(s) changed).

$ head -5 docs/llms.txt
# Notes docs
> How to use Notes: run it, write and find notes, and use it from your code, the command line or your AI assistant.
```

Source and every page: [examples/03-product-docs](examples/03-product-docs/README.md).
</details>

<details>
<summary><b>Mobile</b> (<code>mobile-app</code> + <code>new-app</code> expo-app or flutter-app): the same notes app, tested and scanned from the first commit</summary>

| Expo (React Native) | Flutter |
|---|---|
| <img src="skills/mobile-app/media/expo-web.jpg" width="240" alt="Notes list in the Expo app"> | <img src="skills/mobile-app/media/flutter-web.jpg" width="240" alt="Notes list in the Flutter app"> |

```text
expo-app      Tests: 40 passed · lines 95.8% · expo-doctor 20/20 · web, android, ios bundles exported · security-scan: PASS
flutter-app   flutter analyze: No issues found! · 30 tests passed · lines 88.2% · ✓ Built build/web · security-scan: PASS
```

Screens shown are the web builds at phone size, run against a fake API. Store builds need your own developer accounts
and signing keys, so the templates stop at a checked, buildable project.
</details>

<details>
<summary><b>Architecture</b> (<code>architecture</code>): decisions written down as short ADRs, with the trade-off said out loud</summary>

From the mcp-server template's `docs/adr/0002-mcp-transports-and-auth.md`:

```markdown
## Decision
- **stdio by default.** The client starts the process; there is no port to protect. Logs go to stderr because stdout carries the protocol.
- **Streamable HTTP, stateless, on `POST /mcp`** when `MCP_TRANSPORT=http`. Bound to `127.0.0.1` by default.
- **Expected failures are tool results with `isError: true`** (not found, validation, API down), so the model can recover.

## Consequences
Scaling HTTP mode horizontally is trivial (no session state), but server-to-client notifications and resumable
streams are not available; add sessions with an event store if a tool ever needs them.
```
</details>

<details>
<summary><b>Motion</b> (<code>motion-dev</code>): every motion.dev example catalogued, with tested recipes, and a check for new ones</summary>

```text
$ node skills/motion-dev/scripts/check-examples.mjs
555 examples (186 free, 369 Motion+) {"JavaScript":133,"React":258,"Vue":164}
catalogue: 555 examples
0 differences: the catalogue is up to date.
```

18 technique groups (scroll-linked, layout, drag, text, SVG, 3D and more), each with a vanilla and a React recipe. The
recipes run together in `skills/motion-dev/examples/gallery.html`, which passes 28 of 28 headless checks, including
reduced motion and no-JS. When motion.dev adds an example, the checker prints a draft row for it.
</details>

## Install

```bash
git clone https://github.com/<you>/My-Skills ~/My-Skills
cd ~/My-Skills
./install.sh            # every agent on this machine (add --plugins for the suggested Claude Code plugins)
./install.sh --project ~/code/some-site   # bake into one repo (cloud agents, Codex web, CI, teammates)
./install.sh --dry-run  # show what it would do
./install.sh --uninstall
```

Skills are **symlinked**, so editing a file in this repo updates every agent at once. Existing skill folders with the same name are moved into a `.my-skills-backup-<time>` folder, never deleted.

| Harness | Skills from | House rules from |
|---|---|---|
| Claude Code | `~/.claude/skills` (or the plugin: `/plugin marketplace add <you>/My-Skills`) | `~/.claude/CLAUDE.md` imports `AGENTS.md` |
| Codex CLI | `~/.agents/skills`, `~/.codex/skills` | `~/.codex/AGENTS.md` |
| Gemini CLI / Antigravity | `~/.gemini/skills`, `~/.agents/skills` | `~/.gemini/GEMINI.md` |
| OpenCode | `~/.claude/skills`, `~/.agents/skills` | `~/.agents/AGENTS.md`, `~/.config/opencode/AGENTS.md` |
| Cursor / Copilot | `~/.claude/skills`, `~/.agents/skills`; project: `.agents/skills` | project: `.cursor/rules/my-skills.mdc`, `.github/copilot-instructions.md` |
| Anything else | point it at `AGENTS.md`; it lists each skill by path | |

Harnesses that copy rules instead of importing them need `./install.sh` re-run after `AGENTS.md` changes.

### Private extras
Keep your own brand, client or business skills out of this repo: put them in a separate folder (`<dir>/skills/<name>/SKILL.md`, plus an optional `<dir>/AGENTS.md`) and list the folder in `~/.config/my-skills/extra-dirs`. `install.sh` links and loads them on that machine only and never copies them into projects.

## Skills

### Engineering (every repo, every change)
| Skill | What it does |
|---|---|
| `start-to-finish` | The conductor: picks the track (site, service, app, mobile, MCP, CLI), then runs brief → architecture → scaffold → build in slices → design → docs → security → release → maintain, with a gate at each stage |
| `architecture` | Decision method, house defaults with when to deviate (modular monolith, Postgres, REST + OpenAPI, queues, auth, hosting, mobile, AI), ADR template, C4 diagrams as Mermaid, design-review checklist with a STRIDE pass |
| `eng-standards` | The work loop (orient → baseline → test first → `make check` → security review → docs → commit) and the contract: repo shape, identical `make` targets, layering, env config, `/healthz` `/readyz` `/version`, RFC 9457 errors, JSON logs, timeouts, pagination |
| `secure-code` | OWASP-based checklist per language, `security-scan.sh` (gitleaks, semgrep, osv-scanner, govulncheck, gosec, pip-audit, bandit, npm audit, SpotBugs, trivy; local or via Docker), and the review gate |
| `new-app` | Scaffolds new projects from templates: `go-service`, `python-service`, `java-service`, `node-service`, `web-app`, `fullstack`, `mcp-server`, `cli`, `expo-app`, `flutter-app`. Same folder structure (one package per feature + `http`/`postgres` adapters), same make targets, tests, Dockerfile, dev container, CI, Renovate and pre-commit |
| `integrations` | APIs, MCP servers, CLIs, webhooks, API clients, OAuth and SDKs: contract first, one error shape, least-privilege auth, retries and idempotency, versioning, security checklist |
| `mobile-app` | React Native (Expo) and Flutter: choosing, feature-first structure, state, navigation, secure storage, offline, accessibility, testing, store release checklist |
| `product-docs` | Product docs sites from Markdown (search, tabs, steps, dark mode, llms.txt), with API, MCP and CLI references generated from OpenAPI, the running server and `--help` |
| `maintain` | Patch and upgrade policy (SLAs, cadence), Renovate setup, per-ecosystem upgrade steps, CVE triage, runtime upgrades |
| `lang-go`, `lang-python`, `lang-java`, `lang-typescript`, `lang-sql`, `lang-html-css` | House style per language on top of the contract |
| `dev-env` | Standard dev containers (`add-devcontainer.sh`), toolchain managers, "works on my machine" fixes |
| `local-llm` | `llm-fit.mjs` reads CPU, RAM, GPU/VRAM and disk, picks a runtime + model + quantisation that fit, then install, verify (tokens/s, GPU split) and one OpenAI-compatible endpoint |
| `agent-workflows` | AGENTS.md, MCP config, hooks, CI review agent, scheduled agents and multi-agent rules, so agent setups behave the same everywhere |

**Security review, every time.** `install.sh` registers a Claude Code Stop hook: if a session has changed code in a git repo and the changes haven't been reviewed, Claude must run `/security-review` and the scan, fix findings, and mark the change set reviewed before it can finish. Other agents get the same rule through `AGENTS.md`, and every template enforces it again with pre-commit (gitleaks) and CI (`security.yml`, nightly). Opt out per shell with `MY_SKILLS_SECURITY_GATE=off`, or install with `--no-hooks`. If you install as a Claude Code plugin, the plugin registers the same hook; use one install method, not both.

### Security audits
| Skill | What it does | Source |
|---|---|---|
| `security-audit` | Cloudflare's defensive audit workflow: diff review, guidance, and full multi-agent audits (unit review, cross-unit pass, optional OSV dependency check that asks before any network use), with validators for findings and coverage. Needs Node 18+, git and a harness with sub-agents | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) (MIT) |

### Documents, testing, MCP and skills (from Anthropic)
| Skill | What it does | Source |
|---|---|---|
| `docx` | Create and edit Word documents: layouts, tables, tracked changes and comments, with validation scripts | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `pdf` | Read and extract text and tables, merge and split, fill forms, create PDFs | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `pptx` | Create, edit and read slide decks, with thumbnail previews to check the result | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `xlsx` | Spreadsheets with working formulas, formatting and charts; formula recalculation and error checks | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `webapp-testing` | Playwright scripts for local web apps: start the servers, drive the page, take screenshots, read console logs. Pairs with `site-qa` | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `mcp-builder` | How to design an MCP server that agents use well, then build it (TypeScript or Python) and write evaluations | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |
| `skill-creator` | Write or improve a skill, then test that it triggers and works, with eval and description-tuning scripts | [anthropics/skills](https://github.com/anthropics/skills) (Apache-2.0) |

### Web design (scroll-craft is the standard)
New pages: `website-build`. Existing pages: `slop-fix`.

| Skill | What it does | Source |
|---|---|---|
| `website-build` | scroll-craft-led pipeline: brief → journey, grammar, feeling curve, peak → floor → assets → build → motion → QA → preview-first ship | this repo |
| `slop-fix` | Professional edits to existing pages: before record, `slopscan.mjs`, scroll-craft diagnosis, ranked fixes (`references/fixes.md`), before/after proof | this repo |
| `scroll-craft` | **The standard.** Journey, grammar, feeling curve, one peak, signature move, depth hero, fingerprint gate, scroll verification harness. House overrides at the top come from `patches/scroll-craft-house.md` | [nateherkai/scroll-craft](https://github.com/nateherkai/scroll-craft) (MIT) |
| `hallmark` | Art direction and the anti-"AI-generated" floor, `sloplint.mjs`, a CC-licensed photo library | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) (MIT) |
| `motion-dev` | [Motion](https://motion.dev) 15.0.2 house rules, bundled self-hosted build, `scroll-smooth.js`, the fold-back rule | this repo + Motion (MIT) |
| `nano-banana` | [Nano Banana 3](https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/) images: plates, exploded layers, depth planes, cut-outs (paid; asks first) | this repo |
| `site-qa` | The done gate for pages: sloplint, slopscan, `clip-check.mjs`, screenshots, reduced motion, Lighthouse | this repo |

### Video
| Skill | What it does | Source |
|---|---|---|
| `explainer-video` | Turns a topic or script into a narrated 1080p explainer, wide or vertical, drawn in code (133 templates), plus thumbnails. The first run downloads the engine (about 200 MB) at one reviewed commit. Needs Node 20+, Python 3, ffmpeg and Chrome. The free voice is an online service: see the house notes in the skill before using it for private or paid work | [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) (MIT) |

### Search and AI visibility
| Skill | What it does | Source |
|---|---|---|
| `seo` | Honest SEO for small and local sites: `seo-crawl.mjs` (robots.txt, sitemaps, titles, descriptions, H1, canonical, noindex, JSON-LD, alt text, thin pages, duplicates), local search, Search Console and Bing, what to measure and realistic timing | this repo |
| `ai-search` | Getting found and cited by AI assistants: `ai-check.mjs` (robots.txt per AI crawler, search vs training; llms.txt; text readable without JavaScript; the business entity in JSON-LD), liftable facts, consistent entity, mentions elsewhere, and a monthly prompt-test log | this repo |

## Requirements
- git, make, Node 20+, Docker (runs the security scanners and Java builds when they aren't installed locally). For the templates: Go, uv (Python), a JDK or Docker (Java), Node. For web work: ffmpeg, cwebp, Playwright + Chromium (`npm i -g playwright && npx playwright install chromium`). `install.sh` reports what's missing.
- Optional: a Google AI Studio key for `nano-banana` in `~/.config/my-skills/gemini-api-key` (chmod 600) or `GEMINI_API_KEY`. Never commit it.
- Suggested Claude Code plugins (`plugins.txt`, installed with `--plugins`).

## Keeping it current
- **Edit a skill:** change it here and commit. Every linked agent sees it immediately.
- **Made a skill somewhere else?** `scripts/capture.sh` pulls real (non-linked) skill folders from `~/.claude/skills` and `~/.agents/skills` into the repo and re-links them. Check the diff before committing: anything private belongs in an extras folder.
- **Upstream updates** (hallmark, scroll-craft, security-audit, explainer-video and the Anthropic skills): `scripts/update-upstream.sh` shows changes, `--apply` pulls them and re-applies the house overrides in `patches/` (`scripts/apply-house.sh`): `<skill>-house.md` text for SKILL.md and `<skill>-house.patch` code fixes (security hardening for the Anthropic skills). Pins live in `upstream.tsv`. Change house rules for an upstream skill in `patches/<skill>-house.md`, never in its SKILL.md. `explainer-video` also pins the engine it downloads, in `patches/explainer-video-house.patch`: read the upstream changes, then move that pin by hand.
- **Before committing:** `node scripts/validate.mjs` checks frontmatter and scans for secrets.
- **Examples:** `scripts/demo-capture.mjs <site> <out> --video --webp` records screenshots, a scroll video and a full-width README preview (animated WebP, 15 fps; needs `img2webp` from libwebp) the same way every time.

## Licence
MIT for this repo's own files (`LICENSE`). Vendored skills keep their own licences: `skills/hallmark/LICENSE`, `skills/scroll-craft/LICENSE`, `skills/security-audit/LICENSE`, `skills/explainer-video/LICENSE`, `skills/motion-dev/vendor/motion/LICENSE.md` (all MIT); `docx`, `pdf`, `pptx`, `xlsx`, `webapp-testing`, `mcp-builder` and `skill-creator` are Anthropic's, under Apache-2.0 (`skills/<name>/LICENSE.txt`), with small security fixes kept in `patches/*-house.patch`. Example photos are credited in each example's `CREDITS.md`.
