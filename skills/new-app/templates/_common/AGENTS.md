# {{APP_NAME}}: notes for coding agents

This repo follows the My-Skills engineering contract (`eng-standards`). Load `eng-standards`, `secure-code` and `{{LANG_SKILL}}` before changing code.

- **Commands:** `make setup`, `make run`, `make check` (must pass before you finish), `make scan`, `make migrate`, `make upgrade`.
- **Layers:** http → service → repository. SQL only in the repository layer, parameterised.
- **API:** contract first in `api/openapi.yaml`; errors are RFC 9457 problem+json.
- **Config:** env vars only, documented in `.env.example`. Never commit `.env` or secrets.
- **Every change ends with:** tests, `make check`, a security review (`/security-review` in Claude Code, or the `secure-code` checklist + `make scan`), CHANGELOG entry, Conventional Commit on a branch.

## Project facts
<!-- Keep this short and current: domain terms, external services, gotchas. -->
