#!/usr/bin/env bash
# Claude Code Stop hook: before a session ends with unreviewed code changes in a git repo, ask for a security review.
# Reads the hook JSON on stdin. Blocks once per change set (never loops: stop_hook_active lets it end).
set -uo pipefail
input="$(cat)"
echo "$input" | grep -q '"stop_hook_active": *true' && exit 0
cwd="$(echo "$input" | sed -n 's/.*"cwd": *"\([^"]*\)".*/\1/p')"; cwd="${cwd:-$PWD}"
[ "${MY_SKILLS_SECURITY_GATE:-on}" = off ] && exit 0
cd "$cwd" 2>/dev/null || exit 0
state="$(bash "$(dirname "$0")/review-state.sh" .)"
[ -z "$state" ] && exit 0
stamp="$(git rev-parse --git-dir 2>/dev/null)/my-skills-security-reviewed"
[ -f "$stamp" ] && [ "$(cat "$stamp")" = "$state" ] && exit 0
here="$(cd "$(dirname "$0")" && pwd)"
cat <<JSON
{"decision":"block","reason":"Security gate (My-Skills): this repo has code changes that have not had a security review. Before finishing: 1) run the /security-review skill on the pending changes, 2) run: bash $here/security-scan.sh . (or make scan), 3) fix real findings or explain why any are not exploitable, 4) run: bash $here/mark-reviewed.sh . then finish and include the review result in your report. To turn the gate off for this shell only, the user can set MY_SKILLS_SECURITY_GATE=off."}
JSON
exit 0
