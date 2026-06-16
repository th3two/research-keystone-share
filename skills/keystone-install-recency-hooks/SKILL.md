---
name: ks-install-recency-hooks
description: Install idempotent git hooks (post-merge + post-commit) per domain repo to auto-refresh .keystone-recency.json.
category: setup
---

# Install Recency Hooks

Install `post-merge` and `post-commit` git hooks in each registered domain repo. After install, `.keystone-recency.json` rebuilds automatically every time the local HEAD moves — on `git pull`, on `git merge`, on `git commit`. No more manual `/ks-refresh-recency`.

One-time setup per machine. Re-running is safe (idempotent).

## Invocation

```
/ks-install-recency-hooks
```

Optional argument — a single domain name or path — installs into just that one repo.

## Workflow

### 1. Resolve domains

Same logic as `/ks-refresh-recency`:
- Walk up to find the keystone parent directory.
- Read DOMAIN-REGISTRY.md.
- For each registered domain, resolve `<parent>/<repo-name>`.

### 2. For each domain

- Confirm `.git/hooks/` exists. Skip non-git dirs with a one-line note.
- For each of the two hook names (`post-merge`, `post-commit`):
  - Build the hook body (see template below).
  - If `.git/hooks/<name>` does not exist → write it, `chmod +x`.
  - If it exists and contains the marker `# keystone-recency-hook` → already managed; skip with "already installed" note.
  - If it exists and does NOT contain the marker → an unmanaged hook is in the way. Do NOT overwrite. Print:
    > "newcore: post-commit hook exists and is not managed by keystone. Append the following lines manually:" then print the body.

### 3. Report

```
✓ newcore — post-merge installed, post-commit installed
✓ tokenized — post-merge already installed, post-commit installed
- trajectory — already fully installed
⚠ agentic-thinking — pre-existing post-commit hook detected; manual merge required
```

## Hook Template

Identical for both `post-merge` and `post-commit`:

```sh
#!/bin/sh
# keystone-recency-hook
# Auto-regenerates .keystone-recency.json after HEAD changes.
# Managed by /ks-install-recency-hooks — safe to delete if you don't want it.
REPO="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
PARENT="$(dirname "$REPO")"
SCRIPT="$PARENT/research-keystone/scripts/keystone-build-recency.py"
if [ -x "$SCRIPT" ]; then
  python3 "$SCRIPT" "$REPO" >/dev/null 2>&1 || true
fi
exit 0
```

The hook walks up to find the sibling `research-keystone/` so it works regardless of where the user cloned things. The `|| true` and trailing `exit 0` guarantee the hook never blocks a git operation if the script fails.

## Inputs / Preconditions

- DOMAIN-REGISTRY.md exists.
- Sibling layout: `<parent>/research-keystone/` and `<parent>/research-domain-*/` (or derived dirs) — same layout `/ks-refresh-recency` assumes.
- `scripts/keystone-build-recency.py` is executable.
- Each domain's `.gitignore` includes `.keystone-recency.json` (flag if missing).

## Outputs

- `<domain>/.git/hooks/post-merge` — created if absent
- `<domain>/.git/hooks/post-commit` — created if absent

Both `chmod +x`. Both contain the `# keystone-recency-hook` marker so future runs can detect them.

## Uninstall

Manual: delete the hook files in `<domain>/.git/hooks/`. They are not tracked in git.

## What This Skill Does NOT Do

- Overwrite unmanaged hooks (refuses; prints manual-merge instructions).
- Install client-side hooks for committee-managed repos.
- Cover `git rebase` or `git checkout` events — only `post-merge` (covers pull/merge) and `post-commit`. Rebase silently won't refresh; user runs `/ks-refresh-recency` after.
- Install hooks anywhere outside the registered domain list.
