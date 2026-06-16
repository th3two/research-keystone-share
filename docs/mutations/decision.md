# Mutation Rules: Decisions

Single source of truth for decision mutations. Loaded by `/ks-record-decision`.

---

## Quality Tests (mandatory before Add)

A decision must pass all three:

1. **Eliminates options** — a builder reads it and knows what NOT to build. If it doesn't rule anything out, it's a principle, not a decision.
2. **Was a choice** — other reasonable options existed. If anyone competent would make the same call, it's obvious, not a decision.
3. **Testable against a design** — you can look at a system spec and say "this complies with D-X" or "this violates D-X."

If a candidate fails any test:
- "Eliminates options" fail → likely a thesis point or principle; suggest `/ks-record-thesis`
- "Was a choice" fail → likely obvious; not worth recording
- "Testable" fail → likely too vague; ask user to sharpen the statement

What does NOT belong in decisions:
- Empirical claims → `/ks-record-thesis`
- Consequences derivable from thesis → `/ks-record-implication`
- Design principles or philosophies (too vague to test against) → thesis narrative or deep dive
- Scope boundaries → domain CLAUDE.md

---

## Add

### ID Assignment

- Read DECISIONS.md, find max existing D-`<DOMAIN>`-N (including HISTORY.md)
- Assign next sequential N
- IDs are permanent and never reused

### Required Frontmatter

```yaml
---
id: D-<DOMAIN>-<N>
status: active
created: YYYY-MM-DD
last_revised: YYYY-MM-DD
---
```

### Required Body

```markdown
# D-<DOMAIN>-<N>: <one-line title>

## Statement

<the choice being made — 1-2 sentences; eliminates options; testable against design>

## Alternatives Considered

- <option A — why not picked>
- <option B — why not picked>
- ...

## Rationale

<why this option was picked over alternatives — 1-2 paragraphs>

## Dependencies

- <T-/D- IDs this depends on>

## Notes

<optional: context, scope, caveats>
```

### Validation Before Write

- Run quality tests; halt with explanation if any fail
- Check Dependencies exist
- Show draft

### Cascade

- Same as thesis: items with this D-ID in Dependencies flagged for re-eval

---

## Revise

Same shape as thesis revise: change content, update `last_revised`, show diff, write. Re-run quality tests.

---

## Override

Same as supersede for thesis, but:

- HISTORY.md entry has `type: decision-overridden`
- Includes `overridden_by: D-<DOMAIN>-<new-N>`
- Old decision is removed from DECISIONS.md
- New decision created via Add workflow

---

## Retire

Same as override but:

- `type: decision-retired`
- `replacement_id: none`
- The rule simply no longer applies

This is for decisions that become irrelevant (the constraint they addressed disappeared, the system they constrained was sunset, etc.).

---

## DESIGN-DECISIONS.md (separate file, optional)

Some derived domains have a `DESIGN-DECISIONS.md` file separate from `DECISIONS.md`. Same shape, same rules, but for the derived artifact's own design choices (separate from research-layer decisions).

`/ks-record-decision` writes to whichever file exists in the current domain:
- Research domains: `DECISIONS.md`
- Derived domains: `DESIGN-DECISIONS.md` if present, else `DECISIONS.md`

If both exist, ask user which one is the right target.
