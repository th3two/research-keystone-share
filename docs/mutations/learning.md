# Mutation Rules: Design Learnings

Single source of truth for design learning mutations. Loaded by `/ks-record-learning`.

---

## Where Learnings Live

`templates/artifact-types/<type>/learnings.md` inside the keystone repo. One file per artifact type.

Each learning is a reusable rule that future `/ks-review-design` runs apply when reviewing artifacts of this type.

---

## learnings.md Structure

```markdown
---
last_updated: YYYY-MM-DD
artifact_type: <system-design | runbook | ...>
---

# Design Learnings — <Artifact Type>

## General

(learnings that apply across sections)

## <Section Name>

(learnings specific to a section, e.g., ARCHITECTURE)

## <Section Name>

(another section)
```

Sections match the artifact type's section structure. "General" section for cross-section learnings.

---

## Add

### Inputs

- section — where the learning applies (section name from the artifact's section structure, or "General")
- rule — the bar that should be checked (1 sentence, imperative form)
- why — short rationale (1-2 sentences)
- anti-pattern — a representative case from past reviews showing what triggers the rule
- source — review NNN where this was first surfaced, or "user-driven"

### Required Body Per Learning

```markdown
### <Rule title>

**Rule:** <imperative statement of the bar to check>
**Why:** <1-2 sentence rationale>
**Anti-pattern:** <representative case showing what triggers this rule>
**Source:** <review NNN | user-driven>
**Recorded:** YYYY-MM-DD
```

### Workflow

1. Read existing `templates/artifact-types/<type>/learnings.md`
2. Find the matching section (or General if cross-section)
3. Append the new learning under the section header
4. Update `last_updated`
5. Show user where it landed; offer to revise

### No ID

Learnings don't have a sequential ID like T-/D-/Q-/I-. They're indexed by section + rule title. This is intentional — learnings are reference material for review agents, not entities tracked through their own lifecycle.

If a learning needs to be retired or revised, edit it in place. Use `last_updated` for tracking.

---

## Revise

Edit in place. Update `last_updated`. Show diff. Done.

---

## Source Linking

If `source` is a review NNN:
- Cross-link from the learning back to the review file: `Source: review-005 (adversarial/reviews/005/audit.md)`
- This isn't enforced; just a convention for traceability

If user-driven (no source review):
- `Source: user-driven` is sufficient

---

## How Learnings Are Used by Review Agents

`/ks-review-design` agents read `templates/artifact-types/<type>/learnings.md` and:

- Section discovery agents: read the matching section's learnings + General; apply each as a quality check during review
- Cross-section discovery agent: read General learnings + relevant sections' learnings
- Holistic agents: read General learnings only

Learnings get applied as additional quality criteria on top of `quality.md`. They reflect accumulated wisdom from past reviews.
