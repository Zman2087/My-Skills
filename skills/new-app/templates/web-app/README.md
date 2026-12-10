# {{APP_NAME}}

A web front end for the notes API: list notes newest first (with "Load more"), and create, edit and delete them. React 19, Vite and TypeScript; served in production by unprivileged nginx with a strict Content Security Policy.

## Quick start
You need the notes API running (any of the backend templates), by default on `http://localhost:8080`.

```bash
make setup     # npm ci + pre-commit hooks
make run       # http://localhost:5173, /v1 is proxied to API_PROXY_TARGET
```

Production image:
```bash
make docker-build
docker compose up -d   # http://localhost:3000, nginx proxies /v1 to API_UPSTREAM
```

## Make targets
| Target | Does |
|---|---|
| `make setup` | `npm ci` and pre-commit hooks |
| `make fmt` | prettier + eslint `--fix` |
| `make lint` | prettier check, eslint (typescript-eslint strict, jsx-a11y strict, react-hooks, security), `tsc --noEmit` |
| `make test` | vitest + Testing Library with coverage (80% gate) |
| `make scan` | `scripts/security-scan.sh`: gitleaks, semgrep, osv-scanner, `npm audit`, trivy config |
| `make check` | `lint` + `test` + `scan` (what CI runs) |
| `make run` | Vite dev server |
| `make build` | type-check and build `dist/` |
| `make migrate` | nothing (no database); kept so every repo has the same targets |
| `make upgrade` | bump dependencies within their majors, audit, lint and test |
| `make docker-build` | build `{{APP_NAME}}:dev` (nginx serving `dist/`) |
| `make clean` | remove `dist/`, `coverage/`, `node_modules/` |
| `make help` | list targets |

## Configuration
| Variable | Used by | Default | Notes |
|---|---|---|---|
| `VITE_API_URL` | the bundle (build time) | empty = same origin | **Public**: compiled into the JavaScript. Never put secrets in any `VITE_*` variable. |
| `API_PROXY_TARGET` | `make run`, `vite preview` | `http://localhost:8080` | where the dev server proxies `/v1` |
| `API_UPSTREAM` | the nginx image (runtime) | `http://api:8080` (compose: `http://host.docker.internal:8080`) | where nginx proxies `/v1`; resolved per request, so nginx starts before the API |
| `WEB_PORT` | `compose.yaml` | `3000` | host port |

On Linux without Docker Desktop, `host.docker.internal` isn't in DNS: set `API_UPSTREAM` to the host's address (for example `http://172.17.0.1:8080`).

## Layout
```
src/
  main.tsx               mounts <App api={createNotesApi()} />
  App.tsx                page: list, load more, create, edit, delete
  components/            NoteForm (create/edit), NoteItem (view/edit/confirm delete)
  api/client.ts          typed fetch wrapper, ApiError (problem+json)
  api/types.ts           wire types
  validation.ts          client-side rules mirroring the API
  styles.css             design tokens + styles
nginx/                   nginx.conf, site template, security headers (CSP)
public/                  static files copied as-is
```

## Security
- **CSP and headers** (`nginx/security-headers.conf`): `default-src 'none'`; scripts, styles, images, fonts and `connect-src` only from `'self'`; no inline code; `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, `object-src 'none'`; Trusted Types required. Plus `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, COOP/CORP and HSTS (only honoured over HTTPS). Check a build with `npm run build && npm run preview`, which sends the same headers.
- **Plan for changes:** a new third-party origin (analytics, fonts, a cross-origin API) means adding exactly that origin to the one directive that needs it, never `'unsafe-inline'` or `*`. Load third-party scripts with Subresource Integrity.
- No secrets in the bundle: only `VITE_*` variables are exposed to client code, and they are public by definition. Authentication, when added, belongs in `HttpOnly; Secure; SameSite` cookies set by the API, not in `localStorage`.
- Text is rendered through React (escaped); there is no `dangerouslySetInnerHTML`.
- The image runs nginx as uid 101 with a read-only root filesystem (compose: `read_only`, `tmpfs: /tmp`, `cap_drop: ALL`, `no-new-privileges`).
- [`SECURITY.md`](SECURITY.md) explains reporting; `make scan` and [`.github/workflows/security.yml`](.github/workflows/security.yml) scan every push, PR and nightly; [`ci.yml`](.github/workflows/ci.yml) builds the image, writes an SBOM and fails on fixable HIGH/CRITICAL CVEs; [`renovate.json`](renovate.json) keeps dependencies, images and actions current.
