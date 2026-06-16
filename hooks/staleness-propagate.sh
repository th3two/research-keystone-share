#!/bin/bash
# H2: PostToolUse hook on Edit/Write of THESIS.md or DECISIONS.md

set -e

# $TOOL_USE_PATH is the file just edited (passed by hook framework)
edited_path="${TOOL_USE_PATH:-}"
[[ -z "$edited_path" ]] && exit 0

# Bail if not THESIS.md or DECISIONS.md
edited_file=$(basename "$edited_path")
case "$edited_file" in
  THESIS.md|DECISIONS.md|DESIGN-DECISIONS.md) ;;
  *) exit 0 ;;
esac

# Need plugin root for DOMAIN-REGISTRY.md
[[ -z "${CLAUDE_PLUGIN_ROOT}" ]] && exit 0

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

claude_md="$project_dir/CLAUDE.md"
[[ ! -f "$claude_md" ]] && exit 0

domain_prefix=$(awk -F': ' '/^prefix:/ {gsub(/^[ \t]+|[ \t]+$/, "", $2); print $2; exit}' "$claude_md" 2>/dev/null)
[[ -z "$domain_prefix" ]] && exit 0

keystone_type=$(awk -F': ' '/^keystone_type:/ {gsub(/^[ \t]+|[ \t]+$/, "", $2); print $2; exit}' "$claude_md" 2>/dev/null)
# Skip propagation if this is a derived domain (their THESIS edits don't propagate further)
[[ "$keystone_type" == "derived-domain" ]] && exit 0

# DOMAIN-REGISTRY.md lives in the plugin root
registry="${CLAUDE_PLUGIN_ROOT}/DOMAIN-REGISTRY.md"
[[ ! -f "$registry" ]] && exit 0

# Parse registry: find rows where Parent column references this domain
parent_marker="research-domain-$domain_prefix"
derivations=$(awk -F'|' -v parent="$parent_marker" '
  $5 ~ parent {
    gsub(/^[ \t]+|[ \t]+$/, "", $3)
    print $3
  }
' "$registry" 2>/dev/null)
[[ -z "$derivations" ]] && exit 0

# Derivations sit alongside research domains
project_parent=$(dirname "$project_dir")

# Update each derivation's COVERAGE.md last_parent_change field
ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
flagged_count=0
flagged_list=""

for derivation_name in $derivations; do
  cov_path="${project_parent}/${derivation_name}/COVERAGE.md"
  [[ ! -f "$cov_path" ]] && continue

  if grep -q "^last_parent_change:" "$cov_path"; then
    sed -i.bak "s/^last_parent_change:.*/last_parent_change: $ts/" "$cov_path" && rm "$cov_path.bak"
  else
    awk -v ts="$ts" '
      /^---$/ && !inserted { print; print "last_parent_change: " ts; inserted=1; next }
      { print }
    ' "$cov_path" > "$cov_path.tmp" && mv "$cov_path.tmp" "$cov_path"
  fi

  flagged_count=$((flagged_count + 1))
  flagged_list+=" $derivation_name"
done

if [[ $flagged_count -gt 0 ]]; then
  echo "Parent thesis/decisions edited in $domain_prefix. Flagged $flagged_count derivation(s) with last_parent_change=$ts:${flagged_list}"
  echo "Run /ks-check-coverage in each derivation when ready to re-analyze."
fi
