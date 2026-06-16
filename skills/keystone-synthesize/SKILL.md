---
name: ks-synthesize
description: Extract cross-cutting implications from a mature thesis (≥3 active thesis points).
category: research
---

# Synthesize Implications

One-directional transformation: descriptive thesis ("what is true") → prescriptive implications ("what to do about it"). Single-domain; cross-domain synthesis is out of scope.

## Invocation

```
/ks-synthesize [--lens <builder | investor | career | general | custom>]
```

## Workflow

### 1. Precondition check

Read THESIS.md frontmatter and count active thesis points. Halt with "Need at least 3 active thesis points before synthesizing — currently <N>. Investigate more first." if <3.

### 2. Lens selection

If `--lens` provided, use it. Otherwise present the menu:

- **Builder** — what to build, how to build it, what to avoid building
- **Investor** — where capital flows, what changes pricing, what creates moats
- **Career** — what skills compound, where leverage exists, what to optimize for
- **General** — domain-agnostic implications
- **Custom** — user types their own lens framing (a question or stance)

Lens templates live in `lens-templates/`.

### 3. Load context

- THESIS.md (active points only — skip History)
- DESIGN-DECISIONS.md if present (treated as fixed constraints during synthesis)

### 4. Generate implications

Apply the lens. Produce a draft list of implications, each with:
- The implication statement (what to do / what changes / what to optimize for)
- Source thesis point IDs (which T-IDs / D-IDs ground this implication)
- Confidence
- Lens tag

### 5. Present draft inline

Show the implications. User refines or accepts.

### 6. Write each via mutation skill

For each accepted implication, invoke `/ks-record-implication` with the draft. The mutation skill assigns the I- ID, validates, and writes to IMPLICATIONS.md per `docs/mutations/implication.md` rules.

### 7. Cascading effects

- Each implication → `/ks-record-implication` (handled in step 6)
- Implications surface gaps in thesis ("this implies a question we haven't explored") → propose `/ks-record-question` per gap
- Implications heavy enough to warrant a derived artifact ("build this system") → suggest `/ks-new-derivation`
- Implications affect existing derived domains → flag staleness, suggest `/ks-check-coverage`

## Lens Templates

See `lens-templates/`:
- `builder.md`
- `investor.md`
- `career.md`
- `general.md`

Each template provides a framing prompt and example implication shapes for that lens.

## Inputs / Preconditions

- THESIS.md with ≥3 active points
- DESIGN-DECISIONS.md (optional, fixed constraint if present)
- Chosen lens

## Outputs

- IMPLICATIONS.md (created on first synthesis; appended on subsequent runs — each lens run adds a new section)
- IDs continue sequentially across lens runs
- Cascaded mutations: I-, possibly Q-, possibly new derivation suggestion, possibly COVERAGE flags

## Foreground Only

No background mode — synthesis is single-context, usually <5 min.

## What This Skill Does NOT Do

- Cross-domain synthesis (out of scope)
- Auto-create a derivation (proposes, doesn't run)
- Coverage analysis (proposes via cascade)
