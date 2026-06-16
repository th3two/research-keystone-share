# Mutation Rules: Thesis Points

Single source of truth for thesis point mutations. Loaded by `/ks-record-thesis`.

---

## Add

### ID Assignment

- Read the current `THESIS.md`
- Find max existing T-`<DOMAIN>`-N (including any in HISTORY.md to ensure no reuse)
- Assign next sequential N
- IDs are permanent and never reused

### Required Frontmatter (per-thesis)

```yaml
---
id: T-<DOMAIN>-<N>
status: active
category: <one of the registered categories>
created: YYYY-MM-DD
last_revised: YYYY-MM-DD
confidence: HIGH | MEDIUM | LOW
---
```

### Required Body Sections

```markdown
# T-<DOMAIN>-<N>: <one-line title>

## Claim

<the assertion — max 250 words, single point, direct/assertive language, no hedging>

## Evidence

- <bullet 1, linking to deep-dives/ if substantive>
- <bullet 2>
- ... (max 5 bullets)

## Dependencies

- <T-/D-/Q- IDs this builds on; one per line>

## Notes

<optional: context, caveats, what would change this>
```

### Writing Rules

- **One claim per point.** If it contains two independent assertions, split into two thesis points.
- **Direct, assertive language.** No hedging. If the claim can't be stated plainly, it's an open question, not a thesis point.
- **Narrative states the belief and its justification.** Research detail, exploratory reasoning, and extended evidence belong in a linked deep dive, not inline.
- **Evidence: max 5 key bullets.** Each linking to `deep-dives/` for depth. Adversarial workstream files are raw process artifacts — reference the deep dive that synthesized them, not raw agent outputs.
- **Voice rules apply.** 25-word sentence cap. No filler phrases. No meta-commentary. Paragraph cap: 4 sentences max.

### Category Validation

- Categories live in THESIS.md frontmatter registry (top of file)
- Each thesis must have exactly one `category:` from the registry
- Categories are lowercase, single-word or hyphenated
- Max 8 categories per domain
- If proposed category isn't registered:
  - Halt
  - Ask user to register it (add to frontmatter registry)
  - Then proceed

### Dependencies Update

For each ID in `Dependencies`:
- Verify it exists (T- in THESIS.md, D- in DECISIONS.md, Q- in OPEN-QUESTIONS.md)
- Halt if any are missing — ask user to fix

Note: this records what THIS thesis depends on. We do NOT update inverse fields on the dependency targets — Dependencies is one-directional.

### Confidence Field

- HIGH — extensive evidence, validated by multiple investigations
- MEDIUM — single solid investigation or strong analytical case
- LOW — initial belief, partial evidence, often used for fresh thesis points

---

## Revise

### When to Revise vs Supersede

- **Revise** — content changes but the thesis is still essentially the same belief
- **Supersede** — the belief itself has changed; the old version was wrong or replaced

If unsure, ask user.

### Revise Workflow

1. Read the existing T-`<DOMAIN>`-N
2. Apply the changes (claim, evidence, dependencies, category, confidence)
3. Update `last_revised` to today's date in frontmatter
4. Show diff to user before write
5. Write

### Re-Validation

After revision, re-run validation:
- Voice rules (250-word cap, etc.)
- Category exists in registry
- Dependencies still valid

### Cascade

- Items that listed this T-ID in their Dependencies should be flagged for re-evaluation
- Skill outputs the list for the calling workflow to handle (close-session, investigate, etc.)

---

## Supersede

### Workflow

1. Create the new thesis point (Add workflow with new ID)
2. In HISTORY.md, append an H- entry:
   ```yaml
   ---
   id: H-<DOMAIN>-<N>
   type: thesis-superseded
   superseded_id: T-<DOMAIN>-<old-N>
   replacement_id: T-<DOMAIN>-<new-N>
   superseded_on: YYYY-MM-DD
   reason: <one-line>
   ---
   
   # H-<DOMAIN>-<N>: Superseded T-<DOMAIN>-<old-N>
   
   **Original T-<DOMAIN>-<old-N>:**
   
   > <full content of the old thesis as blockquote>
   
   **Reason for supersede:** <why the old belief was wrong or superseded>
   
   **Replacement:** T-<DOMAIN>-<new-N>
   ```
3. Remove old T-`<DOMAIN>`-`<old-N>` from THESIS.md
4. Update all references to the old ID across THESIS, DECISIONS, OPEN-QUESTIONS, IMPLICATIONS, deep-dives if reasonable

### Reference Reconciliation

- Other items' Dependencies fields referencing the old ID: update to the new ID
- Cross-references in CROSS-REFERENCES.md: update
- Deep-dives that cite the old ID: optionally update (skill suggests, doesn't force)

### Cascade

- Derived domains that referenced the old T-ID need their COVERAGE.md updated
- Skill flags downstream derivations for the calling workflow to suggest `/ks-check-coverage`
