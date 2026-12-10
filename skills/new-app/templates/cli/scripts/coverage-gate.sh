#!/usr/bin/env bash
# Fail when statement coverage of the gated packages is below the threshold.
#
#   bash scripts/coverage-gate.sh <coverage.out> <min-percent> <package-path-fragment>...
#
# Example: bash scripts/coverage-gate.sh coverage.out 80 /internal/notes/ /internal/http/
set -euo pipefail
profile="$1"; min="$2"; shift 2
[ -f "$profile" ] || { echo "coverage-gate: $profile not found (run make test)"; exit 1; }

total=0; covered=0
for frag in "$@"; do
  # profile lines: <file>:<start>,<end> <statements> <hit-count>
  read -r t c < <(awk -v frag="$frag" 'NR > 1 && index($1, frag) && $1 !~ /test\// { t += $2; if ($3 > 0) c += $2 } END { print t+0, c+0 }' "$profile")
  pct=$(awk -v t="$t" -v c="$c" 'BEGIN { printf "%.1f", (t ? 100 * c / t : 0) }')
  echo "coverage ${frag}: ${pct}%"
  total=$((total + t)); covered=$((covered + c))
done
pct=$(awk -v t="$total" -v c="$covered" 'BEGIN { printf "%.1f", (t ? 100 * c / t : 0) }')
if awk -v p="$pct" -v m="$min" 'BEGIN { exit !(p + 0 < m + 0) }'; then
  echo "coverage-gate: FAIL ${pct}% < ${min}% (gated packages: $*)"; exit 1
fi
echo "coverage-gate: ok ${pct}% >= ${min}%"
