# Security policy

## Reporting a vulnerability
Please report privately via GitHub Security Advisories ("Report a vulnerability" on the Security tab) rather than a public issue. You'll get an acknowledgement within 3 working days and a fix plan within 14 days for confirmed issues.

## Supported versions
Only the latest release on `main` receives security fixes.

## How this project stays secure
- Every change runs `make check` (lint, tests, security scan) locally and in CI.
- Dependencies are updated automatically (Renovate) and scanned nightly for known CVEs. The CLI itself uses only the Go standard library.
- Secrets are never committed. The API token is read from an environment variable or a config file that must be private to the user (mode 0600); it is never accepted as a flag (flags end up in shell history and process lists) and never printed.
- The token is only sent over HTTPS, except to `localhost`. Text from the server is stripped of terminal control characters before it is shown.
