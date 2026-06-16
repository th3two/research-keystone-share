#!/bin/bash
# H3: PreToolUse hook on Bash with command pattern `git commit*`
#
# Refuses the commit unless an approval token is present (env var
# KEYSTONE_COMMIT_OK=1 set in the same session). Skills that explicitly
# receive user yes for commit (close-session, new-domain, new-derivation,
# migrate-domain) set the env var before running git commit.
#
# Enforces the user's "commits require explicit approval" rule at the
# harness level.

set -e

# $TOOL_USE_COMMAND is the command being run (passed by hook framework)
cmd="${TOOL_USE_COMMAND:-}"

# Only gate `git commit` (not status, log, diff, add)
if ! echo "$cmd" | grep -qE '^[[:space:]]*git[[:space:]]+commit'; then
  exit 0
fi

# Allow if approval token is set
if [[ "${KEYSTONE_COMMIT_OK}" == "1" ]]; then
  exit 0
fi

# Block the commit
cat <<EOF >&2
Git commit blocked by keystone commit-gate hook.

Per the keystone "explicit user approval" rule, commits should be triggered
by a skill that has confirmed with the user (e.g., /ks-close-session,
/ks-new-domain, /ks-new-derivation, /ks-migrate-domain).

If you're committing manually after explicit user approval, set
KEYSTONE_COMMIT_OK=1 in the same shell:

  KEYSTONE_COMMIT_OK=1 git commit -m "..."

Or invoke the right skill that handles commits with built-in approval.
EOF

exit 1
