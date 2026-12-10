# {{APP_NAME}}: notes for coding agents

This repo follows the My-Skills engineering contract (`eng-standards`). Load `eng-standards`, `secure-code`,
`mobile-app` and `lang-typescript` before changing code.

- **Commands:** `make setup`, `make run`, `make check` (must pass before you finish), `make doctor`, `make build`,
  `make upgrade`.
- **Expo changes every SDK.** Read the `expo` major in `package.json` and check the matching docs
  (https://docs.expo.dev/versions/) before using an Expo API. Add packages with `npx expo install <pkg>`, never
  plain `npm install`, so versions match the SDK.
- **Layout:** `src/app/` routes only (wiring in `_layout.tsx`); `src/core/` (config, api client, auth, theme, ui);
  `src/features/<feature>/` with `domain/`, `data/` (repository interface + API implementation), `ui/`, `testing/`.
  No `utils/`, no layer-first folders.
- **Never:** secrets in `EXPO_PUBLIC_*`, `app.json` or the bundle; tokens in AsyncStorage; edits to generated
  `ios/`/`android/`; signing keys in git.
- **Every change ends with:** tests, `make check`, a security review (`/security-review` in Claude Code, or the
  `secure-code` checklist + `make scan`), CHANGELOG entry, Conventional Commit on a branch.

## Project facts
<!-- Keep this short and current: domain terms, the API it talks to, store accounts (names only), gotchas. -->
