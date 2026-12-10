#!/usr/bin/env bash
# Pull skills you made or edited outside the repo (real folders in ~/.claude/skills or ~/.agents/skills) into skills/,
# then re-run install.sh so those folders become links. Nothing is deleted; run `git diff` to review.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
for base in "$HOME/.claude/skills" "$HOME/.agents/skills"; do
  [ -d "$base" ] || continue
  for d in "$base"/*/; do
    d="${d%/}"; name="$(basename "$d")"
    [ -L "$d" ] && continue; [ -f "$d/SKILL.md" ] || continue
    case "$name" in synced|.*) continue;; esac
    rsync -a --exclude node_modules --exclude .DS_Store "$d/" "$REPO/skills/$name/"
    echo "captured $name from $base"
  done
done
"$REPO/install.sh"
