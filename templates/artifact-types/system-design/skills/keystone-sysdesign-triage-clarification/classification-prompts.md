# Classification Prompts

Reasoning prompts used by the auto-classification first-pass. Read by the skill, not directly by the user.

---

## Classification Heuristics

### Design Gap signals

- The BC asks about behavior in a scenario that the relevant section file does NOT specify
- The relevant section file has acceptance criteria or constraints that omit the dimension being asked about
- Multiple build agents have asked similar questions about the same section
- The answer would be a NEW claim or constraint that should be in the section spec

**Action:** Edit the section file to specify the missing behavior.

### Implementation Detail signals

- The relevant section file does specify the behavior, but at a higher level than the build agent needs
- The design explicitly left the choice to implementation (e.g., "any consistent hash function" without specifying which)
- The clarification doesn't change the design intent — just resolves an ambiguity at the impl level
- Multiple equally-valid implementations would all satisfy the design

**Action:** Annotate the section with a clarification note (preserves design intent visibility).

### Research Question signals

- The answer requires data, evidence, or analysis beyond what's been investigated in the parent research domain
- The BC reveals an assumption in the design that hasn't been validated
- The build agent is asking for a value, threshold, or constraint that was deferred to "research will tell us"
- The parent THESIS.md doesn't have a thesis point that grounds the answer

**Action:** File as Q- in the parent research domain via `/ks-record-question`.

---

## Confidence Calibration

- **High confidence** — All signals align with one classification; rationale is unambiguous
- **Medium confidence** — Most signals align but one or two could go either way; ask user to confirm with caveat
- **Low confidence** — Mixed signals; surface the ambiguity to user and let them decide

---

## When To Override

The auto-classification is a hint. Always defer to the user's judgment when they override. Common override scenarios:

- Auto says "implementation detail" but user knows the answer SHOULD be in the spec → override to "design gap"
- Auto says "design gap" but user knows the team has discussed this and intentionally left it open → override to "implementation detail"
- Auto says "research question" but user knows there's an existing thesis point that grounds the answer → override to "design gap"; cite the existing T-

Record the override and rationale in BC-N's "Triage Decision" section.
