# Mobile release checklist

Walk this before every store submission. Items marked **(first)** are one-time per app. Store accounts, paid
developer programmes and anything that publishes the app need the owner's go-ahead: they cost money, create
accounts and put things live.

## Build and signing
- [ ] `make check` green on the release commit; CHANGELOG updated; version bumped (`version` in `app.json` /
      `pubspec.yaml`; build numbers auto-increment on EAS, `+N` in pubspec for Flutter).
- [ ] Release build against the production API (https only; the app refuses http in release).
- [ ] Signing material comes from EAS credentials or the CI secret store. Nothing in git: no `.jks`, `.keystore`,
      `.p8`, `.p12`, `.mobileprovision`, `key.properties`, `google-services.json` with secrets.
- [ ] **(first)** Play App Signing enabled; upload key backed up in the team's secret store, with recovery owner named.
- [ ] Debug flags, dev menus, test endpoints and verbose logging off. No `console.log`/`print` of tokens or PII.
- [ ] Obfuscation/symbols: source maps (RN) or `--split-debug-info` symbols (Flutter) uploaded to the crash reporter.

## Privacy and data
- [ ] **Apple privacy manifest** (`PrivacyInfo.xcprivacy`, Expo `ios.privacyManifests`): tracking flag, tracking
      domains, collected data types, and required-reason API declarations (UserDefaults, file timestamps, disk
      space, system boot time) for the app and every SDK. Third-party SDKs on Apple's list ship their own manifest
      and signature.
- [ ] **App Store privacy "nutrition labels"** match what the app and its SDKs actually collect (crash reporting
      and analytics count).
- [ ] **Google Play Data safety form** matches the same facts: collected vs shared, encrypted in transit, deletion
      request path.
- [ ] Privacy policy URL live and linked in both stores and in the app.
- [ ] Account deletion available in the app (and on the web for Play) if the app lets people create accounts.
- [ ] Tracking: no IDFA/ad tracking without App Tracking Transparency consent; analytics off until consent where
      the law requires it.
- [ ] Data minimisation: no PII in logs, analytics events or crash breadcrumbs.

## Permissions
- [ ] Only the permissions the app uses; remove ones pulled in by libraries (`android.blockedPermissions`, manifest
      `tools:node="remove"`).
- [ ] iOS purpose strings (`NS*UsageDescription`) say specifically why, in plain words ("Used to attach a photo to
      your note"), for every permission requested.
- [ ] Permissions requested in context, after explaining the value; the app still works when denied.
- [ ] Android 13+ notification permission requested at runtime; exact alarms, background location, SMS/call log
      and other restricted permissions have a Play declaration (or are avoided).

## Security
- [ ] Tokens only in Keychain/Keystore-backed storage; signed out clears tokens, caches and push tokens.
- [ ] No secrets or paid API keys in the bundle (`EXPO_PUBLIC_*`, `--dart-define`, `app.json`, assets).
- [ ] TLS only; no ATS exceptions or Android cleartext in release; certificate pinning only with a rotation plan.
- [ ] Deep-link and push payload parameters validated; no action without confirmation.
- [ ] Android `allowBackup="false"` (or backup rules that exclude tokens); `FLAG_SECURE` on screens that show
      secrets, if any.
- [ ] Dependency scan clean (`make scan`); Expo SDK / Flutter on a supported version.

## Store listing and review
- [ ] **(first)** Bundle ID / application ID set to the real reverse-domain ID (not `com.example`).
- [ ] App icon (1024×1024, no transparency on iOS), adaptive and monochrome icons on Android, splash in light and
      dark.
- [ ] Screenshots are of the real app, at the required sizes; text in them is true.
- [ ] Age rating questionnaire, content rights, export compliance (`usesNonExemptEncryption`), target audience.
- [ ] Review notes: a demo account (from the secret store, shared through the store's form only) and steps to reach
      every feature behind sign-in.
- [ ] Apple App Review Guidelines: no hidden features, no external payment links for digital goods unless allowed in
      that storefront, in-app purchase for digital content, Sign in with Apple offered if other third-party sign-in
      is offered, minimum functionality (not just a website wrapper).
- [ ] Google Play policies: target API level current (Play's yearly deadline), Families policy if children may use
      it, financial or health declarations if relevant.
- [ ] Staged rollout (Play percentage rollout, App Store phased release) with crash-free rate watched before 100%.

## Accessibility
- [ ] VoiceOver and TalkBack pass on the main flows; every control is labelled.
- [ ] Largest text size: nothing clipped or overlapping.
- [ ] Contrast ≥ 4.5:1 for text; touch targets ≥ 44 pt / 48 dp; reduced motion respected.

## OTA updates (EAS Update / Shorebird)
- [ ] The change is JS/Dart and assets only; no new native module, permission, plugin or SDK version.
- [ ] Runtime version unchanged and matches the store build it targets.
- [ ] Published to the preview channel and tested on a preview build first.
- [ ] Release notes written; rollback command ready (`eas update:rollback`).
- [ ] The update doesn't change the app's purpose or add features the store review would need to see.
