# House rules (My-Skills)

Read by every coding agent (Claude Code, Codex, Gemini CLI, Cursor, OpenCode, Copilot). Skills live in `skills/<name>/SKILL.md`. **Load the ones that match the task before starting, and follow them.** If your harness has no skill loader, open the files directly.

## Always (any repo, any change)
1. **`eng-standards`**: the work loop for all code: orient → baseline → plan → test first → implement → `make check` → **security review** → docs → Conventional Commit on a branch → report. Existing repos' conventions win; the contract fills gaps.
2. **`secure-code`**: every change to code, dependencies, SQL, Docker or CI ends with a security review. In Claude Code run `/security-review` (a Stop hook enforces it), then `secure-code/scripts/mark-reviewed.sh`. In any other agent, walk the `secure-code` checklist on the diff and run `secure-code/scripts/security-scan.sh`. Fix real findings; explain any you leave.
3. The language skill for the code you touch.

## Skill index
| Task | Skill |
|---|---|
| Starting or driving a whole project (idea → release), or unsure which skill | `start-to-finish` |
| Architecture, stack or design decisions, ADRs, design reviews | `architecture` |
| Any code change, review or debugging | `eng-standards` + `secure-code` + the language skill |
| Security audit, pen test or vulnerability review of a whole codebase, service or PR | `security-audit` |
| New app, service, microservice, API or full-stack project | `new-app` (templates: go, python, java, node, web, fullstack, mcp-server, cli, expo-app, flutter-app) |
| APIs, MCP servers, CLIs, webhooks, OAuth, third-party integrations | `integrations` |
| Mobile apps (React Native / Expo, Flutter) | `mobile-app` |
| Product documentation, API / MCP / CLI docs, docs sites, llms.txt | `product-docs` |
| Showing up on Google and Bing: audits, titles, structured data, local SEO, Search Console | `seo` |
| Getting found and cited by AI assistants (ChatGPT, Perplexity, Claude, AI Overviews), AI bots in robots.txt | `ai-search` (with `seo`) |
| Go / Python / Java / TypeScript & JS / SQL & migrations / HTML & CSS | `lang-go` / `lang-python` / `lang-java` / `lang-typescript` / `lang-sql` / `lang-html-css` |
| Dependency updates, CVEs, runtime upgrades, routine maintenance | `maintain` |
| Dev containers, toolchains, onboarding a machine | `dev-env` |
| Install or choose a local / self-hosted LLM | `local-llm` |
| AGENTS.md, MCP, hooks, CI review agents, scheduled agents | `agent-workflows` |
| New marketing site, landing page or demo (incl. a demo for a real business: their brand, rebranded recipe) | `website-build` (scroll-craft led) |
| Fixing an existing page that looks generated | `slop-fix` |
| The standard for marketing pages | `scroll-craft` |
| Art direction and the anti-"AI-made" floor | `hallmark` |
| Animation, scroll-linked effects | `motion-dev` |
| Generated or edited images | `nano-banana` (paid: ask first) |
| Narrated explainer videos, Shorts, motion graphics and video thumbnails drawn in code | `explainer-video` |
| Front-end QA before calling a page done | `site-qa` |
| Driving a local web app in a browser to test it (Playwright scripts, screenshots, logs) | `webapp-testing` |
| Designing and building an MCP server (tool design, then build and evaluate) | `mcp-builder` (with `integrations` and the `new-app` mcp-server template) |
| Word documents: create, edit, tracked changes, comments | `docx` |
| PDFs: read, extract, merge, split, fill forms, create | `pdf` |
| Slide decks: create, edit, read .pptx | `pptx` |
| Spreadsheets: create, edit, formulas, charts, clean data (.xlsx, .csv) | `xlsx` |
| Writing, editing or testing a skill in this repo | `skill-creator` |

## How to work
- **Decide and act.** Don't hand the user lists of options. Pick what fits these rules, do it, then report briefly.
- Only bring back what really needs the user, as one short list with a recommended default for each: spending money (paid APIs, image or video generation), creating accounts, messages to outside people, putting anything live, large downloads (> 10 GB) or admin installs, and facts only the user can confirm.
- Prefer the non-destructive choice: branch rather than overwrite, back up before replacing, commit rather than discard. Never push to `main`, force-push or deploy unless asked.
- Verify before claiming done (run it, test it, screenshot it, read the output). Report failures plainly, with the output.

## Content
- Plain, warm, short sentences. No hype ("revolutionary", "10x", "game-changing", "elevate", "seamless").
- **Never invent facts:** no fake reviews, logos, stats, benchmarks, addresses or promises. Use visible placeholders like `[phone]` and list them.
- AI-made images are labelled ("Images made with AI") and match the real product. Shipped pages never name the tools or models that made them (`website-build` step 4).
- Never print, log or commit secrets. Keys live in `~/.config/my-skills/` (chmod 600), env vars or a secret manager.

## Web defaults (details in the skills)
- **scroll-craft is the standard** for marketing pages: new ones with `website-build`, existing ones with `slop-fix`. Nothing ships that reads as generated: `slopscan` and `sloplint` at 0 FAIL, and look at the contact sheet.
- Static HTML + CSS + vanilla JS for sites; apps use the `web-app` template. No CDNs except Google Fonts.
- Motion 15 for animation. Transform and opacity only. Reduced motion and no-JS show the finished page. Whatever opens out folds back in.
- Deploy to a preview first; production only when the user says "go live".
