# Security policy

## Reporting a vulnerability
Please report privately via GitHub Security Advisories ("Report a vulnerability" on the Security tab) rather than a
public issue. You'll get an acknowledgement within 3 working days and a fix plan within 14 days for confirmed issues.

## Supported versions
Only the latest store release and the latest OTA update on its channel receive security fixes.

## How this app stays secure
- Every change runs `make check` (lint, tests, security scan) locally and in CI.
- Dependencies are updated by Renovate (Expo SDK packages as one reviewed group) and scanned nightly for CVEs.
- The app bundle holds no secrets: `EXPO_PUBLIC_*` values are public by design. Tokens live only in the platform's
  secure storage (Keychain / Android Keystore via expo-secure-store), never in AsyncStorage or logs.
- Release builds refuse a non-https API URL. Signing keys and store credentials live in EAS or the CI secret store,
  never in git.
