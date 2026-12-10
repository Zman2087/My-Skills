#!/usr/bin/env bash
# Prints a fingerprint of the repo's pending code changes (uncommitted + commits not on the upstream/base branch).
# Empty output = nothing to review. Used by security-gate.sh and mark-reviewed.sh.
set -uo pipefail
cd "${1:-.}" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
CODE='\.(go|py|java|kt|kts|js|jsx|ts|tsx|mjs|cjs|rb|php|rs|c|cc|cpp|h|cs|swift|scala|sql|sh|bash|ps1|tf|hcl|yaml|yml|toml|json|xml|gradle|html|vue|svelte|astro)$|(^|/)(Dockerfile|Containerfile|Makefile|Jenkinsfile|go\.mod|go\.sum|requirements[^/]*\.txt|pom\.xml|package\.json|package-lock\.json|uv\.lock|poetry\.lock|pnpm-lock\.yaml)$'
base="$(git rev-parse --abbrev-ref --symbolic-full-name @{upstream} 2>/dev/null || true)"
[ -z "$base" ] && for b in origin/main origin/master main master; do git rev-parse -q --verify "$b" >/dev/null && { base="$b"; break; }; done
files="$( { git diff --name-only HEAD 2>/dev/null; git ls-files --others --exclude-standard; if [ -n "$base" ] && [ "$(git rev-parse HEAD)" != "$(git rev-parse "$base")" ]; then
    if mb="$(git merge-base HEAD "$base" 2>/dev/null)"; then git diff --name-only "$mb" HEAD; else git ls-files; fi   # no shared history (squash, orphan): review everything
  fi; } | sort -u | grep -E "$CODE" || true)"
[ -z "$files" ] && exit 0
{ echo "$files"; echo "$files" | while read -r f; do [ -f "$f" ] && git hash-object "$f" || echo "deleted:$f"; done; } | git hash-object --stdin
