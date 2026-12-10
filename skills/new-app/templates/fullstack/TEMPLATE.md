summary: Overlay: a backend template in api/ (API_TEMPLATE, default go-service) + web-app in web/, with root Makefile, compose and CI
lang-skill: lang-typescript

# fullstack

Not a service of its own: an overlay that puts a notes API and the web front end in one repository.

```bash
bash skills/new-app/scripts/new-app.sh fullstack my-app                          # api/ from go-service
API_TEMPLATE=node-service bash skills/new-app/scripts/new-app.sh fullstack my-app  # or python-service, java-service
```

## How it works
`new-app.sh` copies `_common` and this overlay into `<name>/`, then runs `post-create.sh` (new-app.sh runs a template's `post-create.sh` when it has one, and doesn't copy the hook itself). The hook:
1. calls `new-app.sh` again for `<name>/api` (template `$API_TEMPLATE`, app name `<name>-api`; a Go module path gets an `/api` suffix) and `<name>/web` (`web-app`, app name `<name>-web`);
2. makes it one repo: removes the parts' `.git`, CI and security workflows, `renovate.json`, `SECURITY.md`, `CHANGELOG.md`, `.editorconfig`, the duplicate ADR, and a part's `.pre-commit-config.yaml` when it is identical to the root's;
3. moves the API's dev container to the root (its language image plus the shared features, which include Node for `web/`) and drops the web one;
4. writes the root `.env.example` (database credentials, host ports, and the API's in-network `DATABASE_URL`) from `api/.env.example`, so `make migrate` from the host and the `api` container use the same database.

## Root files
- `Makefile`: every standard target (`setup fmt lint test scan check run build migrate upgrade docker-build clean help`) runs in `api/` then `web/`; `check` = `lint test scan` in both; `run` starts both in parallel; `migrate` is the API's; `docker-build` builds `<name>-api:dev` and `<name>-web:dev`.
- `compose.yaml`: `db` (postgres:17-alpine), `api` and `web` (nginx, proxying `/v1` to `api`), with the spec's hardening (`read_only`, `tmpfs: /tmp`, `cap_drop: ALL`, `no-new-privileges`), ports bound to 127.0.0.1.
- `.github/workflows/ci.yml`: `api` and `web` jobs (the API's toolchain is picked from what `api/` contains: `go.mod`, `pyproject.toml`, `pom.xml` or `package-lock.json`), then a matrix that builds each image, writes an SBOM and fails on fixable HIGH/CRITICAL CVEs. Actions pinned to commit SHAs.
- `.github/workflows/security.yml` replaces `_common`'s: it scans each part separately, because the dependency scanners work from each part's root.
- `README.md`.

## Limits
- App names longer than 37 characters fail, since the parts are named `<name>-api` / `<name>-web` (new-app.sh allows 41).
- The `java-version` in `ci.yml` is 25; change it if `api/` targets another release.
