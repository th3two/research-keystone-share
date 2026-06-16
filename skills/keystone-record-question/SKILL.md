---
name: ks-record-question
description: Add, revise, or resolve an open question in OPEN-QUESTIONS.md.
category: mutation
---

# Record Question

Atomic mutation skill for open questions. Branches on intent (add / revise / resolve). Apply rules from `docs/mutations/question.md`.

## Detect Intent

From user's message:
- "add a question" / "we should investigate X" / "open Q on X" → **Add**
- "revise Q-WM-3" / "rewrite Q-WM-3" / "narrow Q-WM-3" → **Revise**
- "resolve Q-WM-3" / "Q-WM-3 is answered" / "close Q-WM-3" → **Resolve**

If ambiguous, ask.

## Inputs (gather conversationally if missing)

### For Add
- title — short imperative phrase
- context — what makes this a question now (≤100 words per voice rules)
- priority — Critical / High / Medium / Low
- dependencies — list of T-/D-/Q- IDs this question depends on (optional)
- source — where this question came from (a deep-dive, a session, a derivation gap, etc.)

### For Revise
- target ID
- new content (typically the question itself when narrowing)
- reason for revision

When narrowing, **rewrite the question itself**. Do NOT add "Resolution Progress" / "Narrowed Focus" / "Analytical Tools" sections to questions. (Per voice rules.)

### For Resolve
- target ID
- resolution summary — what was the answer
- resulting items — T-/D- IDs that came from resolving this (or "no thesis emerged" with explanation)

## Apply

Follow `docs/mutations/question.md § <Add | Revise | Resolve>`. Rule file specifies:
- ID assignment
- Priority assignment (Critical / High / Medium / Low)
- Where the resolved questions go (bottom `## Resolved` section, NOT HISTORY.md)
- Cross-reference format linking resolution to T-/D- that resulted

## Cross-Domain Questions

If the question targets a different domain (e.g., user is in derived domain but question belongs in parent research domain):
- Skill detects this from question content
- Asks confirmation: "This sounds like a question for `research-domain-<X>`. File there?"
- If yes: write the question in the target domain's OPEN-QUESTIONS.md
- Add a cross-reference back to source

## What This Skill Does NOT Do

- Move resolved questions to HISTORY.md (they go to the `## Resolved` section at bottom)
- Auto-create thesis points from resolutions (suggest `/ks-record-thesis` as cascade)
- Investigate the question (that's `/ks-investigate`)
