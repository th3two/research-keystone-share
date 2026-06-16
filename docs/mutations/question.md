# Mutation Rules: Open Questions

Single source of truth for question mutations. Loaded by `/ks-record-question`.

---

## Add

### ID Assignment

- Read OPEN-QUESTIONS.md (both ## Active and ## Resolved sections)
- Find max existing Q-`<DOMAIN>`-N
- Assign next sequential N
- IDs permanent, never reused (resolved questions retain their ID)

### Where to Write

`OPEN-QUESTIONS.md` has two top-level sections:

```markdown
## Active

(unresolved questions, organized by priority)

## Resolved

(answered questions; retained for cross-references)
```

New questions go in `## Active` under their priority subsection.

### Priority Subsections

Within `## Active`:

```markdown
### Critical

(items)

### High

(items)

### Medium

(items)

### Low

(items)
```

Skip empty priority subsections in display, but keep the structure in the file.

### Required Body Per Question

```markdown
### Q-<DOMAIN>-<N>: <title>

**Priority:** Critical | High | Medium | Low
**Created:** YYYY-MM-DD
**Source:** <where this question came from — deep-dive, session, derivation gap, etc.>

**Context:**
<≤100 words per voice rules — what makes this a question now>

**Dependencies:**
- <T-/D-/Q- IDs this question depends on>
```

### Voice Rules

- 100-word context cap
- Direct, assertive question language ("What is X?" not "I wonder if X might be Y...")
- No accumulation: don't add "Resolution Progress" / "Narrowed Focus" / "Analytical Tools Available" sections to questions

---

## Revise

### When to Revise

- Narrowing scope (rewrite the question itself)
- Updating priority
- Updating context as new info arrives

### Workflow

1. Read existing Q-`<DOMAIN>`-N
2. Apply changes
3. Update `last_revised` field (add to frontmatter if not present)
4. **If narrowing:** rewrite the question itself; don't accumulate notes
5. Show diff
6. Write

---

## Resolve

### Workflow

1. Move Q-`<DOMAIN>`-N from `## Active` to `## Resolved`
2. Append a `## Resolution` block to the question:
   ```markdown
   ## Resolution
   
   **Resolved on:** YYYY-MM-DD
   **Resolution:** <2-3 sentences answering the question>
   **Resulting items:**
   - T-<DOMAIN>-<N> — <if a thesis emerged>
   - D-<DOMAIN>-<N> — <if a decision was made>
   - I-<DOMAIN>-<N> — <if an implication followed>
   - <or "no thesis emerged" with explanation>
   ```
3. Update OPEN-QUESTIONS.md: remove from Active, add to Resolved
4. Cross-reference in resulting T-/D-/I- back to this Q-

### Important: NOT to HISTORY.md

Resolved questions do **not** go to HISTORY.md. They live in OPEN-QUESTIONS.md `## Resolved`. This is by design — questions and their resolutions are tightly coupled.

### Cross-Domain Resolution

If the resolution lives in another domain (e.g., a question filed in a derived domain ends up answered by parent research):
- Resolve here with reference to the resulting item in the other domain
- Cross-reference via `/ks-record-cross-reference` if not already there

---

## Cross-Domain Q-

If a question belongs in a different domain (e.g., user is in derived domain but question is research-layer):

1. Confirm with user: "This sounds like a research question for `research-domain-<X>`. File there?"
2. If yes:
   - Write the question in the target domain's OPEN-QUESTIONS.md
   - Add a cross-reference back to source via `/ks-record-cross-reference`
   - In current domain, optionally note "filed as Q-<TARGET>-<N>" if this came from triaging a build clarification
3. If no: write locally
