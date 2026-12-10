---
name: agent-workflows
description: Use when setting up or changing how AI coding agents work on a project or machine: AGENTS.md/CLAUDE.md files, installing these skills into a repo, MCP servers, hooks, subagents, CI review agents (GitHub Actions), scheduled/background agents, or multi-agent workflows. Makes every agent setup produce the same behaviour and keeps agents safe (least privilege, PRs not pushes, no unapproved spend).
---

# Agent workflows: the same agent behaviour everywhere

## 1. Every repo an agent works in
- `AGENTS.md` at the root, the cross-agent standard: short project facts, commands, conventions, gotchas. `CLAUDE.md` and `GEMINI.md` contain just `@AGENTS.md`, so all agents read one file. Template: `templates/AGENTS.md`.
- Skills: `bash <my-skills>/install.sh --project <repo>` copies the skills + house rules into `.agents/skills`, `.claude/skills`, Cursor and Copilot rule files, so cloud agents (which can't see your machine) behave the same. Commit them, or add them in CI before the agent runs.
- Keep `AGENTS.md` under ~150 lines. Facts change: update it in the same PR as the code.

## 2. MCP servers (tools for agents)
- Project scope in `.mcp.json` (committed) for servers the whole team needs; user scope for personal ones. Template: `templates/.mcp.json`.
- **No secrets in the file:** reference env vars (`"${GITHUB_TOKEN}"`). Least privilege: read-only tokens unless writes are the point; a separate token per server.
- Prefer official servers; pin versions (`npx -y @scope/server@x.y.z`); review what a server can do before adding it. Remove servers nobody uses.

## 3. Hooks (enforced behaviour)
- The `secure-code` Stop gate (installed by `install.sh`) makes Claude Code run a security review before finishing with unreviewed code changes.
- Add hooks for things that must *always* happen (formatting after edits, blocking writes to `.env`), not for preferences. Hooks run with the user's permissions: keep them small, readable, and in the repo.

## 4. CI agents (review and fix on GitHub)
- `templates/.github/workflows/agent-review.yml`: on every PR an agent reviews the diff against `AGENTS.md` + `eng-standards` + `secure-code` and comments. It never pushes to the PR branch unless a maintainer asks with a comment.
- Secrets: the model API key as a repo secret; `permissions:` limited to `contents: read`, `pull-requests: write`; never run on `pull_request_target` with checkout of untrusted code.
- Check the action's README for current inputs before using; pin the action to a commit SHA (Renovate).

## 5. Scheduled and background agents
- Same rules as people: work on a branch, open a PR, never push to `main`, never deploy, never spend money (paid APIs, image generation) or message outside people without approval.
- Each job: one written instruction file, an explicit allowlist of tools/commands, a timeout, a lock so runs don't overlap, logs kept, and a dry-run mode. Results land somewhere a human reads (PR, issue, report).
- Typical jobs: weekly `maintain` run (dependency PR), nightly `security-scan` triage, docs drift check.

## 6. Multi-agent work
- Split by independent outputs (one agent per service/template/page), give each the same written spec, and have one reviewer (human or agent) check every result against the spec before merging. Never let two agents edit the same files.
- Each agent's brief: goal, files it owns, the spec, how to verify, what not to touch, what to report.

## 7. Consistency checks
- Golden tasks: keep 3–5 small representative tasks per repo (e.g. "add a field to notes end to end"); after changing skills, prompts or models, run them and diff the results against the last good run.
- Model changes: pin the model per workflow; change it deliberately and re-run the golden tasks.
