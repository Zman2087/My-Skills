---
name: dev-env
description: Use when setting up or fixing a development environment: dev containers (.devcontainer), Codespaces, local toolchains, Docker Compose dev databases, editor settings, pre-commit, or onboarding a new machine/contributor ("set up my dev env", "add a devcontainer", "it works on my machine"). Same container, tools and commands for every language.
---

# Dev environment: one way, every repo

Goal: `git clone` → open in a dev container (or run `make setup`) → `make check` passes. Same on every laptop, Codespace and CI runner.

## Dev container (preferred)
- New apps get `.devcontainer/devcontainer.json` from `new-app`. For an existing repo:
  `bash <my-skills>/skills/dev-env/scripts/add-devcontainer.sh <go|python|java|node> [repo-dir]`
  It merges the shared base (common-utils, GitHub CLI, docker-outside-of-docker, Node LTS, `postCreateCommand: make setup`, port 8080, EditorConfig/YAML/OpenAPI extensions) with the language layer (official `mcr.microsoft.com/devcontainers/<lang>` image + language extensions).
- One container per repo; databases come from `compose.yaml` (`docker compose up -d db`), reached at `host.docker.internal`.
- Pin image major versions (`go:1.26`, `python:3.14`, `java:25`, `javascript-node:24`); Renovate updates them.
- Never bake secrets into the container. Use `.env` (gitignored) or the host's secret store; Codespaces secrets for cloud.

## Without containers
- Toolchain managers, never system installs: Go from go.dev (or `brew`), Python via `uv python install`, Java via SDKMAN/Temurin, Node via `fnm`/`nvm` reading `.nvmrc`.
- `make setup` installs project dependencies **and** pre-commit hooks. Run `make check` to prove the environment.

## Always present (checked by `make setup`)
`git`, `make`, Docker (or Podman with the docker CLI shim), the language toolchain at the repo's pinned version, `pre-commit`, and the security scanners or Docker to run them (`secure-code`).

## Editor
`.editorconfig` (from the templates) is the source of truth for whitespace; `.vscode/extensions.json` recommends extensions only. No personal settings committed.

## Fixing "works on my machine"
1. Compare versions: `make --version`, toolchain version, lockfile changes.
2. Rebuild the dev container without cache.
3. `git clean -xdn` (dry run) to spot stray local files; never delete without looking.
4. Record the fix in README "Troubleshooting".
