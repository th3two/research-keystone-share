---
name: ks-record-decision
description: Add, revise, override, or retire a decision in DECISIONS.md.
category: mutation
---

# Record Decision

Atomic mutation skill for decisions. Branches on intent (add / revise / override / retire). Apply rules from `docs/mutations/decision.md`.

## Detect Intent

From user's message:
- "add a decision" / "we decided to X" / "the choice is X" → **Add**
- "revise D-NC-3" / "update D-NC-3" → **Revise**
- "override D-NC-3" / "D-NC-3 is wrong, replace with…" → **Override**
- "retire D-NC-3" / "D-NC-3 no longer applies" → **Retire** (no replacement)

If ambiguous, ask.

## Inputs (gather conversationally if missing)

### For Add
- statement — the choice being made (1-2 sentences; eliminates options; testable)
- alternatives considered — what else was considered (proves it was a choice)
- rationale — why this option was picked
- dependencies — list of T-/D- IDs this depends on
- Verify against the three quality tests in CLAUDE.md:
  1. **Eliminates options** — a builder reads it and knows what NOT to build
  2. **Was a choice** — other reasonable options existed
  3. **Testable against a design** — you can look at a system spec and say it complies or violates

### For Revise
- target ID
- changed fields
- reason for revision

### For Override
- target ID
- replacement decision (same fields as Add)
- reason for override

### For Retire
- target ID
- reason for retirement (no replacement; the rule no longer applies)

## Apply

Follow `docs/mutations/decision.md § <Add | Revise | Override | Retire>`. Rule file specifies:
- ID assignment
- Quality test validation (the three tests)
- Frontmatter format
- Dependencies update on referenced items
- For Override/Retire: HISTORY.md entry with H- ID and `decision-overridden` or `decision-retired` type

## Validation

- Halt with explanation if quality tests fail (e.g., "this looks like a principle, not a decision — try `/ks-record-thesis` if it's a belief")
- Show draft before write

## What This Skill Does NOT Do

- Override decisions silently (always logs to HISTORY.md)
- Auto-detect when a decision should be a thesis or principle (asks user)
- Modify CROSS-REFERENCES.md
