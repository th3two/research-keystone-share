# Research Brief Handling

Triggered by "handle research brief", "triage research brief", "new research brief", or similar. Processes structured design questions from implementation agents back into the sysdesign domain.

Must be run from within a sysdesign derived domain.

---

## Overview

When implementation agents build from design sections, they encounter questions the design doesn't answer with enough detail. Rather than guessing, they file a **research brief** — a structured markdown document with specific sub-questions, context, and constraints.

Research briefs are the pull-based feedback mechanism from build to sysdesign. They complement gap backpressure (Q- items filed directly in OPEN-QUESTIONS.md) with a structured triage process that distinguishes "design hasn't answered this" from "design answered this but the work item needs more implementation-ready detail."

The deliverable back to the implementation agent is updated design sections, which propagate via impact sweeps to affected work items. Research briefs are never the deliverable themselves.

---

## Research Brief File Format

Store briefs in `research-briefs/RB-{N}-{slug}.md` with sequential numbering.

```markdown
---
id: RB-N
title: {topic}
date: YYYY-MM-DD
from: {implementation agent name}
status: filed | triaged | in-progress | complete
---

# Research Brief: {Title}

{Original brief content, verbatim — do not edit the implementation agent's text}

---

## Triage

| # | Sub-question | Status | Reference | Design Expansion Needed? |
|---|---|---|---|---|
| 1 | ... | covered | DD-6, CAP-10 | Yes — needs field-level detail |
| 2 | ... | gap → Q-XX-N | source: [implementation, RB-N] | Pending resolution |

---

## Notes

{Working notes, mock data corrections, analysis — context for design section expansion}
```

---

## Protocol

### Step 1: File the brief

Store the implementation agent's research brief verbatim in `research-briefs/RB-{N}-{slug}.md`. Add frontmatter with `status: filed`. Do not edit the original content — it's a primary source document.

### Step 2: Triage each sub-question

For each specific question in the brief, check whether the existing design answers it. Read the relevant section files (BRIEF.md through SPEC.md), DECISIONS.md, and resolved Q- items in OPEN-QUESTIONS.md.

Append a `## Triage` section to the brief file with a table. Each row has:

- **Status: covered** — The design answers the question. Cite the specific artifact (DD-6, CAP-10, D-ATSD-1, etc.). Then assess: does the design section present this with adequate implementation-ready detail, or does it need expansion?
- **Status: gap → Q-XX-N** — The design does not answer the question. Create a Q- in OPEN-QUESTIONS.md with `source: [implementation, RB-N]` and work it through normal research or investigation.

The **Design Expansion Needed?** column is the key output. It tells the design section author exactly where to add detail:
- "Yes — needs PostgreSQL field definitions" (expand)
- "Minimal — already clear in design section" (no action)
- "Pending resolution" (blocked on Q-)

### Step 3: Resolve gaps

Any new Q- items go through the standard process — investigation, adversarial engine, or lightweight exploration as appropriate. When resolved:

1. Update the triage table row from "gap → Q-XX-N" to "resolved → Q-XX-N"
2. Update any affected design sections (ARCHITECTURE.md, SPEC.md, etc.)

### Step 4: Mark triaged

Update brief frontmatter to `status: triaged` when all sub-questions are either "covered" or "resolved." If gaps remain open, set `status: in-progress`.

Add a `## Notes` section with working analysis, mock data corrections, and context that will help design section expansion target the right areas. This is working material, not the deliverable.

---

## Build Pipeline Integration

Research briefs feed into the build pipeline through design section updates:

- When a brief identifies a gap: Q- item created, design section updated when resolved, impact sweep propagates changes to work items.
- When a brief identifies insufficient detail: design section expanded, impact sweep updates affected work items with richer content.

When an impact sweep is triggered after design section updates, the coordinator reads all briefs with status `triaged` or `complete`, checks the "Design Expansion Needed?" column, and ensures affected work items reflect the expanded detail. The brief's status moves to `complete` when the resulting work item updates address all its sub-questions.

---

## Traceability

```
Implementation Agent
  └─ Files research brief (RB-N) in research-briefs/
       └─ Triage maps each sub-question to:
            ├─ "covered" → existing design artifact (DD-X, CAP-X, D-XX-X)
            │    └─ design expansion directive (if detail is insufficient)
            └─ "gap" → Q-XX-N in OPEN-QUESTIONS.md
                   │    source: [implementation, RB-N]
                   └─ Resolution → design section updates
                          └─ impact sweep → work item updates → implementation agent
```

The Q- `source` field provides the reverse lookup: from any Q- you can trace back to which research brief triggered it. Impact sweeps reference RB-IDs when propagating design changes to work items, closing the loop.

---

## Status Lifecycle

| Status | Meaning |
|--------|---------|
| filed | Brief stored, not yet triaged |
| triaged | All sub-questions classified (covered or gap), expansion directives set |
| in-progress | Some gaps still open as Q- items |
| complete | Design section updates and impact sweep addressed all sub-questions |
