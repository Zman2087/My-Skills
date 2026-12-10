#!/usr/bin/env bash
# Scaffold a new app from a template: shared files (_common) + the language template, placeholders filled in.
#
#   bash new-app.sh <template> <app-name> [dest-dir] [--module github.com/org/app]
#   bash new-app.sh --list
#
# Templates: see templates/*/TEMPLATE.md. App name: lowercase letters, digits and hyphens.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"; T="$HERE/templates"
if [ "${1:-}" = "--list" ] || [ $# -lt 2 ]; then
  echo "usage: new-app.sh <template> <app-name> [dest-dir] [--module <go/java module or package root>]"; echo "templates:"
  for d in "$T"/*/; do n="$(basename "$d")"; [ "$n" = _common ] && continue; printf "  %-16s %s\n" "$n" "$(sed -n 's/^summary: //p' "$d/TEMPLATE.md" 2>/dev/null)"; done
  exit 0
fi
TPL="$1"; NAME="$2"; shift 2
DEST="./$NAME"; MODULE=""
while [ $# -gt 0 ]; do case "$1" in --module) MODULE="$2"; shift ;; *) DEST="$1" ;; esac; shift; done
[[ "$NAME" =~ ^[a-z][a-z0-9-]{1,40}$ ]] || { echo "app name must match ^[a-z][a-z0-9-]{1,40}$"; exit 2; }
[ "$TPL" = fullstack ] && [ ${#NAME} -gt 37 ] && { echo "fullstack app names are at most 37 characters (the parts add -api / -web)"; exit 2; }
[ -d "$T/$TPL" ] || { echo "unknown template $TPL (try --list)"; exit 2; }
[ -e "$DEST" ] && [ -n "$(ls -A "$DEST" 2>/dev/null)" ] && { echo "$DEST exists and is not empty"; exit 2; }
SNAKE="${NAME//-/_}"; PASCAL="$(echo "$NAME" | awk -F- '{for(i=1;i<=NF;i++) printf toupper(substr($i,1,1)) substr($i,2)}')"
if [ "$TPL" = java-service ]; then MODULE="${MODULE:-com.example.${SNAKE//_/}}"   # Maven groupId: dotted, no dashes
  [[ "$MODULE" =~ ^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$ ]] || { echo "java --module must be a groupId like com.yourorg.app"; exit 2; }
else MODULE="${MODULE:-github.com/your-org/$NAME}"; fi
LANG_SKILL="$(sed -n 's/^lang-skill: //p' "$T/$TPL/TEMPLATE.md")"
mkdir -p "$DEST"
rsync -a --exclude '.gitignore.common' --exclude 'devcontainer.common.json' "$T/_common/" "$DEST/"
rsync -a --exclude 'TEMPLATE.md' --exclude 'post-create.sh' --exclude 'node_modules' --exclude '.venv' --exclude 'target' --exclude 'bin' "$T/$TPL/" "$DEST/"
# .gitignore = shared + template's own
{ cat "$T/_common/.gitignore.common"; [ -f "$T/$TPL/.gitignore" ] && { echo; cat "$T/$TPL/.gitignore"; }; } > "$DEST/.gitignore"
# devcontainer = shared features + template's own settings (template wins on conflicts)
if [ -f "$T/$TPL/.devcontainer/devcontainer.json" ]; then
  python3 - "$T/_common/.devcontainer/devcontainer.common.json" "$T/$TPL/.devcontainer/devcontainer.json" "$DEST/.devcontainer/devcontainer.json" <<'PY'
import json,sys
c=json.load(open(sys.argv[1])); t=json.load(open(sys.argv[2]))
out={**c,**t}; out["features"]={**c.get("features",{}),**t.get("features",{})}
ext=c.get("customizations",{}).get("vscode",{}).get("extensions",[])+t.get("customizations",{}).get("vscode",{}).get("extensions",[])
out.setdefault("customizations",{}).setdefault("vscode",{})["extensions"]=sorted(set(ext))
json.dump(out,open(sys.argv[3],"w"),indent=2); open(sys.argv[3],"a").write("\n")
PY
fi
# fill placeholders in text files, and in file/dir names
export NAME SNAKE PASCAL MODULE LANG_SKILL DATE="$(date +%F)"
find "$DEST" -type f ! -path '*/.git/*' | while read -r f; do
  grep -Iq . "$f" 2>/dev/null || continue
  perl -pi -e 's/\{\{APP_NAME\}\}/$ENV{NAME}/g; s/\{\{APP_SNAKE\}\}/$ENV{SNAKE}/g; s/\{\{APP_PASCAL\}\}/$ENV{PASCAL}/g; s/\{\{MODULE\}\}/$ENV{MODULE}/g; s/placeholder\.invalid\/module/$ENV{MODULE}/g; s/\{\{LANG_SKILL\}\}/$ENV{LANG_SKILL}/g; s/\{\{DATE\}\}/$ENV{DATE}/g' "$f"
done
find "$DEST" -depth -name '*__APP_SNAKE__*' | while read -r p; do mv "$p" "${p//__APP_SNAKE__/$SNAKE}"; done
chmod +x "$DEST"/scripts/*.sh "$DEST"/mvnw 2>/dev/null || true
# template hook (e.g. fullstack scaffolds api/ and web/ by calling this script again)
if [ -f "$T/$TPL/post-create.sh" ]; then
  NEW_APP="$HERE/scripts/new-app.sh" APP_NAME="$NAME" MODULE="$MODULE" bash "$T/$TPL/post-create.sh" "$DEST"
fi
cp "$DEST/.env.example" "$DEST/.env" 2>/dev/null || true
(cd "$DEST" && git init -q -b main 2>/dev/null || true)
echo "Created $DEST from '$TPL'. Next: cd $DEST && make setup && make check && make run"
