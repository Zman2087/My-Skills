#!/usr/bin/env bash
# Insert (or refresh) each patches/<skill>-house.md into skills/<skill>/SKILL.md, right after the first H1 heading.
# Idempotent: the block sits between markers and is replaced on every run. update-upstream.sh calls this after --apply.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
for p in "$REPO"/patches/*-house.md; do
  skill="$(basename "$p" -house.md)"; f="$REPO/skills/$skill/SKILL.md"
  [ -f "$f" ] || { echo "skip $skill (no SKILL.md)"; continue; }
  python3 - "$f" "$p" <<'PY'
import re,sys
f,p=sys.argv[1],sys.argv[2]; s=open(f).read(); body=open(p).read().strip()
B,E='<!-- house:begin (from My-Skills/patches; do not edit here) -->','<!-- house:end -->'
s=re.sub(r'\n*'+re.escape(B)+r'.*?'+re.escape(E)+r'\n*','\n\n',s,flags=re.S)
m=re.search(r'^# .*$',s,flags=re.M)
i=m.end() if m else 0
s=s[:i]+'\n\n'+B+'\n'+body+'\n'+E+'\n\n'+s[i:].lstrip('\n')
open(f,'w').write(s)
PY
  echo "house overrides -> skills/$skill/SKILL.md"
done
