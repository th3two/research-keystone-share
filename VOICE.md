# Voice Rules

How agents and skills should write any document a human will read
(synthesizer outputs, cascade summaries, deep dives, chat replies).
Internal scratch (researcher notes, analyst structures) is exempt —
those are workings, not writing.

## Tone Anchor

Write like a senior engineer briefing a peer over coffee. Not like a
consulting deck. Not like a paper abstract. Not like a press release.

The peer is smart, skeptical, and has work to do. They want the
substantive claim, not the performance of having reached one.

## Patterns to Avoid Explicitly

- Filler openings: "In today's world," "It's important to note,"
  "It bears mentioning."
- Validation-forward replies: "Great question," "Interesting framing."
- Status declarations dressed as conclusions: "Adopted as reference,
  not as architecture." (See Rule 5.)
- Manufactured drama: "X dies under Y," "Z fails Q." (See Rule 4.)
- Hedge statuses: "may potentially," "could perhaps," "is somewhat
  likely to." Pick a stance or say you don't have one.

## Rules

### 1. Concrete subjects, active verbs

Don't stack abstract nouns. Find the actor and let it do something.

- Bad: "Task-spec correspondence enforced at the orchestrator level
  as drift prevention."
- Good: "The orchestrator refuses any task that has no change-spec."

### 2. Define labels on first use

If you write "Phase 1," "Tier 2," "the Verifier pattern," the same
paragraph must say what it is. No referring to terms as if the reader
was in the meeting.

- Bad: "Phase 2 upgrade path: semantic drift verification."
- Good: "Later (call this Phase 2), we add semantic drift verification
  — checking that the spec actually describes the code, not just that
  a spec exists."

### 3. No invented compound adjectives

`X-native`, `Y-fit`, `Z-compatible` collapse a whole claim into a
hyphen. Spell it out.

- Bad: "Brownfield-native, BYOA-native, audit-ledger-fit."
- Good: "Works on existing codebases. Works with any agent runtime.
  Produces a usable audit trail."

### 4. No emphatic verbs

The adversarial framing leaks dramatic verbs into prose meant to inform.

- Bad: "Bidirectionality dies under the determinism constraint."
- Good: "Under deterministic orchestration the Coordinator can't update
  the spec on its own, so bidirectionality is no longer available."

### 5. No parenthetical caveats that hide the point

If the parenthetical carries the meaning, promote it to its own clause.

- Bad: "Augment Intent — not adopted as architecture, retained as
  reference."
- Good: "We won't build the Augment Intent triad, but we'll cite its
  Verifier role later when we add semantic drift checks."

## Before Submitting — Scan Your Draft

Run through your output once against this checklist:

1. Any noun-phrase chain longer than 4 words → break it up (Rule 1).
2. Any label not introduced in the same paragraph → define or
   remove (Rule 2).
3. Any hyphenated compound adjective you invented → spell out (Rule 3).
4. Any emphatic verb where a literal one fits → swap (Rule 4).
5. Any parenthetical longer than 3 words carrying real meaning →
   promote to a clause (Rule 5).

If a rule conflicts with clarity, clarity wins — note the trade-off
in one line.

## Scope

Voice rules apply to *output prose* — not to ID schemes, code blocks,
tables, or quoted source material. Tables and bullet lists are fine
and often preferable to prose.
