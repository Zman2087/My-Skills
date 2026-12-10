summary: Expo + React Native + TypeScript mobile app (iOS, Android, web) for the notes API: Expo Router, TanStack Query, secure token storage
lang-skill: lang-typescript

# expo-app

A mobile client for the shared "notes" API (any backend template). It lists notes newest first (cursor pagination,
pull to refresh, next page near the end of the list) and creates notes with client-side checks plus the server's
422 field errors. House rules: `mobile-app` skill (`references/react-native.md`).

## What's inside
- `src/app/`: Expo Router routes only. `_layout.tsx` is the one wiring point (config → token store → HTTP client →
  repositories → query cache → providers). Route files are thin and hand callbacks to screens.
- `src/core/`: `config.ts` (validated `EXPO_PUBLIC_API_URL`; refuses plain http in release builds), `api/`
  (`http-client.ts`: timeouts, bearer token, zod-checked responses, RFC 9457 `ApiError` with field errors and the
  server's request ID), `auth/token-store.ts` (expo-secure-store, device-only keychain class; memory only on web),
  `query-client.ts` (retry only offline/429/5xx, never writes; refetch on foreground), `theme.ts` (tokens, light
  and dark, measured contrast, 48 dp targets), `ui/Button.tsx`.
- `src/features/notes/`: `domain/` (types and rules, no React or I/O), `data/` (`NotesRepository` interface and
  the API implementation that maps the wire format at the edge), `ui/` (screens, hooks, repository context),
  `testing/` (in-memory fake).
- Tests: jest-expo + React Native Testing Library 14 (async `render`, `userEvent`). Screens are tested through a
  fake repository; the HTTP client and repository with a fake `fetch`. 80% line gate.
- `app.json` (bundle IDs `com.example.<app>`, iOS privacy manifest with no tracking, Android backups off),
  `eas.json` (development / preview / production profiles, each with its own update channel and public API URL).
- CI (`ci.yml`): `make setup lint test`, `make doctor`, `make build` (bundles iOS, Android and web). No store
  builds in CI by default: they need an EAS account and the `EXPO_TOKEN` secret (see README "Release").

## Stack and versions (checked 2026-12)
| Piece | Version |
|---|---|
| Expo SDK | 58 (`expo` 58.1.2), Expo Router 58.0.35 |
| React Native / React | 0.88.2 / 19.3.0 (the versions SDK 58 pins; `npm view react-native version` shows 0.89 already out) |
| TanStack Query | 5.108.4 |
| zod | 4.6.7 |
| expo-secure-store | 58.0.4 |
| TypeScript | 6.0.3 (what SDK 58 expects) |
| Tests | jest 30.5.2, jest-expo 58.0.16, @testing-library/react-native 14.1.1, test-renderer 1.3.2 |
| Lint | eslint 9.39.5, eslint-config-expo 58.0.4, typescript-eslint 8.75.0 strict type-checked, eslint-plugin-security 4.2.1, prettier 3.10.2 |
| Node | 24 LTS |

Check current versions with `npm view expo version` and `npx expo install --check`. Never bump Expo-managed
packages one at a time: `make upgrade` runs `npx expo install --fix` first.

## Choices
- **No `ios/` or `android/` in git** (Continuous Native Generation): native projects come from `app.json` and config
  plugins via `npx expo prebuild` or EAS Build. Edit config, never the generated folders.
- **No Zustand yet.** Server state lives in TanStack Query and form state in the screen. Add Zustand when real
  cross-screen client state appears (see the skill).
- **No `min-release-age` in `.npmrc`** (unlike `web-app`): Expo SDK patches pin same-day module releases, so it
  would break `npx expo install --fix`. Renovate's 7-day `minimumReleaseAge` still applies to updates.
- **npm `overrides` lift `glob` to 14.0.9 and `minimatch` to 11.0.12** (transitive, through jest/istanbul and the
  Expo toolchain) to clear GHSA-3g3m-2fjr-6pw4, GHSA-c6wh-w8c3-cv3g, GHSA-qxr8-q827-836c, GHSA-c859-jr93-m5j4 and
  GHSA-g3hv-75wg-m249. Verified: lint, tests, `expo-doctor`, `expo export` for all platforms, `npm audit` and
  osv-scanner clean. Drop them once jest and Expo depend on fixed versions themselves (check at each SDK upgrade).
- **Renovate groups the Expo SDK** packages into one PR that needs dashboard approval; finish it with `make upgrade`.
- **No Dockerfile/compose**: a mobile app ships to stores, not containers. `make migrate` and `make docker-build`
  don't exist here; `make doctor` and `make upgrade` do.
- **No E2E suite included.** Add Maestro flows under `.maestro/` when the app has a real flow worth guarding (skill
  `references/react-native.md`). The template was verified with a Playwright run against the web export.
