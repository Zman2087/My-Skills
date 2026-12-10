#!/usr/bin/env bash
# My-Skills installer: one source of truth for every agent harness.
#
#   ./install.sh                  link skills + house rules into every agent on this machine (user scope)
#   ./install.sh --project DIR    copy skills + house rules into a project, so any agent opened there (or in CI / cloud) gets them
#   ./install.sh --plugins        also install the Claude Code plugins listed in plugins.txt
#   ./install.sh --uninstall      remove the links and rule blocks this script added
#   ./install.sh --dry-run        show what would happen
#   ./install.sh --no-hooks       don't register the Claude Code security gate (Stop hook)
#
# Private extras: list extra folders (one per line) in ~/.config/my-skills/extra-dirs. Each may hold skills/<name>/
# and an AGENTS.md; they are linked and loaded on this machine only (user scope), never copied by --project.
#
# Skills use the open Agent Skills format (skills/<name>/SKILL.md with name + description frontmatter),
# which Claude Code, Codex, Gemini CLI, OpenCode, Cursor and Copilot all read. Harnesses without a skill
# loader still get AGENTS.md, which indexes the skills by path.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILLS="$REPO/skills"
EXTRA_FILE="$HOME/.config/my-skills/extra-dirs"
extra_dirs() { [ -f "$EXTRA_FILE" ] && grep -vE '^\s*(#|$)' "$EXTRA_FILE" | sed "s#^~#$HOME#" | while read -r d; do [ -d "$d" ] && echo "$d"; done; return 0; }
MODE=user; PROJECT=""; DRY=0; PLUGINS=0; HOOKS=1
while [ $# -gt 0 ]; do
  case "$1" in
    --project) MODE=project; PROJECT="$(cd "$2" && pwd)"; shift ;;
    --uninstall) MODE=uninstall ;;
    --plugins) PLUGINS=1 ;;
    --dry-run) DRY=1 ;;
    --no-hooks) HOOKS=0 ;;
    -h|--help) sed -n 2,13p "$0"; exit 0 ;;
    *) echo "unknown option $1"; exit 2 ;;
  esac; shift
done

run() { if [ $DRY = 1 ]; then echo "  would: $*"; else "$@"; fi; }
STAMP="$(date +%Y%m%d-%H%M%S)"
BEGIN="<!-- my-skills:begin (managed by My-Skills/install.sh; edit AGENTS.md in the repo instead) -->"
END="<!-- my-skills:end -->"

# Strip our managed block from a file (if present).
strip_block() {
  local f="$1"; [ -f "$f" ] || return 0
  grep -q "my-skills:begin" "$f" || return 0
  run python3 - "$f" <<'PY'
import re,sys; p=sys.argv[1]; s=open(p).read()
s=re.sub(r'\n?<!-- my-skills:begin.*?<!-- my-skills:end -->\n?', '\n', s, flags=re.S)
open(p,'w').write(s.strip()+'\n' if s.strip() else '')
PY
}
# Write our block (body from stdin) into a rules file, replacing any older block.
put_block() {
  local f="$1" body; body="$(cat)"
  run mkdir -p "$(dirname "$f")"
  strip_block "$f"
  [ $DRY = 1 ] && { echo "  would: add rules block to $f"; return; }
  { [ -s "$f" ] && echo; echo "$BEGIN"; echo "$body"; echo "$END"; } >> "$f"
  echo "  rules -> $f"
}
rules_body() {  # $1 = where the skills live for this harness; $2 = include private extras (user scope only)
  sed "s#skills/<name>/SKILL.md#$1/<name>/SKILL.md#" "$REPO/AGENTS.md"
  [ "${2:-}" = extras ] && extra_dirs | while read -r d; do [ -f "$d/AGENTS.md" ] && { echo; cat "$d/AGENTS.md"; }; done
  return 0
}

# Skill folders each harness scans (user scope). Created only if the agent's home exists, except the shared ones.
skill_dirs() {
  echo "$HOME/.claude/skills"            # Claude Code
  echo "$HOME/.agents/skills"            # shared standard: Codex, OpenCode, Gemini CLI, Cursor, others
  [ -d "$HOME/.codex" ]           && echo "$HOME/.codex/skills"
  [ -d "$HOME/.gemini" ]          && echo "$HOME/.gemini/skills"
  # OpenCode, Cursor and Copilot already read ~/.claude/skills and/or ~/.agents/skills, so they get no extra copy (avoids duplicates).
  return 0
}

link_skills() {
  local dest="$1" s name target src
  run mkdir -p "$dest"
  for s in "$SKILLS"/*/ $(extra_dirs | while read -r d; do ls -d "$d"/skills/*/ 2>/dev/null; done); do
    name="$(basename "$s")"; target="$dest/$name"
    if [ -L "$target" ]; then run rm "$target"
    elif [ -e "$target" ]; then   # a real folder from before: keep it as a backup, never delete
      run mkdir -p "$dest/.my-skills-backup-$STAMP"; run mv "$target" "$dest/.my-skills-backup-$STAMP/$name"
      echo "  backed up existing $target"
    fi
    run ln -s "${s%/}" "$target"
  done
  echo "  skills -> $dest"
}

unlink_skills() {
  local dest="$1" l
  [ -d "$dest" ] || return 0
  for l in "$dest"/*; do
    [ -L "$l" ] || continue
    case "$(readlink "$l")" in "$SKILLS"/*) run rm "$l"; echo "  unlinked $l"; continue;; esac
    extra_dirs | while read -r d; do case "$(readlink "$l")" in "$d"/skills/*) run rm "$l"; echo "  unlinked $l";; esac; done
  done
}

check_deps() {
  echo "Dependencies:"
  for c in node git ffmpeg cwebp npx; do
    if command -v $c >/dev/null 2>&1; then echo "  ok   $c"; else echo "  MISSING $c"; fi
  done
  node -e 'import("playwright").then(()=>console.log("  ok   playwright")).catch(()=>console.log("  MISSING playwright (npm i -g playwright && npx playwright install chromium)"))' 2>/dev/null || true
  [ -n "${GEMINI_API_KEY:-}" ] || [ -f "$HOME/.config/my-skills/gemini-api-key" ] \
    && echo "  ok   Gemini key (nano-banana)" || echo "  note no Gemini key yet: put it in ~/.config/my-skills/gemini-api-key (chmod 600)"
}

# Claude Code security gate: a Stop hook in ~/.claude/settings.json (backed up first). $1 = add|remove
claude_hook() {
  local f="$HOME/.claude/settings.json" cmd="bash \"$SKILLS/secure-code/scripts/security-gate.sh\""
  [ $DRY = 1 ] && { echo "  would: $1 security gate Stop hook in $f"; return; }
  mkdir -p "$HOME/.claude"; [ -f "$f" ] && cp "$f" "$f.bak-my-skills"
  python3 - "$f" "$1" "$cmd" <<'PY'
import json,os,sys
f,act,cmd=sys.argv[1:]; d=json.load(open(f)) if os.path.exists(f) and os.path.getsize(f) else {}
stop=d.setdefault("hooks",{}).setdefault("Stop",[])
stop[:]=[g for g in stop if not any("security-gate.sh" in h.get("command","") for h in g.get("hooks",[]))]
if act=="add": stop.append({"hooks":[{"type":"command","command":cmd,"timeout":20}]})
if not stop: d["hooks"].pop("Stop")
if not d["hooks"]: d.pop("hooks")
json.dump(d,open(f,"w"),indent=2); open(f,"a").write("\n")
PY
  echo "  security gate -> $f ($1)"
}

install_plugins() {
  command -v claude >/dev/null 2>&1 || { echo "  claude CLI not found, skipping plugins"; return; }
  grep -vE '^\s*(#|$)' "$REPO/plugins.txt" | while read -r p; do
    run claude plugin install "$p" --scope user || echo "  could not install $p (install it from /plugin)"
  done
}

case "$MODE" in
user)
  echo "Installing My-Skills from $REPO"
  skill_dirs | while read -r d; do link_skills "$d"; done
  # Claude Code: import the repo file so edits apply instantly.
  { printf '@%s/AGENTS.md\n' "$REPO"; extra_dirs | while read -r d; do [ -f "$d/AGENTS.md" ] && printf '@%s/AGENTS.md\n' "$d"; done; } | put_block "$HOME/.claude/CLAUDE.md"
  # Harnesses without imports get a copy; re-run install.sh after editing AGENTS.md.
  rules_body "$HOME/.agents/skills" extras | put_block "$HOME/.agents/AGENTS.md"
  [ -d "$HOME/.codex" ]           && rules_body "$HOME/.codex/skills" extras | put_block "$HOME/.codex/AGENTS.md"
  [ -d "$HOME/.gemini" ]          && rules_body "$HOME/.gemini/skills" extras | put_block "$HOME/.gemini/GEMINI.md"
  [ -d "$HOME/.config/opencode" ] && rules_body "$HOME/.config/opencode/skills" extras | put_block "$HOME/.config/opencode/AGENTS.md"
  # One scroll-craft workspace for every project on this machine, so the fingerprint gate sees all builds.
  if [ ! -f "$HOME/.scrollcraft.json" ] && [ -z "${SCROLLCRAFT_HOME:-}" ]; then
    WS="$HOME/scrollcraft"
    if [ $DRY = 1 ]; then echo "  would: write ~/.scrollcraft.json -> $WS"
    else printf '{ "workspace": "%s" }\n' "$WS" > "$HOME/.scrollcraft.json"; echo "  scroll-craft workspace -> $WS (~/.scrollcraft.json)"; fi
  fi
  [ $HOOKS = 1 ] && claude_hook add
  [ $PLUGINS = 1 ] && install_plugins
  check_deps
  echo "Done. Restart open agent sessions to pick up the skills." ;;
project)
  echo "Installing My-Skills into project $PROJECT"
  for d in .agents/skills .claude/skills; do
    run mkdir -p "$PROJECT/$d"
    for s in "$SKILLS"/*/; do run rsync -a --delete "${s}" "$PROJECT/$d/$(basename "$s")/"; done
    echo "  skills -> $PROJECT/$d"
  done
  rules_body ".agents/skills" | put_block "$PROJECT/AGENTS.md"
  printf '@AGENTS.md' | put_block "$PROJECT/CLAUDE.md"
  printf '@AGENTS.md' | put_block "$PROJECT/GEMINI.md"
  run mkdir -p "$PROJECT/.cursor/rules"
  if [ $DRY = 0 ]; then
    { printf -- '---\ndescription: House rules and skill index (My-Skills)\nalwaysApply: true\n---\n'; rules_body ".agents/skills"; } > "$PROJECT/.cursor/rules/my-skills.mdc"
    mkdir -p "$PROJECT/.github"; rules_body ".agents/skills" | put_block "$PROJECT/.github/copilot-instructions.md"
  fi
  echo "  rules -> AGENTS.md, CLAUDE.md, GEMINI.md, .cursor/rules, .github/copilot-instructions.md" ;;
uninstall)
  for d in "$HOME/.claude/skills" "$HOME/.agents/skills" "$HOME/.codex/skills" "$HOME/.gemini/skills" \
           "$HOME/.config/opencode/skills" "$HOME/.cursor/skills" "$HOME/.copilot/skills"; do unlink_skills "$d"; done
  claude_hook remove
  for f in "$HOME/.claude/CLAUDE.md" "$HOME/.agents/AGENTS.md" "$HOME/.codex/AGENTS.md" "$HOME/.gemini/GEMINI.md" "$HOME/.config/opencode/AGENTS.md"; do strip_block "$f"; done
  echo "Uninstalled (backups of earlier skill folders are kept in .my-skills-backup-* folders)." ;;
esac
