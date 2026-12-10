# Security policy

## Reporting a vulnerability
Please report privately via GitHub Security Advisories ("Report a vulnerability" on the Security tab) rather than a
public issue. You'll get an acknowledgement within 3 working days and a fix plan within 14 days for confirmed issues.

## Supported versions
Only the latest store release receives security fixes.

## How this app stays secure
- Every change runs `make check` (lint, tests, security scan) locally and in CI.
- Dependencies are updated by Renovate (pub) and scanned nightly for CVEs (osv-scanner reads `pubspec.lock`).
- The app binary holds no secrets: `--dart-define` values are public by design. Tokens live only in the platform's
  secure storage (Keychain / Android Keystore via flutter_secure_storage), never in SharedPreferences or logs.
- Release builds refuse a non-https API URL. Signing keys and store credentials live in the CI secret store,
  never in git.
