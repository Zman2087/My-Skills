summary: Flutter mobile app (iOS, Android, web) for the notes API: Riverpod, go_router, dio, secure token storage
lang-skill: mobile-app

# flutter-app

A Flutter client for the shared "notes" API (any backend template). It lists notes newest first (cursor
pagination, pull to refresh, next page near the end of the list) and creates notes with client-side checks plus the
server's 422 field errors. House rules: `mobile-app` skill (`references/flutter.md`).

## How it is made
`new-app.sh` copies `_common` and this overlay, then runs `post-create.sh`, which:
1. runs the real `flutter create` in a temp dir and copies in only `android/`, `ios/`, `web/` and `.metadata`, so the
   platform projects always match the installed SDK and the house files are never overwritten;
2. hardens Android: `allowBackup="false"`, `INTERNET` in the main manifest (flutter create puts it in debug only),
   cleartext HTTP allowed in debug builds only (for a local API);
3. runs `flutter pub get --enforce-lockfile`, `dart fix --apply` and `dart format`, because import order depends on
   the package name.
Without Flutter on PATH the hook prints the `flutter create` command to run later and exits cleanly.

## What's inside
- `lib/main.dart`: wiring only (validated config into a `ProviderScope`, Riverpod retry policy: offline/429/5xx only).
- `lib/core/`: `config.dart` (`API_URL` from `--dart-define-from-file=.env`; refuses http in release),
  `api/` (`ApiClient` on dio: timeouts, bearer token, RFC 9457 `ApiException` with field errors and request ID),
  `auth/token_store.dart` (flutter_secure_storage, `first_unlock_this_device`; memory only on web),
  `providers.dart`, `router.dart` (go_router; paths are deep links), `theme.dart` (Material 3 from one seed colour).
- `lib/features/notes/`: `domain/` (types and rules, no Flutter widgets or I/O), `data/` (`NotesRepository`
  interface + `NotesApi`, mapping the wire format at the edge), `ui/` (providers, screens).
- Tests (30): unit (config, API client over a fake dio adapter, repository, rules, retry policy) and widget tests
  that pump the whole app with a fake repository, including Flutter's tap-target, label and contrast guidelines.
  80% line gate in `make test` (verified at 88.2%).
- CI: `make setup lint test`, a release web build, and an Android release app bundle build (debug-signed).

## Stack and versions (checked 2026-12)
| Piece | Version |
|---|---|
| Flutter / Dart | verified with Flutter 3.44.4 / Dart 3.12.2; latest stable at time of writing is 3.50.2 (`git ls-remote --tags https://github.com/flutter/flutter.git`). Pubspec floor: Flutter >= 3.44, Dart ^3.12 |
| flutter_riverpod | 3.5.0 (default state management, no code generation) |
| go_router | 18.2.0 |
| dio | 5.11.1 |
| flutter_secure_storage | 11.2.0 |
| intl | 0.20.2 |
| very_good_analysis | 10.3.0 (11.x needs Dart 3.14; `make upgrade` moves to it once the SDK does) |
| CI | subosito/flutter-action v2.23.0, Flutter pinned to 3.44.4 |

## Choices
- **Riverpod over bloc:** compile-checked dependency injection and async state in one package, trivial test
  overrides (`overrideWithValue`), little boilerplate. Use bloc instead when the team already runs bloc.
- **dio over http:** per-phase timeouts, interceptors (auth, logging) and a swappable adapter for tests.
- **No code generation** (freezed, riverpod_generator, json_serializable): fewer moving parts until a model grows
  big enough to pay for build_runner.
- **Platform folders are committed** (Flutter convention, unlike Expo's generated ones). Edit them for real native
  config (signing, permissions, entitlements), and keep that change in its own commit.
- **No golden or integration_test suite included:** goldens depend on the OS's font rendering, so they need a pinned
  CI image first; add `integration_test/` when there is a real flow to guard (skill `references/flutter.md`).
- **Web build without the resource CDN** (`--no-web-resources-cdn`): CanvasKit ships with the app. Flutter still
  loads a fallback font from fonts.gstatic.com.
- **Dev container image** `ghcr.io/cirruslabs/flutter:stable` is about 2 GB compressed; it has no Android emulator or
  Xcode, so it covers lint, test and web/Android builds only.
