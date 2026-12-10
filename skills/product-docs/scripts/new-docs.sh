#!/usr/bin/env bash
# Starts a product docs folder in a project: docs-src/ (config + starter pages) and a `make docs` target.
#   bash new-docs.sh "Product name" [project-dir]
# Never overwrites: stops if docs-src/ already exists.
set -euo pipefail
NAME="${1:?usage: new-docs.sh \"Product name\" [project-dir]}"
DIR="${2:-.}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
[ -e "$DIR/docs-src" ] && { echo "docs-src/ already exists in $DIR; not touching it"; exit 1; }
case "$NAME" in *[\"\\\<\>]*) echo "product name must not contain quotes, backslashes or < >"; exit 2 ;; esac
cp -R "$HERE/starter" "$DIR/docs-src"
ESC_NAME=$(printf '%s' "$NAME" | sed 's/[&|]/\\&/g')
find "$DIR/docs-src" -type f \( -name '*.md' -o -name '*.json' \) -exec sed -i.bak "s|{{PRODUCT}}|$ESC_NAME|g" {} + 
find "$DIR/docs-src" -name '*.bak' -delete
if [ -f "$DIR/Makefile" ] && ! grep -q '^docs:' "$DIR/Makefile"; then
  cat >> "$DIR/Makefile" <<MK

DOCS_ENGINE ?= $HERE/engine/build.mjs
.PHONY: docs docs-check
docs: ## Build the product docs site into docs/
	node \$(DOCS_ENGINE) --src docs-src --out docs
docs-check: ## Fail if docs/ is out of date (CI)
	node \$(DOCS_ENGINE) --src docs-src --out docs --check
MK
  echo "Added make docs / docs-check to $DIR/Makefile"
fi
echo "Created $DIR/docs-src with $(ls "$DIR/docs-src/content" | wc -l | tr -d ' ') starter pages. Next: follow the product-docs skill (fill pages, generate references, make docs)."
