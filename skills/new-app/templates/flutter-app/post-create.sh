#!/usr/bin/env bash
# flutter-app post-create hook. new-app.sh runs it after copying _common + this overlay into DEST:
#
#   NEW_APP=<path to new-app.sh> APP_NAME=<name> MODULE=<module> bash post-create.sh <dest>
#
# The platform folders (android/, ios/, web/) come from the real `flutter create` for the installed SDK, so they
# always match it. They are generated in a temp dir and copied in, so the house files (lib/, test/, pubspec.yaml,
# analysis_options.yaml, ...) are never overwritten. Needs the Flutter SDK on PATH.
set -euo pipefail

DEST="${1:?usage: post-create.sh <dest-dir>}"
: "${APP_NAME:?APP_NAME is required}"
SNAKE="${APP_NAME//-/_}"
# --module com.yourorg sets the reverse-domain org (bundle ID com.yourorg.<app_snake>). Default com.example.
ORG="com.example"
case "${MODULE:-}" in
  */* | "") ;;
  *) ORG="$MODULE" ;;
esac

if ! command -v flutter >/dev/null 2>&1; then
  echo "flutter-app: Flutter SDK not found. Install it (https://docs.flutter.dev/get-started/install), then run:" >&2
  echo "  flutter create --org $ORG --project-name $SNAKE --platforms android,ios,web $DEST" >&2
  echo "  (it only adds the missing platform folders; then delete test/widget_test.dart if it created one)" >&2
  exit 0
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "flutter-app: generating platform folders with $(flutter --version 2>/dev/null | head -1)"
flutter create --no-pub --org "$ORG" --project-name "$SNAKE" --platforms android,ios,web "$TMP/$SNAKE" >/dev/null
for part in android ios web .metadata; do
  [ -e "$TMP/$SNAKE/$part" ] && cp -R "$TMP/$SNAKE/$part" "$DEST/"
done
# Readable app name on the home screen and in the browser tab.
if [ -f "$DEST/web/manifest.json" ]; then
  python3 - "$DEST/web/manifest.json" "$APP_NAME" <<'PY'
import json, sys
path, name = sys.argv[1:3]
m = json.load(open(path)); m["name"] = name; m["short_name"] = name[:12]
m["description"] = f"{name}: notes"
json.dump(m, open(path, "w"), indent=4); open(path, "a").write("\n")
PY
fi
# Android: no adb/cloud backups of app data (tokens included). Cleartext HTTP is already off by default
# (targetSdk >= 28); debug builds alone turn it on so the emulator can reach a local API at http://10.0.2.2:8080.
MANIFEST="$DEST/android/app/src/main/AndroidManifest.xml"
if [ -f "$MANIFEST" ] && ! grep -q allowBackup "$MANIFEST"; then
  perl -0pi -e 's/<application\b/<application\n        android:allowBackup="false"/' "$MANIFEST"
fi
# The app calls an API, so release builds need INTERNET (flutter create only adds it to debug/profile).
if [ -f "$MANIFEST" ] && ! grep -q 'android.permission.INTERNET' "$MANIFEST"; then
  perl -0pi -e 's#(<manifest[^>]*>)#$1\n    <uses-permission android:name="android.permission.INTERNET"/>#' "$MANIFEST"
fi
DEBUG_MANIFEST="$DEST/android/app/src/debug/AndroidManifest.xml"
if [ -f "$DEBUG_MANIFEST" ] && ! grep -q usesCleartextTraffic "$DEBUG_MANIFEST"; then
  perl -0pi -e 's#</manifest>#    <application android:usesCleartextTraffic="true" />\n</manifest>#' "$DEBUG_MANIFEST"
fi
# Import order depends on the package name (package:<app>/... sorts among dio, flutter, go_router), so let the
# real tools sort and format for this name. This also fetches packages from the committed pubspec.lock.
(cd "$DEST" && flutter pub get --enforce-lockfile >/dev/null && dart fix --apply >/dev/null && dart format lib test >/dev/null)
echo "flutter-app: android/ ios/ web/ ready (org $ORG); imports sorted for package $SNAKE."
