---
name: ks-record-thesis
description: Add, revise, or supersede a thesis point in THESIS.md.
category: mutation
---

# Record Thesis

Atomic mutation skill for thesis points. Branches on intent (add / revise / supersede). Apply rules from `docs/mutations/thesis.md`.

## Detect Intent

From user's message:
- "add a thesis point" / "I think X is true" / "record this as a thesis" → **Add**
- "revise T-WM-3" / "update T-WM-3" / "T-WM-3 should say…" → **Revise**
- "supersede T-WM-3" / "T-WM-3 is wrong, replace with…" → **Supersede**

If ambiguous, ask user to confirm.

## Inputs (gather conversationally if missing)

### For Add
- claim — the assertion (max 250 words, single point, direct language; no hedging)
- category — must exist in THESIS.md frontmatter; if not, propose adding it (confirm with user before registering)
- evidence — up to 5 bullets, each linking to `deep-dives/` if substantive
- dependencies — list of T-/D-/Q- IDs this builds on (validate each exists)

### For Revise
- target ID
- changed fields (which: claim, evidence, dependencies, category)
- new content
- reason for revision (logged in `Last Revised` field)

### For Supersede
- target ID being superseded
- replacement claim (and same fields as Add)
- reason for supersede (logged in HISTORY.md entry)

## Apply

Follow `docs/mutations/thesis.md § <Add | Revise | Supersede>`. The rule file specifies:
- ID assignment logic
- Frontmatter format and category validation
- Dependencies update on referenced items
- For Supersede: HISTORY.md entry format with H- ID
- Voice rules from CLAUDE.md (sentence cap, no hedge statuses, etc.)

## Validation Before Write

- Validate inputs against rule file's checks
- If validation fails: surface the issue, ask user to fix
- Show draft before writing (new items) or diff (revisions)

## After Write

- Return new ID (and H- ID if supersede)
- Confirm Dependencies updates on referenced items
- Confirm cascade hand-off if invoked from a workflow skill (close-session, investigate, etc.)

## What This Skill Does NOT Do

- Auto-create dependencies that don't exist (halts and asks)
- Modify HISTORY.md beyond the supersede case
- Update CROSS-REFERENCES.md (separate mutation: `/ks-record-cross-reference`)
