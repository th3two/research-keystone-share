---
name: ks-investigate
description: Run a multi-agent adversarial investigation on a research question or thesis point. Human-in-the-loop between every pass. Sequential cascade after synthesis.
category: research
---

# Investigate (Adversarial Engine)

Multi-agent investigation with the human in the loop on every pass. Two modes:

- **Investigate mode** (Q-ID target): debate an open question.
- **Review mode** (T-ID target): stress-test a thesis point — question framed as `What evidence contradicts or weakens T-X: <claim>?`

Same five role agents in both modes (Researcher, Analyst, Reviewer, Counter-Thinker, Arbiter), then a Synthesizer triggered by you when the user says stop. Only the input question framing differs between modes.

## Invocation

```
/ks-investigate <Q-ID or T-ID> [--background | --foreground]
```

Aliases: `--bg` / `--fg`. Background runs ONE pass in the background and notifies on completion; the user re-invokes the skill to enter the post-pass review.

## Workflow

### 1. Identify target

Parse Q-ID or T-ID from the user's message. If absent, list active candidates (open questions or active thesis points) and ask the user to pick.

### 2. Confirm before launch

"I'll run this through the adversarial engine — go ahead?" Skip if the user already said something explicit ("yes investigate Q-WM-3 now").

### 3. Detect resume

Check `adversarial/workstreams/<id>/`:

- **`COMPLETE` sentinel exists** → "this investigation is complete; want to walk the cascade against the existing synthesizer.md again? (y/n)". If yes, jump to step 8 (sequential cascade). If no, exit.
- **Last pass has `arbiter.md` (or `passes/pass-N/arbiter.md`) and no `synthesizer.md`** → re-enter the pass loop at step 6's "post-pass review" sub-step. Read the arbiter file and present it to the user (this is the only mid-loop resume case worth handling).
- **`synthesizer.md` exists, no COMPLETE** → "synthesis exists, no cascade walked yet. Walk the cascade? (y/n)". If yes, jump to step 8. If no, ask whether to abandon (delete dir) or leave for later.
- **Workstream dir exists but doesn't fit any of the above** (e.g. legacy shape, partial pass) → "this workstream is in an unrecognised state; abandon and start fresh? (y/n)". On yes, archive the dir to `<id>.abandoned-<timestamp>/` and create a new workstream.
- **No workstream dir** → continue to step 4.

### 4. Mode prompt

Ask: foreground (live progress, blocks session) or background (one pass in background, notification on completion)?

Skip if `--bg` or `--fg` was passed.

Note that `--bg` runs **one pass** in the background, not the full loop — because the human-in-the-loop decision happens between passes. After the pass completes, the user re-invokes the skill to enter the post-pass review.

### 5. Pre-flight

- Create `adversarial/workstreams/<id>/`.
- Write `manifest.json` from `workstream-manifest.template.json` with `target_id`, `target_type`, `mode`, `initial_question`, `created`, `current_pass: 1`, `status: in_progress`. Initialise `passes` with one empty pass entry.
- Build the initial question text per mode:
  - investigate: read the Q from `OPEN-QUESTIONS.md`, copy verbatim into `manifest.initial_question`.
  - review: format `What evidence contradicts or weakens <id>: <claim>?` from `THESIS.md`.

### 6. Pass loop

This is the loop. The skill owns it; the orchestrator runs one pass at a time.

#### 6a. Spawn single-pass orchestrator

```
Agent({
  subagent_type: "adversarial-orchestrator",
  prompt: <constructed context with target, manifest path, pass_number, refinement_prompt_path (empty for pass 1, otherwise passes/pass-N/refinement-prompt.md), input_matrix>,
  run_in_background: <true if --bg, false if --fg>
})
```

The orchestrator runs one pass (Researcher → Analyst → Reviewer → Counter-Thinker → Arbiter) and returns. It does NOT loop and it does NOT spawn the synthesizer.

#### 6b. Wait or return

- **Foreground:** wait for the orchestrator to finish, then continue to 6c.
- **Background:** return to the user immediately. PushNotification fires on completion. The user re-invokes `/ks-investigate <id>` to enter the post-pass review (step 3 detects this as the "arbiter.md exists, no synthesizer.md" resume case and jumps here).

#### 6c. Post-pass review

Read the latest `arbiter.md` (pass 1 → `workstream/arbiter.md`; pass N → `workstream/passes/pass-N/arbiter.md`). Read `VOICE.md` at the plugin root. Paraphrase the arbiter's output into a short post-pass review for the user, structured as:

1. **Where we are** — one paragraph from the Arbiter's `## Where The Debate Stands`.
2. **Case for stopping** — bullet summary of the Arbiter's `### What holds` and `### What's still uncertain`.
3. **Case for another pass** — bullet summary of the Arbiter's `### What to focus on` and `### What we'd expect to gain`.
4. **Arbiter's lean** — the content of the Arbiter's `## In One Line` section, verbatim.

VOICE.md applies. Do not echo the Arbiter's vocabulary — paraphrase into the voice rules.

#### 6d. Ask the user

Use `AskUserQuestion` with these four options:

- **Continue with arbiter's focus** — "run another pass with the focus the arbiter proposed."
- **Continue with custom focus** — "run another pass; I'll specify the focus."
- **Stop and synthesize** — "we have enough; move to synthesis and cascade."
- **Abandon** — "drop this investigation; nothing to record."

Update `manifest.passes[pass_number-1].user_decision` with the user's choice.

#### 6e. Branch on the user's choice

- **continue_arbiter** → write the Arbiter's `### What to focus on` content (under Case For Another Pass) to `passes/pass-N+1/refinement-prompt.md`. Increment `current_pass`. Append a new empty pass entry to `manifest.passes`. Loop to 6a.
- **continue_custom** → ask the user (free text) for the focus they want. Write their text to `passes/pass-N+1/refinement-prompt.md`. Increment `current_pass`. Append a new empty pass entry. Loop to 6a.
- **stop** → continue to step 7.
- **abandon** → set `manifest.status: abandoned`. Exit. Tell the user the workstream is preserved at the dir for archival.

### 7. Synthesis

Before spawning, read `VOICE.md` at the plugin root and include its full text in the Synthesizer's invocation prompt under a `## Voice Rules (apply these to your prose)` header. The Synthesizer's output ships to the user verbatim, so the voice rules must be in the prompt — do not depend on the Synthesizer opening the file itself.

Spawn the Synthesizer:

```
Agent({
  subagent_type: "adversarial-synthesizer",
  prompt: <constructed context with workstream_dir, all pass artifacts, output path, .done sentinel path, inlined VOICE rules, optional user_stop_reason if the user volunteered one>,
  run_in_background: false
})
```

Wait for `synthesizer.md` and its `.done` sentinel. The Synthesizer's Path Forward section structures the cascade — confirm the file is non-empty before continuing.

### 8. Sequential cascade

Walk the synthesizer's Path Forward section. One question at a time. The user may skip any item without skipping the rest.

#### 8a. Thesis candidates

Parse the `### Thesis candidates` subsection. For each `#### Candidate T-...` block:

- Show the candidate to the user (title, narrative, evidence, risks).
- `AskUserQuestion`: **yes (record as drafted)** / **yes with edits** (free-text follow-up to amend the draft before recording) / **skip**.
- On yes: invoke the `/ks-record-thesis` skill with the candidate as the draft (and edits if provided).

If the synthesizer wrote "None — investigation did not produce a thesis-strength finding," skip 8a entirely and continue.

#### 8b. Resolve the original question (investigate mode only)

Parse the `### Resolve original question` subsection. The synthesizer recommends `resolved-by-T-N`, `resolved-without-thesis`, or `leave-open`.

`AskUserQuestion`:
- **Resolve as recommended** (yes — accept the synthesizer's recommendation).
- **Resolve differently** (free-text follow-up to specify resolution).
- **Leave open** (no action).

On any resolve choice, invoke the `/ks-record-question` skill (resolve mode) with the resolution.

In review mode, this step becomes "revise the parent thesis" via `/ks-record-thesis` (revise mode) — same yes/edit/skip pattern.

#### 8c. New question candidates

Parse the `### New questions raised` subsection. For each `#### Candidate Q-...` block:

- Show the candidate to the user.
- `AskUserQuestion`: **yes** / **yes with edits** / **skip**.
- On yes: invoke `/ks-record-question` (add mode) with the draft.

If the synthesizer wrote "None — no new questions surfaced," skip 8c.

#### 8d. Deep-dive

Parse the `### Deep-dive recommendation` subsection. The synthesizer recommends writing a deep-dive (with a topic slug) or skipping.

`AskUserQuestion`:
- **Yes — write the deep-dive** (no preview shown).
- **No — skip**.

On yes: write `deep-dives/YYYY-MM-DD-<topic-slug>.md` from the synthesizer content (the skill drafts the file — no further user prompts).

### 9. Mark complete

Write the `COMPLETE` sentinel at `workstream_dir/COMPLETE` with the current timestamp. Update `manifest.status: complete` and `manifest.complete_sentinel_written: true`.

Tell the user: "Investigation complete. {N} thesis recorded, {Q-N} resolved, {M} new questions added, {deep-dive written / no deep-dive}." Keep it under 30 words.

## Subagents

Defined in `agents/`:

- `adversarial-orchestrator` — runs one pass; spawns the role agents in sequence.
- `adversarial-researcher` — sonnet, with WebSearch / WebFetch.
- `adversarial-analyst` — sonnet.
- `adversarial-reviewer` — sonnet.
- `adversarial-counter-thinker` — sonnet, with WebSearch.
- `adversarial-arbiter` — opus. Writes the post-pass review for the user.
- `adversarial-synthesizer` — opus. Triggered by the skill on user stop.

See `agents/adversarial-*.md` for each role's full prompt.

## Inputs / Preconditions

- Q-ID exists in `OPEN-QUESTIONS.md` (investigate mode) OR T-ID exists in `THESIS.md` (review mode).
- `adversarial/workstreams/` directory writable.
- `VOICE.md` at the plugin root readable (the post-pass review and cascade summaries follow it).

## Outputs

- `adversarial/workstreams/<id>/manifest.json`.
- Pass 1: `researcher.md`, `analyst.md`, `reviewer.md`, `counter-thinker.md`, `arbiter.md` (each with `.done`).
- Pass 2+: `passes/pass-N/researcher.md` etc. (each with `.done`), plus `passes/pass-N/refinement-prompt.md`.
- `synthesizer.md` (with `.done`) — written by the Synthesizer when the user picks stop.
- `COMPLETE` sentinel at workstream_dir root — written by the skill at end of cascade.
- Possibly: `deep-dives/YYYY-MM-DD-<topic>.md` (skill writes this in 8d).
- Cascaded mutations across THESIS.md, OPEN-QUESTIONS.md (one per accepted candidate, via `/ks-record-*` skills).

## Supporting Files

```
skills/keystone-investigate/
├── SKILL.md
├── workstream-manifest.template.json     ← manifest skeleton
├── input-matrix.md                       ← which agent sees which prior outputs
└── refinement-prompts.md                 ← reference templates (not load-bearing)
```

## What This Skill Does NOT Do

- **Loop autonomously.** Every pass ends with the user deciding continue / stop / abandon.
- **Auto-record mutations.** Each cascade item is a separate `AskUserQuestion`; the user can skip any without skipping the rest. Recording happens via the `/ks-record-*` skills.
- **Handle cross-references or coverage.** Those concerns live in the `/ks-record-*` skills, not here.
- **Resume mid-cascade.** If the user bails partway through the cascade, re-invocation walks from the top of the synthesizer's Path Forward. Re-skipping accepted items is the cost.
- **Cap pass count.** No `max_passes`. The user is the gate. If they want pass 7, they get pass 7.
