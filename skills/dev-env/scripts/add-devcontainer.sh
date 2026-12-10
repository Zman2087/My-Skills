#!/usr/bin/env bash
# Add the standard dev container to an existing repo: shared base + language layer from the new-app templates.
#   bash add-devcontainer.sh <go|python|java|node> [repo-dir]
set -euo pipefail
LANG_="${1:?go|python|java|node}"; DEST="$(cd "${2:-.}" && pwd)"
T="$(cd "$(dirname "$0")/../../new-app/templates" && pwd)"
L="$T/${LANG_}-service/.devcontainer/devcontainer.json"
[ -f "$L" ] || { echo "no language layer at $L"; exit 2; }
[ -e "$DEST/.devcontainer/devcontainer.json" ] && { echo "$DEST/.devcontainer/devcontainer.json exists; not overwriting"; exit 1; }
mkdir -p "$DEST/.devcontainer"
python3 - "$T/_common/.devcontainer/devcontainer.common.json" "$L" "$DEST/.devcontainer/devcontainer.json" "$(basename "$DEST")" <<'PY'
import json,sys
c=json.load(open(sys.argv[1])); t=json.load(open(sys.argv[2]))
out={**c,**t}; out["features"]={**c.get("features",{}),**t.get("features",{})}
ext=c.get("customizations",{}).get("vscode",{}).get("extensions",[])+t.get("customizations",{}).get("vscode",{}).get("extensions",[])
out.setdefault("customizations",{}).setdefault("vscode",{})["extensions"]=sorted(set(ext))
out["name"]=sys.argv[4]
if "make setup" in out.get("postCreateCommand",""): out["postCreateCommand"]="if [ -f Makefile ] && grep -q '^setup:' Makefile; then make setup; fi"
json.dump(out,open(sys.argv[3],"w"),indent=2); open(sys.argv[3],"a").write("\n")
PY
echo "wrote $DEST/.devcontainer/devcontainer.json"
