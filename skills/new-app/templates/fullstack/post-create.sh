#!/usr/bin/env bash
# fullstack post-create hook. new-app.sh runs it after copying _common + this overlay into DEST:
#
#   NEW_APP=<path to new-app.sh> APP_NAME=<name> MODULE=<module> bash post-create.sh <dest>
#
# It scaffolds the two parts with new-app.sh itself, then turns them into one repo:
#   <dest>/api  from $API_TEMPLATE (default go-service): go-service, python-service, java-service, node-service
#   <dest>/web  from web-app
set -euo pipefail

DEST="${1:?usage: post-create.sh <dest-dir>}"
: "${NEW_APP:?NEW_APP (path to new-app.sh) is required}" "${APP_NAME:?APP_NAME is required}"
API_TEMPLATE="${API_TEMPLATE:-go-service}"
MODULE="${MODULE:-}"

case "$API_TEMPLATE" in
  fullstack | web-app | _common) echo "API_TEMPLATE must be a backend template, not '$API_TEMPLATE'" >&2; exit 2 ;;
esac

# Module for the API: a Go module path gets an /api suffix (it lives in a subdirectory of the repo);
# a Java package root (no slash) is passed through; anything else falls back to the template default.
MODULE_ARGS=()
case "$MODULE" in
  */*) [ "$API_TEMPLATE" = go-service ] && MODULE_ARGS=(--module "$MODULE/api") ;;
  ?*) MODULE_ARGS=(--module "$MODULE") ;;
esac

echo "fullstack: api/ from '$API_TEMPLATE', web/ from 'web-app'"
bash "$NEW_APP" "$API_TEMPLATE" "$APP_NAME-api" "$DEST/api" ${MODULE_ARGS[@]+"${MODULE_ARGS[@]}"}
bash "$NEW_APP" web-app "$APP_NAME-web" "$DEST/web"

# One repository: the root owns git, CI, security workflow, Renovate, changelog, ADRs and editor config.
for part in api web; do
  dir="$DEST/$part"
  [ -d "$dir/.git" ] && rm -rf "${dir:?}/.git"
  rm -f "$dir/.github/workflows/ci.yml" "$dir/.github/workflows/security.yml" \
    "$dir/renovate.json" "$dir/.editorconfig" "$dir/SECURITY.md" "$dir/CHANGELOG.md" \
    "$dir/docs/adr/0001-record-architecture-decisions.md"
  # pre-commit only reads the root config: drop a part's copy when it adds nothing.
  if cmp -s "$dir/.pre-commit-config.yaml" "$DEST/.pre-commit-config.yaml"; then rm -f "$dir/.pre-commit-config.yaml"; fi
  find "$dir/.github" "$dir/docs" -depth -type d -empty -delete 2>/dev/null || true
done

# Dev container: the API's (its language image + the shared features, which include Node for web/),
# moved to the root so `make setup` there prepares both parts.
mkdir -p "$DEST/.devcontainer"
if [ -f "$DEST/api/.devcontainer/devcontainer.json" ]; then
  python3 - "$DEST/api/.devcontainer/devcontainer.json" "$DEST/.devcontainer/devcontainer.json" "$APP_NAME" <<'PY'
import json, sys
src, dst, name = sys.argv[1:4]
cfg = json.load(open(src))
cfg["name"] = f"{name} (api + web)"
cfg["forwardPorts"] = sorted(set(cfg.get("forwardPorts", [])) | {8080, 5173, 3000})
json.dump(cfg, open(dst, "w"), indent=2)
open(dst, "a").write("\n")
PY
fi
rm -rf "${DEST:?}/api/.devcontainer" "${DEST:?}/web/.devcontainer"

# Root .env.example for compose: database credentials and the in-network DATABASE_URL, derived from
# the API's own .env.example so `make migrate` (host, localhost) and the api container (host db) agree.
python3 - "$DEST/api/.env.example" "$DEST/.env.example" <<'PY'
import sys
from urllib.parse import urlsplit, urlunsplit
src, dst = sys.argv[1:3]
env = {}
for line in open(src):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line:
        k, v = line.split("=", 1)
        env[k] = v
url = urlsplit(env.get("DATABASE_URL", "postgres://app:local-dev-only-change-me@localhost:5432/app?sslmode=disable"))
user = env.get("POSTGRES_USER", url.username or "app")
password = env.get("POSTGRES_PASSWORD", url.password or "local-dev-only-change-me")
db = env.get("POSTGRES_DB", url.path.lstrip("/") or "app")
in_network = urlunsplit((url.scheme, f"{user}:{password}@db:5432", f"/{db}", url.query, ""))
open(dst, "w").write(f"""# Root settings for compose.yaml (db + api + web). Each part also has its own .env.
# Generated from api/.env.example: keep the credentials in step with api/.env's DATABASE_URL.
POSTGRES_USER={user}
POSTGRES_PASSWORD={password}
POSTGRES_DB={db}
# Host ports (all bound to 127.0.0.1).
DB_PORT={url.port or 5432}
API_PORT=8080
WEB_PORT=3000
# DATABASE_URL the api container uses inside the compose network.
API_DATABASE_URL={in_network}
""")
PY

chmod +x "$DEST"/api/scripts/*.sh "$DEST"/web/scripts/*.sh 2>/dev/null || true
echo "fullstack: api/ and web/ ready"
