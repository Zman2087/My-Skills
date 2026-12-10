---
name: eng-standards
description: Use EVERY time you write, change, review or debug code in any repository (existing or new), in any language (Go, Python, Java, TypeScript/JavaScript, SQL, shell, HTML/CSS). The shared engineering contract, the same project shape, commands, runtime behaviour, testing and commit rules in every language, plus the mandatory work loop that ends with checks and a security review. For starting a new app or service use new-app; language details are in lang-go, lang-python, lang-java, lang-typescript, lang-sql, lang-html-css.
---

# Engineering standards: the work loop and the contract

Every agent, every repo, every time. The goal is that any agent produces code a reviewer can't tell apart from any other agent's: same shape, same commands, same safety.

## The work loop (never skip a step)

1. **Orient.** Read `README.md`, `AGENTS.md`/`CLAUDE.md`, the build file and CI config. Find the repo's own conventions. **An existing repo's conventions win over this contract.** Match them, and bring the contract in only where the repo has nothing (see "Existing repos").
2. **Baseline.** Run the checks before touching anything (`make check`, or the repo's equivalent). Write down what already fails, so you don't get blamed for it or hide it.
3. **Plan small.** State the change in 1–3 sentences and the files you'll touch. If it's more than ~400 lines, split it.
4. **Test first** for behaviour changes and bug fixes: a failing test, then the fix (see the language skill for the test style).
5. **Implement** in the layer that owns it (below). No drive-by refactors mixed into a feature.
6. **Check:** `make check` (format, lint, type check, tests, security scan) must pass. Never disable a check, lower coverage gates, add `# noqa`/`//nolint`/`@SuppressWarnings` or skip a test to get green without a one-line reason in the code.
7. **Security review** (mandatory, every change that touches code, config, dependencies, Dockerfiles, CI or SQL):
   - **Claude Code:** run the `/security-review` skill on the pending changes. A Stop hook enforces this. After fixing what it found, run `bash <my-skills>/skills/secure-code/scripts/mark-reviewed.sh`.
   - **Any other agent:** follow `secure-code` §Review (the checklist) **and** run `bash <my-skills>/skills/secure-code/scripts/security-scan.sh`.
   - Fix every real finding. Report any finding you judge not exploitable, with the reason. Never silently skip it.
8. **Docs:** update the README (commands, env vars), `api/openapi.yaml` for API changes, `CHANGELOG.md` (Keep a Changelog), and add an ADR in `docs/adr/` for any decision someone would later ask "why?" about.
9. **Commit:** a branch named `feat/…`, `fix/…`, `chore/…` or `sec/…`, and Conventional Commit messages (`feat(notes): add cursor pagination`). Small commits. Never commit secrets, `.env`, build output or generated junk. Never push or merge unless asked.
10. **Report:** what changed, the check results (real output), the security review result, and what you didn't verify.

## The contract (new code and new repos)

### Repository shape (same concepts in every language)
```
README.md  AGENTS.md  CHANGELOG.md  SECURITY.md  LICENSE
Makefile            # the only entry point humans, agents and CI use
.env.example        # every env var, with safe dummy values; .env is gitignored
api/openapi.yaml    # contract-first HTTP API (services)
migrations/         # NNNN_description.up.sql / .down.sql, forward-only in prod
docs/adr/           # NNNN-title.md architecture decision records
<src>/              # one package per feature + http/ and postgres/ adapters (see Source layout)
tests/ or *_test.*  # per language convention
Dockerfile  compose.yaml  .github/workflows/ci.yml  renovate.json  .pre-commit-config.yaml  .editorconfig  .gitignore
```

### Make targets (identical names everywhere)
| Target | Does |
|---|---|
| `make setup` | install toolchain deps and pre-commit hooks |
| `make fmt` | format in place |
| `make lint` | format check + linters + type check |
| `make test` | unit + integration tests with coverage (gate ≥ 80% on new code) |
| `make scan` | secrets, SAST, dependency CVEs, container scan (`secure-code`) |
| `make check` | `lint` + `test` + `scan`, which is what CI runs |
| `make run` | run locally with `.env` |
| `make build` | production artifact and Docker image |
| `make migrate` | apply DB migrations |
| `make upgrade` | update dependencies within policy (`maintain`) |

### Source layout (identical in every language; the `new-app` templates are the reference)
One package per **feature** (domain types, service, repository interface, errors: no framework or I/O imports), plus **adapter** packages that depend on it: `http/` (transport) and `postgres/` (data). Wiring happens in one entry point. Tests mirror the source.

| | Entry point (wiring only) | Feature | HTTP adapter | Data adapter | Config | Tests |
|---|---|---|---|---|---|---|
| Go | `cmd/<app>/main.go` | `internal/notes/` (`note.go`, `service.go`) | `internal/http/` | `internal/postgres/` | `internal/config/` | `*_test.go` beside the code; fakes in `internal/notes/notestest/` |
| Python | `src/<pkg>/main.py` | `src/<pkg>/notes/` (`domain.py`, `service.py`, `repository.py` Protocol) | `src/<pkg>/http/` | `src/<pkg>/postgres/` | `src/<pkg>/config.py` | `tests/` (`test_service.py`, `test_http.py`, `test_postgres_integration.py`, `fakes.py`) |
| Java | `Application.java` | `<root pkg>.notes` (`Note`, `NotesService`, `NotesRepository` interface) | `<root pkg>.http` | `<root pkg>.postgres` | `<root pkg>.config` | `src/test/java/...` mirroring the packages |
| TypeScript (Node) | `src/main.ts` | `src/notes/` (`domain.ts`, `service.ts`, `repository.ts` interface) | `src/http/` | `src/postgres/` | `src/config.ts` | `*.test.ts` beside the code; fakes in `src/notes/testing/` |
| TypeScript (React) | `src/main.tsx` | `src/<feature>/` when it grows past one screen | `src/api/` (typed client) | n/a | `import.meta.env` via one module | `*.test.tsx` beside the code |

Never: packages named `utils`, `common`, `helpers`, `misc` or `shared` (name the thing instead); layer-first trees (`controllers/`, `services/`, `repositories/`) in new code; business rules in `http/` or SQL outside `postgres/`.

### Adding a feature (keeps every app the same shape as it grows)
1. Contract first: add the endpoints to `api/openapi.yaml`.
2. Migration: `migrations/NNNN_<feature>.up.sql` + `.down.sql` (`lang-sql`).
3. Feature package `<feature>/`: domain types, errors, the repository interface, the service (+ unit tests with an in-memory fake).
4. `postgres/`: the repository implementation (+ an integration test against a real Postgres container).
5. `http/`: handlers/controller and DTOs (+ HTTP tests), registered in the router.
6. Wire it in the entry point. `make check`, security review, CHANGELOG.

### Layering
- **http/transport:** parse and validate input, call one service method, map the result or error to a response. No SQL, no business rules.
- **service:** business rules, transactions, authorisation decisions. Depends on repository *interfaces*.
- **repository:** SQL and external calls only. Parameterised queries only. Returns domain types, not rows.
- Dependencies point inward. Wire them in `main`/the app factory (constructor injection, no globals, no service locators).

### Runtime behaviour (every service)
- **Config only from env vars**, validated at startup (fail fast with a clear message): `PORT` (8080), `LOG_LEVEL` (info), `DATABASE_URL`, `APP_ENV` (dev|test|prod), plus app-specific `APP_*`. No config files with secrets.
- **Endpoints:** `GET /healthz` (process alive, no dependencies), `GET /readyz` (dependencies reachable), `GET /version` (`{"version","commit"}`), and the API under `/v1/...`.
- **Errors:** RFC 9457 `application/problem+json`: `{"type","title","status","detail","instance"}`. Never leak stack traces, SQL or internal messages; log them with the request ID.
- **Logs:** JSON to stdout, one event per line. Fields: `ts`, `level`, `msg`, `request_id`, `method`, `path`, `status`, `duration_ms`. Never log secrets, tokens, passwords or full PII.
- **Request ID:** accept or generate `X-Request-ID`, echo it back, put it in every log line.
- **Timeouts everywhere:** server read/write/idle, DB statements, outbound HTTP (default 5s). **Graceful shutdown** on SIGTERM (stop accepting, drain, close pools).
- **Pagination:** `?limit=` (default 20, max 100) + opaque `?cursor=`; respond `{"items":[...],"next_cursor":...}`.
- **IDs:** UUIDv7 (time-ordered) or bigint identity, never sequential IDs exposed to untrusted users without authz.
- **Time:** UTC in storage and APIs (RFC 3339). Money is integer minor units + currency code.

### Principles (how they apply here)
- **DRY:** one source of truth for each piece of logic and each fact (a rule, a constant, a schema). Extract on the *third* copy, not the second; two similar-looking blocks that change for different reasons are not duplication.
- **KISS:** the simplest design that meets today's requirement. Standard library first; no framework, pattern or abstraction without a present need.
- **YAGNI:** no speculative parameters, config flags, plugin points or "future" layers. Delete unused code; git remembers.
- **SOLID**, applied without ceremony: one reason to change per function/type (S); extend by adding a type or handler, not by editing a growing `switch` (O); interfaces small and defined by the consumer (I); depend on interfaces at the feature boundary, concrete types inside (D).
- **Separation of concerns:** transport, rules and data never mix (see Layering); I/O at the edges, pure logic in the middle.

### Naming
- Names say what a thing is or does, in the domain's words: `account_number`, not `num`/`n`; `rename_note`, not `change`. Booleans read as questions (`is_archived`, `has_access`); functions are verbs; types are nouns. Units in names where it matters (`timeout_ms`, `size_bytes`). No abbreviations except universal ones (`id`, `url`, `http`, `db`).
- Use the language's own case convention (`lang-*`) and never mix within a project: Go `MixedCaps`, Python `snake_case`, Java/TypeScript `camelCase` members, `PascalCase` types everywhere, `UPPER_SNAKE` constants (Python, Java, TS), SQL `snake_case`, CSS classes and URL slugs `kebab-case`.

### Comments and docs
- Code says *what*; comments say *why*: the reason, the constraint, the workaround, the link to the spec or issue. Never a comment that repeats the code, and never comments as a substitute for a clearer name or a smaller function.
- Every exported/public function, type and module gets a doc comment in the language's format (Go doc comment, Python docstring, Javadoc, TSDoc): what it does, inputs, outputs, errors, and an example when the usage isn't obvious.
- `TODO(#123): ...` only with an issue reference, so it is searchable and owned. No commented-out code.
- The README answers, top first: what it is, how to run it (`make setup && make run`), how to test it, the env vars, how to deploy. Architecture decisions go in ADRs.

### Functions and files
- A function does one thing at one level of abstraction; aim for under ~40 lines and at most 4 parameters (use a struct/record/options object beyond that). Return early instead of nesting more than 3 levels.
- Files hold one cohesive concept; split a file that passes ~400 lines. Group by feature, not by kind.
- Whitespace separates steps like paragraphs; the formatter owns everything else.

### Performance
- Correct and clear first. Optimise only with a measurement: profile (`pprof`, `py-spy`/`cProfile`, JFR, `node --cpu-prof`) or `EXPLAIN ANALYZE`, then fix the hot spot and keep the benchmark.
- Avoid the known traps by default: N+1 queries, unbounded result sets (paginate), loading whole files or tables into memory (stream or chunk), work inside loops that can be hoisted or batched, missing indexes.
- An optimisation that hurts readability needs a comment with the numbers that justify it.

### Code rules (all languages)
- Functions do one thing. No dead code or commented-out code.
- Handle every error. Wrap it with context at boundaries; never swallow it. No panics or exceptions for control flow.
- Validate at the edge, trust inside. Immutable data by default.
- Tests: table-driven or parametrised. Unit-test the service layer with fake repositories; integration-test repositories against a real database (containers); one end-to-end HTTP test per endpoint. Tests are deterministic (no sleeps, no real clock or network).
- Linters, formatters and type checkers run in the editor, in pre-commit and in CI (`make lint`); code never reaches review unformatted or with warnings.
- Dependencies: prefer the standard library. Add one only when it saves real work, is maintained (release in the last 12 months) and is licence-compatible. Pin it with a lockfile.

### Version control and review
- Git for everything, including solo work. Branch per change, pull request into `main`, CI green before merge, squash or rebase to keep history clean and readable.
- Commits: Conventional Commits (`type(scope): imperative summary` under 72 chars, body says why). One logical change per commit.
- Every change gets a review, even solo: read your own diff top to bottom before asking for review; look for code smells (long functions, deep nesting, duplication, unclear names, flag arguments, primitive obsession, shotgun changes).
- Refactoring changes structure, never behaviour: tests green before and after, in its own commit, never mixed with a feature.

### AI-written code (this includes yours)
- Plan before code: state the plan and the files first, then build in small verified steps. Never "just build" a feature in one go.
- Treat generated code like a new team member's: check logic, edge cases, security and fit with the architecture. Never keep a line you can't explain.
- Keep the project's context file (`AGENTS.md`, with `CLAUDE.md`/`GEMINI.md` pointing to it) current, so every agent follows the same standards.

## Existing repos
- Follow their language version, framework, layout, naming, test style and commit style, even where they differ from this contract.
- Add contract pieces only where they are **missing**, and in their own small commits/PRs: a `Makefile` wrapping their existing commands (`check`, `scan`), `.env.example`, `SECURITY.md`, `renovate.json`, the CI security scan. Ask before restructuring folders or swapping frameworks.
- Security and the review step are never optional, even in repos without the contract.

## Related skills
`new-app` (scaffolds) · `secure-code` (rules, scan, review) · `maintain` (patching, upgrades) · `architecture` (decisions, ADRs) · `integrations` (APIs, MCP, CLIs) · `mobile-app` (Expo, Flutter) · `product-docs` (docs) · `lang-go`, `lang-python`, `lang-java`, `lang-typescript`, `lang-sql`, `lang-html-css` · `website-build`/`slop-fix` (front-end pages).
