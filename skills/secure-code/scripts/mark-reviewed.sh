#!/usr/bin/env bash
# Record that the current pending changes passed security review (run after /security-review or the checklist + scan,
# and after fixing what they found). The Stop gate stays quiet until the code changes again.
set -euo pipefail
cd "${1:-.}"
state="$(bash "$(dirname "$0")/review-state.sh" .)"
[ -z "$state" ] && { echo "No pending code changes."; exit 0; }
echo "$state" > "$(git rev-parse --git-dir)/my-skills-security-reviewed"
echo "Security review recorded for the current changes ($state)."
