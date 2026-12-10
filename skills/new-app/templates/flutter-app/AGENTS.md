# {{APP_NAME}}: notes for coding agents

This repo follows the My-Skills engineering contract (`eng-standards`). Load `eng-standards`, `secure-code` and
`mobile-app` (with `references/flutter.md`) before changing code.

- **Commands:** `make setup`, `make run`, `make check` (must pass before you finish), `make build`, `make upgrade`.
- **Layout:** `lib/main.dart` wires only; `lib/core/` (config, api client, auth, router, theme, providers);
  `lib/features/<feature>/` with `domain/`, `data/` (repository interface + API implementation), `ui/`. Tests mirror
  `lib/` under `test/`. No `utils/`, no layer-first folders.
- **State:** Riverpod. Server data in providers/notifiers; screens watch, never call dio.
- **Never:** secrets in `.env`/`--dart-define` (they ship in the binary); tokens in SharedPreferences; signing keys
  or `key.properties` in git; `print` (use a logger, and never log tokens or PII).
- **Every change ends with:** tests, `make check`, a security review (`/security-review` in Claude Code, or the
  `secure-code` checklist + `make scan`), CHANGELOG entry, Conventional Commit on a branch.

## Project facts
<!-- Keep this short and current: domain terms, the API it talks to, store accounts (names only), gotchas. -->
