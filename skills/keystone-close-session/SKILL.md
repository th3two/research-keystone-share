---
name: ks-close-session
description: Close out a research session — review changes, update domain files, write the session note, prep the commit.
category: session
---

# Close Session

Symmetric counterpart to `/ks-start-session`. Walks the user through wrap-up: review changes, propose updates, apply via mutation skills, write session note, prepare commit.

## Trigger

The Stop hook (H4) prompts this skill when the user signals end-of-session. Can also be invoked manually with `/ks-close-session`.

## Workflow

### 1. Survey the session

Run in parallel:
- `git status` — what files changed
- `git diff` — what changed in each
- Combine with conversation context — what was discussed but not yet captured

### 2. Propose domain-file updates

Walk the user through each candidate update conversationally. Do NOT batch — ask per-item.

For each:
- Show the proposed change
- Confirm with user
- Invoke the matching mutation skill

Mutation routing:
- New thesis points / revisions / supersede → `/ks-record-thesis`
- New decisions / overrides / retires → `/ks-record-decision`
- New questions / revisions / resolutions → `/ks-record-question`
- New cross-domain dependency → `/ks-record-cross-reference`
- New implications (rare during close — usually from `/ks-synthesize`) → `/ks-record-implication`

### 3. Cascade checks (automatic)

After thesis or decision changes:
- For parent domains: identify which T-IDs were revised and flag downstream derived domains in CROSS-REFERENCES.md
- For derived domains: check whether parent thesis was revised since `last_analysis` in COVERAGE.md; suggest `/ks-check-coverage` (don't run it)

### 4. Write the session note

Path: `session-notes/YYYY-MM-DD-summary.md`. If a same-day file exists, append `-2`, `-3`, etc.

Use `session-note.template.md` for the skeleton. Required sections:
- **What was done** — high-level summary of the work
- **Decisions / findings** — concrete outputs (T-IDs added, Q- resolved, etc.)
- **Unresolved / Carry forward** — pickup points for the next session
- **Next session recommendation** — specific enough to orient the next session

Word budget: 300 words max. Warn if exceeded; user decides whether to truncate.

### 5. Prepare the commit

Draft commit message using `commit-message.template.md`:

```
[research-domain-<name>] <one-line summary>

Changes:
- Added: <new IDs>
- Revised: <changed IDs>
- Superseded: <IDs moved to history>
- Resolved: <question IDs closed>

Session note: session-notes/YYYY-MM-DD-summary.md
```

### 6. Confirm and commit

- Show the staged diff and the drafted message
- Ask explicitly: "Commit this?"
- Only run `git commit` after explicit yes (memory: `feedback_git_approval`)
- The H3 PreToolUse hook is the harness-level safety net for the same gate
- If user declines commit: skill writes everything else and stops; user can `git commit` manually

## Cascading Effects (per primary action)

| After... | Cascade |
|---|---|
| `/ks-record-thesis` (add) | Check cross-domain deps; flag staleness for derived domains |
| `/ks-record-thesis` (supersede) | Flag downstream derived domains for `/ks-check-coverage` |
| `/ks-record-question` (resolve) | Check whether a thesis or decision should be created from the resolution |
| `/ks-record-decision` | Check whether it constrains existing thesis points or surfaces new implications worth synthesizing |
| Cross-domain T-revision | Auto-prompt `/ks-record-cross-reference` |

## What This Skill Does NOT Do

- Auto-commit without explicit user yes (memory rule enforced)
- Run coverage analysis (cascades suggest `/ks-check-coverage`, doesn't run it)
- Auto-truncate session notes that exceed 300 words (warn only)
- Write thesis points / decisions / questions directly — always delegates to mutation skills
