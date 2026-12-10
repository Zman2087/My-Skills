#!/usr/bin/env bash
# Show (default) or apply (--apply) upstream changes to vendored third-party skills listed in upstream.tsv.
# Local additions are kept: files that exist only here are never deleted. Review the diff, then commit.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"; APPLY=0; [ "${1:-}" = "--apply" ] && APPLY=1
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
grep -v '^#' "$REPO/upstream.tsv" | while IFS=$'\t' read -r skill repo path pin; do
  [ -n "$skill" ] || continue
  git clone -q --depth 1 "https://github.com/$repo" "$TMP/$skill"
  head="$(git -C "$TMP/$skill" rev-parse --short=12 HEAD)"
  echo "== $skill ($repo) pinned $pin, upstream $head"
  diff -rq "$TMP/$skill/$path" "$REPO/skills/$skill" | grep -v "Only in $REPO" || echo "   no upstream changes"
  if [ $APPLY = 1 ]; then
    rsync -a "$TMP/$skill/$path/" "$REPO/skills/$skill/"
    [ -f "$TMP/$skill/LICENSE" ] && cp "$TMP/$skill/LICENSE" "$REPO/skills/$skill/LICENSE"
    sed -i.bak "s#^\($skill\t.*\t\)[0-9a-f]*\$#\1$head#" "$REPO/upstream.tsv" && rm -f "$REPO/upstream.tsv.bak"
    echo "   applied"
  fi
done
[ $APPLY = 1 ] && "$REPO/scripts/apply-house.sh"
exit 0
