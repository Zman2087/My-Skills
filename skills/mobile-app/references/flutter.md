# Flutter: house rules

Scaffold: `new-app` → `flutter-app`. Read its `TEMPLATE.md` for the exact versions it was verified with.

## Project
- **Stable channel**, SDK floor in `pubspec.yaml` (`environment.sdk`, `environment.flutter`), the same version
  pinned in CI (`subosito/flutter-action` `flutter-version`). Upgrade with `flutter upgrade`, then raise both
  together in one PR. `pubspec.lock` is committed (apps, not packages); `flutter pub get --enforce-lockfile` in
  setup and CI.
- **Platform folders are committed** and created by `flutter create` (the template's hook does it). Edit them only
  for real native configuration (signing, permissions, entitlements, manifest), in their own commits.
- **Layout:**
  ```
  lib/main.dart              wiring only: AppConfig.load(), ProviderScope(overrides, retry), runApp
  lib/app.dart               MaterialApp.router, themes
  lib/core/                  config.dart, api/ (api_client, api_error), auth/ (token_store), providers.dart, router.dart, theme.dart
  lib/features/<feature>/    domain/, data/ (<feature>_repository.dart interface, <feature>_api.dart), ui/ (providers, screens, widgets)
  test/                      mirrors lib/; fakes next to the tests (test/features/<feature>/fake_<feature>_repository.dart)
  integration_test/          E2E flows on a device or simulator (add when there's a real flow)
  ```
  Files `snake_case.dart`, types `PascalCase`, members `camelCase`, package imports only
  (`always_use_package_imports`).

## Packages (each one earns its place; prefer first-party `flutter.dev` / `dart.dev` publishers)
| Need | Use |
|---|---|
| State and DI | `flutter_riverpod` 3 (default; no codegen). `flutter_bloc` only where the team already uses bloc |
| Navigation | `go_router` (paths are deep links; `context.go` for tabs/top-level, `context.push` for drill-down) |
| HTTP | `dio` (timeouts per phase, interceptors, test adapter) behind `ApiClient` |
| Secure storage | `flutter_secure_storage` (iOS `first_unlock_this_device`) |
| Non-secret persistence | `shared_preferences` (small prefs), `drift` or `sqflite` (offline data) |
| JSON models | hand-written `fromJson` for a few models; `json_serializable` + `freezed` when models multiply |
| Images | `cached_network_image` |
| Connectivity | `connectivity_plus` (a hint only; the request result is the truth) |
| Auth (OAuth/OIDC) | `flutter_appauth` (PKCE, system browser) |
| Push | `firebase_messaging` (+ `flutter_local_notifications` for foreground display) |
| Crash reporting | `sentry_flutter` or `firebase_crashlytics`; upload `--split-debug-info` symbols per build |
| Icons and splash | `flutter_launcher_icons`, `flutter_native_splash` (dev dependencies, config in `pubspec.yaml`) |
| Lints | `very_good_analysis` (or `flutter_lints` + strict analyzer modes when VGA is too much for the team) |

## Riverpod patterns
- `configProvider` throws until `main.dart` overrides it with the validated `AppConfig`; everything else derives
  from providers (`apiClientProvider`, `<feature>RepositoryProvider`). Tests override the repository provider with a
  fake: `ProviderScope(overrides: [notesRepositoryProvider.overrideWithValue(fake)], retry: (_, _) => null)`.
- Server lists: an `AsyncNotifier` holding the loaded pages (`items`, `nextCursor`, `isLoadingMore`) with a
  `loadMore()` that ignores calls while loading and keeps the loaded items on failure. Check `ref.mounted` after
  every `await` in a notifier.
- Writes: call the repository, then `ref.invalidate(listProvider)`. Keep form state in the `State` of the screen.
- Riverpod 3 retries failing providers by default: set a `retry` policy on the root `ProviderScope` that retries
  only `ApiException.isRetryable` (offline, 429, 5xx) with backoff, at most 3 times.
- Screens `watch` providers and `switch` on `AsyncValue` (`AsyncData`, `AsyncError`, loading). Never call dio from a
  widget.

## Config and secrets
- Public build-time values via `--dart-define-from-file=.env` (`String.fromEnvironment`), validated at startup by
  `AppConfig.load()`; release mode refuses http. They are readable from the binary: no secrets.
- Release builds use `--obfuscate --split-debug-info=build/symbols`; keep the symbols (crash reports need them) out of
  git.
- Android: `allowBackup="false"`, cleartext only in the debug manifest. iOS: no ATS exceptions in release.

## Accessibility
- Material 3 defaults give 48 dp targets (`MaterialTapTargetSize.padded`); keep them. Use `Semantics` labels for
  icon-only buttons (`tooltip` on `IconButton` does it), `Semantics(liveRegion: true)` for errors and status,
  `ExcludeSemantics`/`MergeSemantics` to make rows read as one item.
- Text scales with the system: never fix heights around text; test with `MediaQuery(textScaler: TextScaler.linear(2))`.
- Widget tests assert `androidTapTargetGuideline`, `iOSTapTargetGuideline`, `labeledTapTargetGuideline` and
  `textContrastGuideline` with `meetsGuideline` (the template does).
- Respect `MediaQuery.disableAnimationsOf(context)`.

## Performance
- `ListView.builder` / `SliverList` for anything unbounded; `const` constructors everywhere they apply; split
  widgets so `setState`/`watch` rebuild the smallest subtree; `select` on providers to watch one field.
- No heavy work in `build`; move parsing of large payloads to `compute`/`Isolate.run`.
- Profile in profile mode on a real mid-range Android (`flutter run --profile`, DevTools performance and raster
  views); aim for frames under 16 ms (8 ms on 120 Hz).

## Testing
- **Unit:** pure Dart for domain rules, the API client (fake `HttpClientAdapter`), repositories and policies.
- **Widget:** pump the real `App` with a fake repository, drive it with `tester.tap/enterText/scrollUntilVisible`,
  `pumpAndSettle`. Covers navigation too.
- **Golden:** `matchesGoldenFile` for key screens, generated and compared on one pinned CI image (fonts differ by
  OS); update with `flutter test --update-goldens` in that image only. Consider `alchemist` for CI-stable goldens.
- **Integration:** `integration_test/` + `flutter test integration_test` on an emulator/simulator (or Firebase Test
  Lab) for the few flows that matter. Patrol when you need native dialogs (permissions).
- **Coverage:** `flutter test --coverage`, 80% line gate in `make test`.

## Lint
`make lint` = `dart format --set-exit-if-changed lib test` + `flutter analyze --fatal-infos --fatal-warnings` with
`very_good_analysis` (strict casts, inference, raw types). `public_member_api_docs` is off for apps; document
anything non-obvious anyway (`eng-standards`).

## Release
- Android: upload keystore from the secret store into `android/key.properties` on the build machine only, wired in
  `build.gradle.kts` `signingConfigs`; `flutter build appbundle`; Play App Signing on. iOS: automatic signing or
  fastlane `match` (private repo, encrypted); `flutter build ipa`; upload with Transporter, fastlane `pilot` or
  Codemagic.
- fastlane or Codemagic are optional; whichever you use, secrets live in its secret store.
- OTA: Flutter has no first-party OTA. Shorebird can patch Dart code; the same rules as EAS Update apply (no
  native changes, staged rollout, rollback plan, no behaviour the store didn't review).
