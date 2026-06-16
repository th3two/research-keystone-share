#!/bin/bash
# H4: Stop hook — prompt /ks-close-session before goodbye in keystone domains

set -e

# Resolve project directory with fallbacks
project_dir=""
if [[ -n "${CLAUDE_PROJECT_DIR}" ]]; then
  project_dir="${CLAUDE_PROJECT_DIR}"
elif [[ ! -t 0 ]]; then
  stdin_data=$(cat || echo "")
  if [[ -n "$stdin_data" ]]; then
    cwd_from_stdin=$(echo "$stdin_data" | grep -o '"cwd"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"cwd"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')
    [[ -n "$cwd_from_stdin" ]] && project_dir="$cwd_from_stdin"
  fi
fi
[[ -z "$project_dir" ]] && [[ -n "$PWD" ]] && project_dir="$PWD"
[[ -z "$project_dir" ]] && exit 0

# Bail if not in a keystone domain
claude_md="$project_dir/CLAUDE.md"
[[ ! -f "$claude_md" ]] && exit 0

keystone_type=$(awk -F': ' '/^keystone_type:/ {gsub(/^[ \t]+|[ \t]+$/, "", $2); print $2; exit}' "$claude_md" 2>/dev/null)
[[ -z "$keystone_type" ]] && exit 0

# Only prompt in research / derived domains
case "$keystone_type" in
  research-domain|derived-domain) ;;
  *) exit 0 ;;
esac

# Skip if user already declined this session
session_id="${CLAUDE_SESSION_ID:-default}"
declined_marker="/tmp/keystone-close-declined-${session_id}"
[[ -f "$declined_marker" ]] && exit 0

# Emit close-session prompt
cat <<EOF
Before we wrap up: would you like me to run /ks-close-session?

This will:
- Review what changed this session
- Update domain files (THESIS, DECISIONS, OPEN-QUESTIONS, HISTORY) as needed
- Write the session note
- Prepare a commit (with your approval)

Reply yes to run it, or no to skip and end the session.
EOF
