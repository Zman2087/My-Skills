# <project>: notes for coding agents

Follow the My-Skills contract: load `eng-standards`, `secure-code` and the language skill (`lang-go`, `lang-python`, `lang-java`, `lang-typescript`, `lang-sql`, `lang-html-css`) before changing code.

## Commands
- `make setup` · `make run` · `make check` (must pass before you finish) · `make scan` · `make migrate` · `make upgrade`

## Rules
- Layers: http → service → repository. SQL only in repositories, parameterised.
- API changes start in `api/openapi.yaml`. Errors are RFC 9457 problem+json.
- Config from env vars only (`.env.example`). Never commit secrets.
- Every change: tests → `make check` → security review (`/security-review` in Claude Code, or the `secure-code` checklist + `make scan`) → CHANGELOG → Conventional Commit on a branch. Never push to `main`.

## Project facts
- Domain terms:
- External services:
- Gotchas:
