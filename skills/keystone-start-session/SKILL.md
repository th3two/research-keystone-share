---
name: ks-start-session
description: Show the session dashboard at the start of a research session.
category: session
---

# Session Start

Present the Session Dashboard. Auto-invoked at session open by the SessionStart hook in keystone domains; can also be invoked manually mid-session.

## Precondition

Pwd is a keystone domain — confirm via `keystone_type:` field in CLAUDE.md frontmatter:
- `research-domain` → research-domain dashboard
- `derived-domain` → derived-domain dashboard (defers to derived CLAUDE.md's file-reading list)
- `keystone` → keystone repo dashboard (registry stats)

If `keystone_type:` is absent, halt with: "Not a keystone domain. Run `/ks-migrate-domain` to migrate, or `/ks-new-domain` to create one."

## Inputs to Read

**Research domain (read in this order, no others):**
1. CLAUDE.md
2. THESIS.md (active points only)
3. OPEN-QUESTIONS.md
4. DECISIONS.md
5. Single most recent `session-notes/YYYY-MM-DD-summary.md` (by date in filename)

**Derived domain:** follow the file-reading list defined in derived CLAUDE.md.

**Keystone repo:** DOMAIN-REGISTRY.md, count of registered domains and derivations.

## Context Budget

- Do NOT read `deep-dives/`
- Do NOT read older session notes — only the most recent one
- Cross-domain reads (other THESIS.md, CROSS-REFERENCES.md) only on explicit user signal

## Output Format

Conversational, no files written. Structure:

### Header
`## <domain-name> Session Dashboard`

### Carry Forward (omit if first session)
From last session note's `## Unresolved / Carry Forward` and `## Next Session Recommendation` sections. One-line summary per item.

### Open Questions
Table grouped by priority. Format exactly:

**Critical**

| ID | Title | Description |
|----|-------|-------------|
| Q-XXX-N | Title | One-line summary |

**High**, **Medium**, **Low** sections only if they have items. Skip empty priorities.

Do NOT use bullet lists for open questions.

### Sysdesign-specific extras (when in derived domain of type system-design)
- Open BC count
- Coverage staleness flag (compare COVERAGE.md `last_parent_change:` to `last_analysis:`)

### Footer
- Suggest `/compact` to reduce context before starting work
- Wait for user to choose focus — do NOT auto-pick

## What This Skill Does NOT Do

- Auto-pick a focus (user chooses)
- Run coverage analysis (that's `/ks-check-coverage`)
- Trigger close process (that's the H4 Stop hook → `/ks-close-session`)
- Read deep-dives or older session notes
