summary: React 19 + Vite + TypeScript front end for the notes API, served by unprivileged nginx with a strict CSP
lang-skill: lang-typescript

# web-app

A single-page front end for the shared "notes" API (any backend template: `go-service`, `python-service`, `java-service`, `node-service`). It lists notes newest first with cursor "Load more", and creates, edits and deletes them.

## What's inside
- `src/api/client.ts`: typed fetch wrapper (`createNotesApi`). Non-2xx responses become `ApiError` carrying the RFC 9457 problem (with `fieldErrors` from 422s); network failures become status 0. 10s timeout per call.
- `src/validation.ts`: the API's rules mirrored on the client (title required/non-blank, ≤ 200; body ≤ 10 000). Server 422 field errors are shown in the same place.
- `src/App.tsx`, `src/components/`: the page. Labelled fields with `aria-invalid`/`aria-describedby`, focus moved to the first invalid field, focus returned after edit/cancel, inline delete confirmation that focuses the safe choice, a polite live region for announcements, skip link, visible `:focus-visible` rings, reduced-motion support, light and dark themes.
- `src/styles.css`: design tokens (type, spacing, colour, radius) as CSS custom properties; no CSS framework, no web fonts (system and serif stacks, so the CSP stays `font-src 'self'`).
- `nginx/`: config for `nginxinc/nginx-unprivileged`: security headers and CSP (`security-headers.conf`, also used by `vite preview`), SPA fallback, immutable caching for hashed assets, `/v1/` proxied to `API_UPSTREAM`, JSON access log, `/healthz`.
- Tests: vitest + Testing Library (component flows with a fake API, API client with mocked `fetch`, validation). 80% coverage gate. No Playwright suite is included (optional); the template was verified with a Playwright screenshot against a running API.

## Stack and versions (checked 2026-12)
| Piece | Version |
|---|---|
| Node.js | 24 LTS (build only) |
| React / react-dom | 19.3.1 |
| Vite / @vitejs/plugin-react | 8.4.2 / 6.3.1 |
| TypeScript | 6.0.3 (typescript-eslint supports `<6.1`) |
| vitest / @vitest/coverage-v8 | 5.1.2, jsdom 31.0.1 |
| Testing Library | react 16.3.3, dom 10.4.2, user-event 14.6.14, jest-dom 8.0.0 |
| eslint | 9.39.5 (eslint-plugin-jsx-a11y 6.10.2 supports up to eslint 9) with typescript-eslint 8.75.0 strict, jsx-a11y strict, react-hooks 7.1.1, security 4.2.1 |
| prettier | 3.10.2 |
| Images | build `node:24.24.0-trixie-slim`, serve `nginxinc/nginx-unprivileged:1.31.7-alpine` (mainline) + `apk upgrade` |

## Choices
- **Same-origin API.** The bundle calls `/v1/...` on its own origin by default: Vite's dev server proxies it (`API_PROXY_TARGET`), nginx proxies it in the image (`API_UPSTREAM`). So there's no CORS to configure on the API and the CSP keeps `connect-src 'self'`. `VITE_API_URL` exists for a cross-origin API; then add that origin to `connect-src` and enable CORS on the API.
- **CSP as a response header, not a meta tag**, because Vite's dev server injects inline scripts for hot reload. The header comes from `nginx/security-headers.conf`; `vite preview` sends the same headers so a production build can be checked locally.
- **Trusted Types enforced** (`require-trusted-types-for 'script'`): React never needs `innerHTML`, so any DOM-XSS sink is blocked.
- **nginx mainline + `apk upgrade`:** at the time of writing the stable `1.30.6` unprivileged image carried 33 fixable HIGH/CRITICAL CVEs (its nginx package is pinned to the nginx.org build); `1.31.7` plus `apk upgrade` scanned clean.
- **`make migrate` is a no-op** that says so, to keep the standard target set.
- **Scanner config:** `trivy.yaml` skips `node_modules`.
