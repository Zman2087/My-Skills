---
name: mobile-app
description: Use when building, changing, testing or releasing a mobile app for iOS or Android, in React Native/Expo or Flutter (or deciding between them and native Swift/Kotlin). House rules for stack choice, feature folders, state, navigation, the typed API client, offline caching, secure token storage, env config, accessibility, performance, testing, CI, store release, OTA updates, crash reporting, deep links and push. Scaffolds with new-app (expo-app, flutter-app).
---

# Mobile apps: one way to build them, start to finish

Contract: `eng-standards` (work loop, naming, docs, Make targets). Security: `secure-code`. API clients:
`integrations`. TypeScript details: `lang-typescript`. Dependencies and SDK upgrades: `maintain`.

## 1. Choose the stack (decide, don't ask, unless the user named one)
1. **React Native + Expo** (`new-app` → `expo-app`) is the default: the team writes TypeScript or React, shares
   code or people with a `web-app`, or nobody has a strong preference. Expo covers almost every native API through
   its modules and config plugins, and EAS covers builds, signing, store submission and OTA updates.
2. **Flutter** (`new-app` → `flutter-app`) when the UI must look pixel-identical on both platforms (a heavily
   branded or custom-drawn UI, charts, animation-heavy screens), when rendering performance on low-end Android
   matters most, or when the team already knows Dart.
3. **Native Swift (SwiftUI) / Kotlin (Jetpack Compose)**, one codebase per platform, only when the core of the app
   is a deep platform feature: widgets, watch or car apps, App Clips, heavy background audio/location, AR, custom
   camera or Bluetooth pipelines, or a platform SDK with no maintained RN/Flutter binding. Even then, try an Expo
   module (Swift/Kotlin inside the Expo app) or a Flutter platform channel first; go fully native only when most
   screens need the platform.

Write the choice and the reason in `docs/adr/0002-mobile-stack.md`.

```bash
bash <my-skills>/skills/new-app/scripts/new-app.sh expo-app <name> [dest]
bash <my-skills>/skills/new-app/scripts/new-app.sh flutter-app <name> [dest] [--module com.yourorg]
cd <name> && make setup && make check && make run
```

Versions at time of writing (2026-12): **Expo SDK 58** (`expo` 58.1.2, React Native 0.88.2, React 19.3; npm
already shows `react-native` 0.89.0, which a later SDK will adopt), **Flutter 3.50.2 / Dart 3.14.2** stable. Check
with `npm view expo version`, `npx expo install --check`, `flutter --version` and
`git ls-remote --tags https://github.com/flutter/flutter.git`. Never move RN or Expo packages outside the SDK:
`npx expo install --fix`.

## 2. House rules (both stacks)
- **Folders by feature**, mirroring `eng-standards`: `features/<feature>/` with `domain/` (types and rules, no UI
  or I/O), `data/` (the repository **interface** plus its API implementation, mapping the wire format at the edge)
  and `ui/` (screens, hooks or providers). `core/` holds the api client, config, auth (token store), theme, router
  and shared UI primitives. No `utils/`, `helpers/` or `common/`; no layer-first trees. Routes stay thin.
- **One wiring point**: Expo `src/app/_layout.tsx`, Flutter `lib/main.dart`. Screens get repositories by
  injection (React context / Riverpod provider), so tests swap in fakes.
- **State:** server state in a cache (RN: TanStack Query; Flutter: Riverpod `AsyncNotifier`), form state in the
  screen, and only real cross-screen client state in a store (RN: a small Zustand store per concern; Flutter: a
  Riverpod `Notifier`). Never copy server data into a store by hand. Flutter default is Riverpod (no codegen);
  bloc only where the team already runs bloc.
- **Navigation:** Expo Router (file routes in `src/app/`) / go_router (`lib/core/router.dart`). Every route is a
  deep link; a screen reached from a link with no back stack lands on a sensible parent.
- **Typed API client** against `api/openapi.yaml` (the notes API: `/v1/notes`, RFC 9457 problem+json, `limit` +
  opaque `cursor`, `next_cursor`): one client in `core/api` with timeouts (10 s), bearer auth from the token store,
  response validation (zod / explicit parsing: responses are untrusted), problem+json mapped to one error type with
  field errors and the `X-Request-ID`. Retry reads only on offline/429/5xx with backoff and jitter; never retry a
  POST automatically. Generate the client from OpenAPI once the API has more than a few endpoints
  (`openapi-typescript` + `openapi-fetch`, `openapi_generator`), keeping the repository interface in front of it.
- **Offline and caching:** show cached data first, refresh in the background, refetch on app foreground and
  reconnect. Persist the query cache to disk only for data that is safe at rest. Queue offline writes only with
  idempotency keys and a visible "pending" state.
- **Secrets:** tokens and refresh tokens only in `expo-secure-store` / `flutter_secure_storage` (Keychain, Android
  Keystore), device-only accessibility class. Never AsyncStorage, SharedPreferences, MMKV unencrypted, files or
  logs. On the web build keep tokens in memory. Prefer short-lived access tokens plus refresh; OAuth with PKCE via
  the system browser (`expo-auth-session`, `flutter_appauth`), never an embedded WebView login.
- **Env config:** only public values in the bundle (`EXPO_PUBLIC_*`, `--dart-define-from-file`). Anything in the
  app can be extracted, so API keys that cost money or grant access live on your server, behind your API. Validate
  config at startup; release builds refuse plain http.
- **Accessibility** (release-blocking): every control has a role and label, touch targets ≥ 44 pt / 48 dp, text
  scales with the system font size (test at 200%), contrast ≥ 4.5:1 for text, focus order follows reading order,
  errors are announced (`accessibilityRole="alert"` / `Semantics(liveRegion: true)`), reduced motion respected.
  Test with VoiceOver and TalkBack before each release.
- **Performance:** virtualised lists (`FlatList`/`FlashList`, `ListView.builder`) with stable keys; memoised rows;
  cached, correctly sized images (`expo-image`, `cached_network_image`); no work on the UI thread in scroll or
  animation; animations on the native/UI thread (Reanimated, implicit Flutter animations). Target 60 fps (120 on
  ProMotion); measure with the React Native DevTools profiler / Flutter DevTools on a mid-range Android in release
  mode before optimising.
- **Testing pyramid:** unit (domain, client, repository with a fake transport) → component/widget (screens with a
  fake repository) → a few E2E flows on a real build. RN: jest-expo + React Native Testing Library, Maestro for E2E.
  Flutter: `flutter_test` unit + widget (with `meetsGuideline` a11y checks), goldens on a pinned CI image,
  `integration_test` for E2E. 80% line gate on `make test`.
- **Lint:** RN: eslint (eslint-config-expo + typescript-eslint strict type-checked + security), prettier,
  `tsc --noEmit` strict. Flutter: `very_good_analysis`, `flutter analyze --fatal-infos`, `dart format`.
- **CI** (GitHub Actions, pinned SHAs): `make setup lint test`, a compile/bundle build, `expo-doctor` or an Android
  release build. Store builds and submissions run in a separate workflow with the signing secrets.
- **Release:** EAS Build/Submit for Expo; Flutter via `flutter build appbundle/ipa`, optionally fastlane or
  Codemagic. Signing keys never in git; EAS credentials or the CI secret store hold them. Walk
  `references/release-checklist.md` every release.
- **OTA updates** (EAS Update): JS and assets only, never a change that needs new native code or permissions
  (bump `version`, so `runtimeVersion` changes, and ship a store build instead). Publish to `preview`, test, then
  promote to `production`; keep rollback ready (`eas update:rollback`). Shorebird is Flutter's equivalent; same
  rules. OTA must not change what the app does in a way the store reviewed differently.
- **Crash reporting and analytics:** one crash reporter (Sentry or Firebase Crashlytics) with source maps / dSYMs /
  `--split-debug-info` symbols uploaded per build. No PII in events, breadcrumbs or user IDs (use a random ID),
  scrub request bodies and tokens, analytics off until consent where the law requires it, and declare everything in
  the store privacy forms.
- **Deep links:** universal links (iOS `associatedDomains` + `apple-app-site-association`) and Android App Links
  (`autoVerify` + `assetlinks.json`) over custom schemes for anything sensitive. Treat link parameters as untrusted
  input; never perform an action from a link without confirmation.
- **Push notifications:** `expo-notifications` (via APNs/FCM) or `firebase_messaging`. Ask for permission in
  context after explaining the value, never at first launch. Send IDs in the payload, not personal data; fetch
  content after open. Store device tokens server-side, tied to the user, and delete them at sign-out.
- **App icons and splash:** one 1024×1024 source icon without transparency for iOS, an adaptive icon (foreground +
  background) and monochrome icon for Android, a simple splash (logo on a flat colour, light and dark). Expo:
  `app.json` + `expo-splash-screen`; Flutter: `flutter_launcher_icons` and `flutter_native_splash` (dev deps).

## 3. Done means
`make check` green, the screens tried on one iOS and one Android device or simulator (and with the screen reader),
the security review (`secure-code`, plus the mobile items in `references/release-checklist.md`), CHANGELOG, and a
Conventional Commit on a branch. Report what you ran and what you could not run (for example no Xcode on Linux).

## References
- `references/react-native.md`: Expo project rules, libraries, patterns and test recipes.
- `references/flutter.md`: Flutter project rules, Riverpod patterns, packages and test recipes.
- `references/release-checklist.md`: store submission, privacy, permissions, signing and OTA checklist.
