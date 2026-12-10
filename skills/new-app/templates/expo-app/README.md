# {{APP_NAME}}

A mobile app (iOS, Android and web) for the notes API, built with Expo, React Native and TypeScript. It lists your
notes newest first and lets you add new ones.

## Quick start
```bash
make setup            # npm ci + pre-commit hooks
cp .env.example .env  # new-app.sh already did this; set EXPO_PUBLIC_API_URL to your API
make run              # Expo dev server: press i (iOS simulator), a (Android emulator) or w (web)
make check            # lint, tests, security scan: what CI runs
```
Run any backend template locally first (`make run` in the API, port 8080). The Android emulator reaches your
machine at `http://10.0.2.2:8080`; a real phone needs your computer's LAN address. The web build calls the API from
the browser, so the API must allow your web origin (CORS) when they run on different ports.

## Make targets
| Target | Does |
|---|---|
| `make setup` | `npm ci` and pre-commit hooks |
| `make fmt` | prettier + eslint --fix |
| `make lint` | prettier check, eslint (expo, typescript-eslint strict, security), `tsc --noEmit` |
| `make test` | jest-expo + React Native Testing Library, 80% coverage gate |
| `make scan` | secrets, SAST, dependency CVEs, `npm audit` |
| `make check` | `lint test scan` |
| `make run` | `npx expo start` |
| `make build` | bundles the JS for iOS, Android and web into `dist/` (a compile check) |
| `make doctor` | `expo-doctor`: config and SDK-compatible versions |
| `make upgrade` | `npx expo install --fix`, minor updates for the rest, audit, lint, test |
| `make clean` | removes `dist`, `coverage`, `.expo`, `node_modules` |

## Configuration
| Variable | Example | Notes |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:8080` | Notes API base URL. Public: compiled into the app. Must be https in release builds. |

`EXPO_PUBLIC_*` values ship inside the app, and anyone can read them. Never put keys, tokens or passwords there.
Per-build values live in `eas.json` (`build.<profile>.env`). Replace the `example.com` URLs with yours.

## Project layout
```
src/app/                 routes (Expo Router); _layout.tsx wires everything
src/core/                config, api (http client, ApiError), auth (secure token store), query client, theme, ui
src/features/notes/      domain/ (types, rules), data/ (repository + API), ui/ (screens, hooks), testing/ (fake)
assets/                  icon, adaptive icon, splash, favicon (placeholders: replace them)
app.json  eas.json       app config and EAS build profiles
```
To add a feature, copy the `notes` shape: domain first, then the repository interface and API implementation, then
hooks and screens, then a route file in `src/app/`. Tests sit beside the code.

## Release
Store builds use EAS (Expo Application Services). One-time setup, done by the account owner:
1. `npx eas-cli@latest login`, then `npx eas-cli@latest init` (writes the project ID into `app.json`).
2. Set real bundle IDs in `app.json` (`ios.bundleIdentifier`, `android.package`), real icons and splash.
3. `npx eas-cli@latest credentials`: let EAS create and hold the signing keys. Never commit keystores or `.p8`/`.p12`.

Then:
```bash
npx eas-cli@latest build --profile preview --platform all       # internal test builds
npx eas-cli@latest build --profile production --platform all    # store builds (build number auto-increments)
npx eas-cli@latest submit --profile production --platform ios   # or android
npx eas-cli@latest update --channel preview --message "fix: ..." # OTA: JS/asset changes only, same runtime version
```
Before each store release, walk the release checklist in the `mobile-app` skill
(`references/release-checklist.md`): privacy labels, data safety form, permission strings, review notes.

## Security and maintenance
See `SECURITY.md`. Renovate (`renovate.json`) groups Expo SDK updates into one PR; finish it with `make upgrade`.
CI is in `.github/workflows/` (`ci.yml`, `security.yml`).
