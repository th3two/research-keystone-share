---
name: ks-refresh-recency
description: Rebuild .keystone-recency.json for every registered domain so the browser shows accurate "who changed what" data.
category: output
---

# Refresh Recency

Regenerate the per-domain git-derived recency manifest used by the keystone browser's Recently Updated card. Each manifest sits at `<domain-root>/.keystone-recency.json`, is gitignored, and tells the browser which files were last touched by whom, when, and in which commit.

Run this after a `git pull` (in any domain) or whenever the browser's "Recently Updated" feels stale. Automated alternative: install git hooks via `/ks-install-recency-hooks`.

## Invocation

```
/ks-refresh-recency
```

Optional argument — a single domain name or path — limits the refresh to one domain. No arg = refresh every registered domain.

## Workflow

### 1. Locate the keystone parent directory

The keystone parent dir is the directory that contains `research-keystone/` plus the `research-domain-*` repos. Resolve it from `DOMAIN-REGISTRY.md`:

- If pwd is inside the keystone repo: parent dir is `..` of the repo root.
- Otherwise: walk up from pwd until a sibling `research-keystone/` is found.

### 2. Read DOMAIN-REGISTRY.md

Source of truth for which directories are domains. Each row's "Repository" column gives a directory name relative to the keystone parent dir.

### 3. For each registered domain (or the single one provided)

- Resolve absolute path: `<parent-dir>/<repo-name>`.
- Confirm it's a git repo (has `.git/`). Skip with a one-line note if not.
- Invoke `<keystone>/scripts/keystone-build-recency.py <abs-path>`.
- Capture stdout (the script reports file count) and any stderr.

### 4. Report

Conversational summary. One line per domain:

```
✓ newcore (250 files)
✓ tokenized (180 files)
✓ trajectory (95 files)
- agentic-thinking — not a git repo, skipped
✗ tokenized — error: <stderr>
```

End with a one-line hint: "Refresh again after your next `git pull`, or run `/ks-install-recency-hooks` to automate."

## Inputs / Preconditions

- DOMAIN-REGISTRY.md exists in `<keystone>/DOMAIN-REGISTRY.md`.
- Each registered domain repo accessible at `<parent>/<repo-name>`.
- `scripts/keystone-build-recency.py` is executable.
- Each domain repo's `.gitignore` includes `.keystone-recency.json` (otherwise the manifest will show up as untracked — flag it, don't fail).

## Outputs

- `<domain-root>/.keystone-recency.json` per refreshed domain (overwritten).

## What This Skill Does NOT Do

- Install git hooks (that's `/ks-install-recency-hooks`).
- Modify gitignore files (only flags missing entries).
- Read commit content beyond what `git log` exposes.
- Run for non-git directories (skips them).
