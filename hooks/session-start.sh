#!/bin/bash
# H1: SessionStart hook — surface a brief keystone-context reminder.
#
# In a research-domain or derived-domain, emits an additionalContext line so
# Claude knows the user is in a keystone domain and the dashboard is one
# slash command away. SessionStart hooks cannot directly invoke skills (per
# Claude Code design) — additionalContext is passive context only — so this
# is a hint, not auto-execution.
#
# Configuration:
#   KEYSTONE_DASHBOARD=0  → disables the hint entirely

set -e

# Bail if user has disabled
[[ "${KEYSTONE_DASHBOARD}" == "0" ]] && exit 0

# Capture stdin once
STDIN_CACHE=""
if [[ ! -t 0 ]]; then
  STDIN_CACHE=$(cat || echo "")
fi

# Resolve project directory: env var → STDIN cwd → PWD
project_dir="${CLAUDE_PROJECT_DIR:-}"
if [[ -z "$project_dir" ]] && [[ -n "$STDIN_CACHE" ]]; then
  project_dir=$(echo "$STDIN_CACHE" | grep -o '"cwd"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"cwd"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')
fi
[[ -z "$project_dir" ]] && project_dir="$PWD"
[[ -z "$project_dir" ]] && exit 0

# Bail if not in a keystone domain
claude_md="$project_dir/CLAUDE.md"
[[ ! -f "$claude_md" ]] && exit 0

keystone_type=$(awk -F': ' '/^keystone_type:/ {gsub(/^[ \t]+|[ \t]+$/, "", $2); print $2; exit}' "$claude_md" 2>/dev/null)
[[ -z "$keystone_type" ]] && exit 0

# Only show hint for actual research / derived domains
case "$keystone_type" in
  research-domain|derived-domain) ;;
  *) exit 0 ;;
esac

# Domain name from path (last segment)
domain_name=$(basename "$project_dir")

# Resolve plugin root from this script's own location so the path is
# stable regardless of where the plugin is installed.
script_path=$(cd "$(dirname "$0")" && pwd)
plugin_root=$(cd "$script_path/.." && pwd)
voice_path="${plugin_root}/VOICE.md"

# Emit brief reminder as JSON additionalContext
cat <<JSON
{
  "hookSpecificOutput": {
    "hookEventName": "SessionStart",
    "additionalContext": "You are in keystone domain ${domain_name} (${keystone_type}). All user-facing prose (chat replies, synthesizer outputs, deep dives) follows the voice rules at ${voice_path} — read that file before writing such prose. Run /ks-start-session to load the session dashboard. Run /ks-help to see all keystone commands."
  }
}
JSON
