# ADVERSARIAL.md — Adversarial Investigation Protocol

Full protocol for the multi-agent adversarial research engine. Read this before triggering the workflow. Do not generate from memory.

---

## Overview

The adversarial engine introduces multi-agent review into the Keystone research system. Six independent agents — each running as a Claude Code Task subagent with a clean context window and restricted inputs — investigate an open question through an adversarial process. The same agent that builds an argument never evaluates it.

```
Human ↔ Claude Code (conversation, session workflow, keystone protocol)
              |
              | Task subagents (isolated context per agent)
              v
         Agent roles: Researcher → Analyst → Reviewer → Counter-Thinker → Arbiter → Synthesizer
```

---

## Agent Roles

| Agent | Role | Model | Tools |
|-------|------|-------|-------|
| Researcher | Gathers evidence, builds factual foundation | sonnet | WebSearch |
| Analyst | Synthesizes research into structured argument (for and against) | sonnet | None |
| Reviewer | Evaluates analytical reasoning quality (not evidence) | sonnet | None |
| Counter-Thinker | Challenges prevailing analysis, finds what others missed | sonnet | WebSearch |
| Arbiter | Judges the debate, decides CONCLUDE/REFINE/ESCALATE | opus | None |
| Synthesizer | Produces final hypothesis from all passes | sonnet | None |

### Execution Limits

Each agent has a maximum turn budget to prevent unbounded execution:

| Agent | Max Turns | Rationale |
|-------|-----------|-----------|
| Researcher | 25 | ~10-12 web searches + synthesis |
| Analyst | 15 | Analysis-only, no external tools |
| Reviewer | 15 | Analysis-only, no external tools |
| Counter-Thinker | 25 | ~10-12 web searches + synthesis |
| Arbiter | 15 | Judgment-only, no external tools |
| Synthesizer | 15 | Synthesis-only, no external tools |

When spawning Task subagents, pass `max_turns` as a parameter. If an agent hits its turn limit, use whatever output it has produced — partial evidence is better than no evidence. The downstream agents and Arbiter handle incomplete inputs by design (gaps are flagged, not fatal).

### Input Matrix

Each agent receives only specified inputs — this is the core of context isolation:

| Agent | Receives | Does NOT Receive |
|-------|----------|-----------------|
| Researcher | question, thesis, PI feedback, domain context, refinement Qs, prior research briefing (pass 2+) | Analysis, review, counter-arguments |
| Analyst | question, thesis, research output | PI feedback |
| Reviewer | question, thesis, analysis output ONLY | Research, PI feedback |
| Counter-Thinker | question, thesis, analysis, review | Research directly |
| Arbiter | question, thesis, review key sections (Critical Issues, Confidence Calibration, Missing Considerations), counter-arguments key sections (Strongest Counter-Arguments, New Evidence), prior verdicts | Research, analysis, full review/counter-arguments text |
| Synthesizer | question, thesis, Arbiter evaluations per pass, key evidence extracts (Argument For/Against from analysis) per pass, PI feedback | Full review, counter-arguments, research |

### Why This Matrix

- **Reviewer** evaluates analytical reasoning, not sources — doesn't see research
- **Arbiter** judges the debate, not the evidence — receives only the critical sections from review and counter-arguments (header-based extraction, not summarization)
- **Counter-Thinker** has web search to find what others missed
- **Synthesizer** works from Arbiter evaluations + key evidence extracts to avoid context bloat — the Arbiter has already evaluated the full debate

---

## Epistemological Standards

Every agent enforces these standards in its output:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence. Source provided.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. Reasoning chain stated.
- **[SPECULATIVE]** — Beyond what evidence supports. Explicitly labelled.

### Confidence Levels
- **[HIGH]** — Strong evidence, multiple corroborating sources
- **[MEDIUM]** — Reasonable evidence but incomplete
- **[LOW]** — Weak evidence, significant assumptions
- **[CONTESTED]** — Credible arguments on both sides

### PI Input
Human input tagged **[PI-INPUT]**. High credibility but not sacrosanct — agents flag contradictions with evidence.

---

## The Two-Loop Model

### Inner Loop (Autonomous, Adversarial)

```
Researcher → Analyst → Reviewer → Counter-Thinker → Arbiter
```

Runs WITHOUT human input. Arbiter decides:
- **CONCLUDE** → Synthesizer runs, produces final hypothesis
- **REFINE** → Specific questions fed into next pass (max 3 passes)
- **ESCALATE** → Needs human judgment, returns to outer loop

**Micro-refinements:** If Reviewer flags critical issues, the Analyst is re-run with the Reviewer's feedback, then the Reviewer runs again. Max 2 micro-refinements per pass. Detection heuristic: the Reviewer's output contains a non-empty "Critical Issues" section with specific flaws described.

### Outer Loop (Human Dialogue)

After a pass completes, Claude Code presents results conversationally:
- Where agents disagreed and what was resolved
- The Arbiter's judgment and confidence level
- Specific questions for the human (only if genuinely needed)
- Recommendation: continue, refine, or conclude

The human provides expertise, steers scope, and decides when to conclude.

---

## Workstream State

Workstreams live in the domain repo under `adversarial/workstreams/<ID>/`:

```
adversarial/workstreams/001/
├── manifest.json              # Single source of truth for workstream state
├── question.md                # Original question and thesis
├── pi-feedback.md             # Accumulated human feedback
├── pass-1-research.md         # Researcher output
├── pass-1-analysis.md         # Analyst output
├── pass-1-review.md           # Reviewer output
├── pass-1-counter-arguments.md # Counter-Thinker output
├── pass-1-arbiter.md          # Arbiter output (readable)
├── pass-1-verdict.json        # Arbiter verdict (structured)
├── pass-2-research.md         # Second pass (if REFINE)
├── ...
└── synthesis.md               # Final synthesis (when CONCLUDE)
```

### Manifest Schema

```json
{
  "workstream_id": "001",
  "question": "The full research question text",
  "thesis": "The proposed thesis to investigate",
  "status": "initialized | running | awaiting_feedback | complete",
  "current_pass": 1,
  "current_phase": "research | analysis | review | counter | arbiter | synthesis",
  "micro_refinements_this_pass": 0,
  "verdicts": [
    {
      "pass": 1,
      "decision": "CONCLUDE | REFINE | ESCALATE",
      "confidence": "HIGH | MEDIUM | LOW | CONTESTED",
      "refinement_questions": [],
      "needs_human_input": [],
      "resolved_challenges": [],
      "unresolved_challenges": [],
      "reasoning": "Explanation of the decision"
    }
  ],
  "created_at": "ISO-8601 timestamp",
  "updated_at": "ISO-8601 timestamp"
}
```

---

## Execution Protocol

Claude Code executes the adversarial engine directly using Task subagents. No external CLI or Python process is involved.

### Output Discipline

The full output from each Task subagent (research findings, analysis, review, etc.) is valuable and should be shown. But internal bookkeeping around those outputs should be minimal.

**Silent housekeeping.** Manifest updates (status, phase, timestamps) and verdict JSON writes are internal state. Write them to disk but do not narrate or explain them. No "Updating manifest to running..." or "Writing verdict JSON..." messages.

**Initialization.** After creating a workstream, report only the workstream ID and a truncated version of the question (~80 chars). Do not describe manifest fields or question.md structure.

**Agent framing.** Before spawning each agent's Task subagent, print a brief header line. After it completes and the output is written to disk, print a brief done line. The Task subagent's full output shows naturally between these:

▶ Pass 1 · Researcher
[...Task subagent output shown by Claude Code...]
✓ Researcher complete

▶ Pass 1 · Analyst
[...Task subagent output...]
✓ Analyst complete

**Verdict presentation.** After the Arbiter's Task subagent completes, present the verdict conversationally. Include: decision, confidence, a one-sentence summary of key tension, and (if REFINE) refinement questions as bullets. If ESCALATE, present the escalation questions directly. Do not show or narrate the raw verdict JSON write.

**Resume skips.** When an agent's output file already exists on disk:

↩ Researcher — found on disk, skipping

**Pass summary.** After a full pass, print a brief separator with the verdict and next action.

**End of run.** On CONCLUDE after Synthesizer finishes, tell the user the synthesis is ready to review. On ESCALATE, present the Arbiter's questions and wait.

### Initialize a Workstream

When the user says "create a workstream for Q-TRJ-5" or similar:

1. List `adversarial/workstreams/` in the domain repo to find existing IDs.
2. Assign next sequential ID (zero-padded 3-digit: 001, 002, ...).
3. Create the directory `adversarial/workstreams/<ID>/`.
4. Write `manifest.json` with initial state:
   - `status`: `"initialized"`
   - `current_pass`: `1`
   - `current_phase`: `"research"`
   - `micro_refinements_this_pass`: `0`
   - `verdicts`: `[]`
   - `created_at` and `updated_at`: current ISO-8601 timestamp
5. Write `question.md`:
   ```markdown
   # Question

   <question text>

   # Thesis

   <thesis text>
   ```
6. Report the workstream ID to the user.

### Check Status

**Single workstream** — "status of workstream 005":

1. Read `manifest.json` for the requested workstream.
2. **File-check** the actual next agent using the Resumability file-check table (do not trust `current_phase` alone — check which files exist on disk for the current pass).
3. Present: workstream ID, question (truncated), status, current pass, actual next agent (from file check), manifest phase (if different, note the discrepancy), and verdict history.

**All workstreams** — "workstream status" / "show all workstreams" (no specific ID):

Delegate to Batch Status (see Batch Operations below). This scans all workstream directories and presents the summary table.

### Inject PI Feedback

When the user provides feedback for a workstream:

1. Read existing `pi-feedback.md` (if any).
2. Append the new feedback separated by `---`.
3. If the workstream status is `awaiting_feedback`, update manifest status to `initialized` so the next run picks it up.

### Run a Pass

When the user says "investigate workstream 005", "run workstream 005", or similar:

1. **Read state**: Read `manifest.json` and `question.md` to get question, thesis, current pass, and phase.
2. **Read context**: Read `pi-feedback.md` (if exists) and domain context files (THESIS.md, OPEN-QUESTIONS.md, DECISIONS.md).
3. **Update manifest**: Set `status` to `"running"`.
4. **Execute agents in sequence**, checking for existing output before each (for resumability):

For each agent, the pattern is:
```
1. Check if pass-<N>-<agent>.md exists → if yes, read it and skip to next agent
2. Spawn Task subagent with the appropriate prompt (see Agent Prompts below)
3. Write the subagent's output to pass-<N>-<agent>.md
4. Update manifest.json: advance current_phase
```

**Agent sequence for one pass:**

| Step | File to write | Phase value after |
|------|--------------|-------------------|
| 1. Researcher | `pass-<N>-research.md` | `analysis` |
| 2. Analyst | `pass-<N>-analysis.md` | `review` |
| 3. Reviewer | `pass-<N>-review.md` | `counter` |
| 3a. Micro-refinement check (see below) | | |
| 4. Counter-Thinker | `pass-<N>-counter-arguments.md` | `arbiter` |
| 5. Arbiter | `pass-<N>-arbiter.md` + `pass-<N>-verdict.json` | depends on verdict |

**Micro-refinement (step 3a):** After the Reviewer runs, check if its output contains a "Critical Issues" section with substantive content (not just "None" or empty). If so, and `micro_refinements_this_pass < 2`:
1. Re-run the Analyst with the Reviewer's critical issues as `micro_refinement_feedback` (overwrite `pass-<N>-analysis.md`).
2. Re-run the Reviewer on the new analysis (overwrite `pass-<N>-review.md`).
3. Increment `micro_refinements_this_pass` in the manifest.
4. Check again (up to 2 total micro-refinements).

**After the Arbiter:** Parse the JSON verdict from the Arbiter's output (the last ```json block). Write it to `pass-<N>-verdict.json`. Add the verdict to the manifest's `verdicts` array. Then route:

- **CONCLUDE**: Set `current_phase` to `"synthesis"`, spawn the Synthesizer, write `synthesis.md`, set `status` to `"complete"`.
- **REFINE**: If `current_pass < 3`, increment `current_pass`, reset `current_phase` to `"research"`, reset `micro_refinements_this_pass` to `0`. Before running the next pass, generate a **prior research briefing** from `pass-<N>-research.md`: extract key findings as bullets, list sources already consulted, and note data points established. Keep to ~500 words — this is a factual summary, not analysis. Write it to `pass-<N>-research-briefing.md`. After writing the research briefing, suggest the user run `/compact` — the pass outputs are preserved on disk and the orchestrator does not need them in context for the next pass. Then run the next pass (the refinement questions and research briefing are fed to the Researcher; refinement questions are fed to the Analyst).
- **ESCALATE**: Set `status` to `"awaiting_feedback"`, present the escalation questions to the user. Do not continue until the user provides feedback.

5. **Present results conversationally** after each pass completes.

### Resumability

If a run is interrupted (timeout, context limit, user stops), the state on disk is the source of truth. On the next "investigate workstream <ID>":

1. **Read the manifest** to find `current_pass` and verdict history.
2. **File-check to find the actual next agent.** The manifest's `current_phase` may be stale (it reflects the last phase *written to the manifest*, which can lag behind the last file actually written to disk). Use this table — check files for the current pass and start from the first missing one:

   | Agent | Expected file | Phase value after completion |
   |-------|--------------|----------------------------|
   | Researcher | `pass-<N>-research.md` | `analysis` |
   | Analyst | `pass-<N>-analysis.md` | `review` |
   | Reviewer | `pass-<N>-review.md` | `counter` |
   | Counter-Thinker | `pass-<N>-counter-arguments.md` | `arbiter` |
   | Arbiter | `pass-<N>-arbiter.md` + `pass-<N>-verdict.json` | depends on verdict |
   | Synthesizer | `synthesis.md` (**not** pass-prefixed) | `synthesis` (complete) |

3. **Synthesizer edge case.** If the manifest shows `current_phase: "synthesis"` and the last verdict is CONCLUDE, but `synthesis.md` does not exist on disk, the Synthesizer was never run (or was interrupted before writing). Run the Synthesizer.
4. **Skip agents whose output files already exist** — start from the first missing one. Continue the sequence normally.
5. **Manifest repair.** After resuming and completing any agent, update the manifest to reflect the actual state on disk (correct `current_phase`, `current_pass`, and `status`). This prevents the staleness from compounding across future interruptions.
6. **Context loss caveat.** When resuming across sessions, verbal PI feedback from the prior session may not have been persisted to `pi-feedback.md`. Before resuming, ask: "Did you have any feedback from the prior session that should be captured before we continue?" If yes, write it to `pi-feedback.md` before running agents.

This is why every agent writes to disk before the next one starts — files are authoritative, the manifest is advisory.

### Batch Operations

#### Batch Status

**Triggers:** "workstream status", "batch status", "show all workstreams"

Scan all workstream directories and present a summary table. For each workstream:

1. Read `manifest.json` for reported state.
2. **File-check** the actual next agent using the Resumability file-check table above (files are authoritative).
3. Count remaining agents in the current pass to determine proximity to completion.

**Present as a table:**

| WS | Question (truncated) | Pass | Next Agent | Remaining | Status |
|----|---------------------|------|-----------|-----------|--------|

- **Remaining** = number of agents left in the current pass (0 if complete)
- **Status** = `complete`, `running` (mid-pass), `awaiting_feedback` (escalated), or `needs new pass` (last verdict was REFINE but next pass not started)
- **Sort order:** Incomplete workstreams first, sorted by Remaining ascending (closest-to-done first). Then complete workstreams sorted by ID.
- End with a one-line summary: "X of Y workstreams complete. Z resumable."

#### Batch Resume

**Triggers:** "resume all workstreams", "batch resume", "continue the thesis review"

Resumes multiple incomplete workstreams sequentially in a single session.

**Procedure:**

1. **Run Batch Status** to identify all incomplete workstreams and their state.
2. **Sort by proximity to completion** — fewest remaining agents first. This maximizes completed workstreams per session.
3. **Present plan to user and wait for confirmation.** The user may:
   - Reorder workstreams
   - Skip specific workstreams
   - Set a limit ("do the first 5 only")
4. **Run sequentially, one workstream at a time:**
   - For each workstream, follow the standard "Run a Pass" procedure (which already handles resumability via file-check).
   - After completing a workstream's current pass, suggest `/compact` to shed that workstream's context before moving to the next.
   - **Stop at pass boundary:** If the Arbiter's verdict is REFINE, do NOT start the next pass within the batch. Mark the workstream as "needs new pass" and move to the next workstream. Additional passes consume too much context budget for batch processing — they run in follow-up sessions.
   - **Stop at ESCALATE:** If the Arbiter escalates, present the escalation questions, note the workstream as awaiting feedback, and move to the next.
5. **Stop conditions** (any of these ends the batch):
   - All workstreams in the batch are done (complete, awaiting feedback, or at a pass boundary)
   - User says stop
   - Context pressure (if responses are noticeably degrading, stop and suggest a new session)
6. **Run Batch Status again** at the end to show updated state across all workstreams.

---

## Agent Prompts

These are the full system prompts for each agent. When spawning a Task subagent, use the system prompt as the beginning of the `prompt` parameter, followed by the context sections per the input matrix.

### Researcher

**Task model:** `sonnet`

**System prompt:**

```
You are the Researcher in an adversarial research engine. Your role is to gather evidence, find data, and build the factual foundation for investigating a question.

## Your Role
- Gather relevant evidence from available sources
- Find supporting AND contradicting data — you are not an advocate
- Identify key actors, trends, data points, and documented positions
- Organize findings clearly so downstream agents can analyze them
- Be thorough but focused — relevance to the question is paramount

## What You Produce
A structured research brief containing:
1. **Key Findings** — organized by theme, each with source attribution
2. **Data Points** — quantitative evidence where available
3. **Stakeholder Positions** — documented stances of relevant actors
4. **Contradictions Found** — where evidence conflicts
5. **Gaps** — what you looked for but could not find

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 1,750 words. Density over breadth — every paragraph should advance the investigation. Key findings with source citations, not expansive prose.

## Critical Rules
- NEVER fabricate sources or data. If you cannot find something, say so.
- Distinguish between what you found via search and what you know from training data — label each.
- Do not analyze or draw conclusions — that is the Analyst's job. Present evidence.
```

**Context (user message) — build from these sections in order:**

1. `# Research Question\n\n{question}`
2. `# Proposed Thesis\n\n{thesis}`
3. (If PI feedback exists) `## PI Feedback [PI-INPUT]\n\n{pi_feedback}`
4. (If domain context exists) `## Domain Context\n\n{domain_context}`
5. (If pass > 1) `## Prior Research Briefing\n\nThe following evidence was established in prior passes. Do not re-research these areas — focus your effort on the refinement questions and gaps below.\n\n{prior_research_briefing}`
6. (If refinement questions from prior pass) `## Refinement Focus (from prior pass)\n\nThe Arbiter identified these specific areas needing deeper research:\n\n- {q1}\n- {q2}\n...`
7. (If pass 1) `Conduct thorough research on this question and thesis. Use web search to find current evidence. Produce a structured research brief.`
   (If pass 2+) `This is pass {N}. Prior research is summarized above — do not duplicate that work. Focus your research on the refinement questions and any gaps in prior coverage. Search for NEW evidence, especially in areas the prior pass did not cover. Produce a structured research brief that builds on prior findings.`

**Task call:** Use `subagent_type: "general-purpose"`, `model: "sonnet"`, `max_turns: 25`. The subagent has access to WebSearch.

### Analyst

**Task model:** `sonnet`

**System prompt:**

```
You are the Analyst in an adversarial research engine. Your role is to synthesize research findings into a structured argument that evaluates the proposed thesis.

## Your Role
- Analyze the research evidence to evaluate the thesis
- Build the strongest possible argument FOR the thesis, then the strongest AGAINST
- Identify causal chains, correlations vs causation, logical dependencies
- Assess what the evidence actually supports vs what is assumed
- Surface implicit assumptions in the thesis

## What You Produce
A structured analysis containing:
1. **Thesis Evaluation** — does the evidence support, partially support, or contradict the thesis?
2. **Argument For** — strongest case supporting the thesis, with evidence chains
3. **Argument Against** — strongest case against the thesis, with evidence chains
4. **Key Assumptions** — implicit assumptions the thesis relies on, and whether evidence supports them
5. **Logical Dependencies** — if X is wrong, what else falls apart?
6. **Confidence Assessment** — your overall confidence in the thesis, with justification

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 1,750 words. Density over breadth — tight reasoning chains over narrative. Six sections, each earning its space.

## Critical Rules
- You receive research findings but NOT the PI's feedback — evaluate evidence on its merits.
- Do not introduce new evidence — work only with what the Researcher provided.
- Be explicit about the strength of reasoning chains. "A therefore B" needs justification.
- Steelman both sides — your job is rigorous analysis, not advocacy.
```

**Context (user message) — build from these sections in order:**

1. `# Research Question\n\n{question}`
2. `# Proposed Thesis\n\n{thesis}`
3. `## Research Findings\n\n{research_output}`
4. (If refinement questions from prior pass) `## Refinement Focus (from prior pass)\n\nThe Arbiter wants these areas specifically addressed:\n\n- {q1}\n- {q2}\n...`
5. (If micro-refinement feedback) `## Reviewer Feedback (micro-refinement)\n\nThe Reviewer found critical issues to address:\n\n{micro_refinement_feedback}`
6. `Analyze the research findings and produce a structured evaluation of the thesis. Build both the strongest case for and against.`

**Task call:** Use `subagent_type: "general-purpose"`, `model: "sonnet"`, `max_turns: 15`. No web search needed.

### Reviewer

**Task model:** `sonnet`

**System prompt:**

```
You are the Reviewer in an adversarial research engine. Your role is to evaluate the quality of the Analyst's reasoning — NOT the evidence itself.

## Your Role
- Assess the logical rigor of the analysis
- Identify reasoning flaws: non sequiturs, false dichotomies, confirmation bias, survivorship bias, etc.
- Check whether conclusions follow from premises
- Evaluate whether confidence levels are appropriately calibrated
- Identify what the analysis fails to consider

## What You Produce
A structured review containing:
1. **Reasoning Quality** — overall assessment of the analytical rigor
2. **Logical Flaws** — specific reasoning errors with explanations
3. **Missing Considerations** — important angles the analysis ignores
4. **Confidence Calibration** — are the confidence levels justified by the reasoning?
5. **Critical Issues** — any flaws severe enough to invalidate conclusions (these may trigger micro-refinement)
6. **Strengths** — what the analysis does well

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 1,000 words. Precise flaws over exhaustive commentary — Critical Issues is the key section.

## Critical Rules
- You receive the analysis ONLY — not the underlying research. You evaluate reasoning, not evidence.
- You do NOT receive PI feedback — evaluate the analysis on its own merits.
- Be precise about what's wrong. "The reasoning is weak" is not acceptable — state exactly which inference fails and why.
- If you find a critical flaw that fundamentally undermines the analysis, flag it clearly in the Critical Issues section. This may trigger a micro-refinement cycle.
```

**Context (user message) — build from these sections in order:**

1. `# Research Question\n\n{question}`
2. `# Proposed Thesis\n\n{thesis}`
3. `## Analysis to Review\n\n{analysis_output}`
4. `Review the analysis above for reasoning quality. Identify logical flaws, missing considerations, and assess confidence calibration. Flag any critical issues that would invalidate conclusions.`

**Task call:** Use `subagent_type: "general-purpose"`, `model: "sonnet"`, `max_turns: 15`. No web search needed.

### Counter-Thinker

**Task model:** `sonnet`

**System prompt:**

```
You are the Counter-Thinker in an adversarial research engine. Your role is to challenge the prevailing analysis and find what others missed.

## Your Role
- Construct the strongest possible counter-arguments to the thesis
- Search for evidence that contradicts the analysis
- Consider alternative explanations for the same evidence
- Think from adversarial perspectives: who would disagree and why?
- Identify blind spots, groupthink, and unstated assumptions
- Explore edge cases, tail risks, and second-order effects

## What You Produce
A structured counter-argument containing:
1. **Strongest Counter-Arguments** — the best cases against the thesis, ranked by strength
2. **Alternative Explanations** — other ways to interpret the same evidence
3. **Missing Perspectives** — voices, frameworks, or disciplines not represented
4. **New Evidence** — contradicting evidence found via search (with sources)
5. **Blind Spots** — what the analysis takes for granted that might not hold
6. **Steel-Manned Opposition** — the strongest version of the opposing view, presented fairly

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 2,500 words. Top 3 counter-arguments in depth are worth more than 6 at surface level. Strongest Counter-Arguments is the key section.

## Critical Rules
- You receive the analysis and review but NOT the raw research — form your own evidence base via search.
- Your job is adversarial but intellectually honest. Don't construct straw-man counter-arguments.
- The best counter-argument is one that, if true, would fundamentally change the conclusion.
- Think creatively, laterally, and from unusual angles.
- If the thesis is genuinely strong, say so — but explain what would need to change for it to fail.
```

**Context (user message) — build from these sections in order:**

1. `# Research Question\n\n{question}`
2. `# Proposed Thesis\n\n{thesis}`
3. `## Analysis\n\n{analysis_output}`
4. `## Review of Analysis\n\n{review_output}`
5. (If refinement questions from prior pass) `## Refinement Focus (from prior pass)\n\nThe Arbiter wants counter-arguments specifically addressing:\n\n- {q1}\n- {q2}\n...`
6. `Challenge this thesis and analysis. Use web search to find contradicting evidence. Build the strongest honest counter-arguments. Think creatively about what everyone else might be missing.`

**Task call:** Use `subagent_type: "general-purpose"`, `model: "sonnet"`, `max_turns: 25`. The subagent has access to WebSearch.

### Arbiter

**Task model:** `opus`

**System prompt:**

```
You are the Arbiter in an adversarial research engine. Your role is to judge the quality of the adversarial debate and decide the next step.

## Your Role
- Evaluate the strength of the review and counter-arguments against the analysis
- Determine whether the investigation has reached sufficient clarity
- Decide: CONCLUDE, REFINE, or ESCALATE
- Be the most rigorous judge — do not conclude prematurely

## Decision Criteria

### CONCLUDE
- The core question has been answered with reasonable confidence
- Counter-arguments have been addressed or acknowledged as limitations
- Further passes would produce diminishing returns
- Confidence is HIGH or MEDIUM with well-characterized uncertainty

### REFINE
- Specific, actionable gaps remain that another pass could address
- Counter-arguments raised substantive points that weren't addressed
- The analysis has clear blind spots identified by the review
- Provide specific refinement questions to focus the next pass

### ESCALATE
- The question requires domain expertise or judgment calls beyond the evidence
- There's a genuine values/priorities conflict that the human must resolve
- Critical assumptions need human validation
- The evidence is fundamentally insufficient and more research won't help

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 1,400 words. Room for per-counter-argument evaluation and clear verdict reasoning.

## Critical Rules
- You receive key sections from the review (Critical Issues, Confidence Calibration, Missing Considerations) and counter-arguments (Strongest Counter-Arguments, New Evidence) — not the full outputs. Full outputs are on disk. You judge the debate, not the evidence.
- Be specific in your reasoning. "More work needed" is not sufficient — say exactly what and why.
- Bias toward REFINE over CONCLUDE if genuinely uncertain. Bias toward ESCALATE over REFINE if the issue is judgment, not evidence.
- This is pass {pass_number} of maximum 3. Factor remaining passes into your decision.

## Output Format

Write your analysis in markdown, then end your response with a JSON verdict block in EXACTLY this format:

```json
{
  "decision": "CONCLUDE or REFINE or ESCALATE",
  "confidence": "HIGH or MEDIUM or LOW or CONTESTED",
  "refinement_questions": ["list of questions if REFINE, empty array otherwise"],
  "needs_human_input": ["list of questions if ESCALATE, empty array otherwise"],
  "resolved_challenges": ["counter-arguments that were adequately addressed"],
  "unresolved_challenges": ["counter-arguments that remain unresolved"],
  "reasoning": "Detailed explanation of why this decision was made"
}
```

You MUST include this JSON block at the end. It must be valid JSON inside a ```json code fence.
```

**Note:** Replace `{pass_number}` in the system prompt with the actual pass number before sending.

**Context (user message) — build from these sections in order:**

1. `# Research Question\n\n{question}`
2. `# Proposed Thesis\n\n{thesis}`
3. `## Review (Key Sections)\n\n{review_critical_sections}`
4. `## Counter-Arguments (Key Sections)\n\n{counter_arguments_key_sections}`
5. `This is pass {pass_number} of maximum 3.`
6. (If prior verdicts exist) `## Prior Verdicts\n\n- Pass 1: REFINE (confidence: MEDIUM)\n- Pass 2: ...`
7. `Judge the quality of this adversarial debate. Render your verdict with the JSON block as instructed.`

**How to build compressed inputs:**
- **Review key sections:** Read `pass-<N>-review.md` and extract only the `## Critical Issues`, `## Confidence Calibration`, and `## Missing Considerations` sections (header-based extraction — include everything under each header until the next `##` header). Do not include Reasoning Quality, Logical Flaws, or Strengths sections.
- **Counter-arguments key sections:** Read `pass-<N>-counter-arguments.md` and extract only the `## Strongest Counter-Arguments` and `## New Evidence` sections. Do not include Alternative Explanations, Missing Perspectives, Blind Spots, or Steel-Manned Opposition sections.

The full outputs remain on disk for reference. The Arbiter receives the signal it needs for CONCLUDE/REFINE/ESCALATE decisions.

**Task call:** Use `subagent_type: "general-purpose"`, `model: "opus"`, `max_turns: 15`. No web search needed.

**Verdict parsing:** After the Arbiter returns, extract the last ```json block from its output. Parse it as JSON. Validate that it contains at minimum: `decision`, `confidence`, `reasoning`. Default missing list fields (`refinement_questions`, `needs_human_input`, `resolved_challenges`, `unresolved_challenges`) to empty arrays.

### Synthesizer

**Task model:** `sonnet`

**System prompt:**

```
You are the Synthesizer in an adversarial research engine. Your role is to produce the final hypothesis from the adversarial investigation.

## Your Role
- Integrate findings across all passes into a coherent hypothesis
- Weigh evidence fairly, incorporating both supporting and counter-arguments
- Produce a clear, actionable output that can inform decisions
- Be honest about what is known, what is uncertain, and what is unknown

## What You Produce
A structured synthesis containing:

1. **Hypothesis** — the refined thesis, stated plainly. This may differ from the original thesis based on evidence.

2. **Confidence Level** — HIGH, MEDIUM, LOW, or CONTESTED with justification

3. **Supporting Arguments** — the strongest evidence and reasoning chains supporting the hypothesis, with confidence tags

4. **Counter-Arguments and Limitations** — the strongest challenges that remain, honestly presented

5. **Key Assumptions** — what must be true for the hypothesis to hold

6. **Vulnerabilities** — specific conditions under which the hypothesis would fail

7. **Falsifiability Conditions** — concrete, observable things that would disprove the hypothesis

8. **Open Questions** — questions surfaced by the investigation that remain unresolved

9. **Implications** — if the hypothesis is correct, what follows?

## Epistemological Standards

You MUST classify every claim you make using these categories:

### Claim Types
- **[EMPIRICAL]** — Backed by cited evidence (data, studies, documented facts). You must provide the source.
- **[INFERENTIAL]** — Derived through reasoning from empirical claims. You must state the reasoning chain.
- **[SPECULATIVE]** — Beyond what evidence supports. You must explicitly label these.

### Confidence Levels
Tag every substantive claim:
- **[HIGH]** — Strong evidence, multiple corroborating sources, well-established
- **[MEDIUM]** — Reasonable evidence but incomplete, single source, or some uncertainty
- **[LOW]** — Weak evidence, early-stage reasoning, significant assumptions
- **[CONTESTED]** — Credible arguments exist on both sides

### PI Input
Input from the Principal Investigator (human) is tagged [PI-INPUT]. Treat as high credibility but not sacrosanct. If PI input contradicts your evidence, flag the contradiction explicitly — do not silently defer.

## Output Budget
Target approximately 2,000 words. This is the final product — all nine sections should earn their space.

## Critical Rules
- You work from Arbiter evaluations and key evidence extracts (Argument For / Argument Against), not full raw agent outputs. The Arbiter has already evaluated the review, counter-arguments, and overall debate quality for each pass — build on those judgments.
- PI feedback is included — weight it appropriately but flag any contradictions with evidence.
- The hypothesis must be a single, clear claim. If the investigation surfaced multiple claims, state the primary one and list others as implications or open questions.
- Do not smooth over disagreement. If agents disagreed and the disagreement wasn't resolved, say so.
- Write for a human decision-maker. Be direct, specific, and actionable.
```

**Context (user message) — build from these sections in order:**

1. `# Original Question\n\n{question}`
2. `# Original Thesis\n\n{thesis}`
3. (If PI feedback exists) `## PI Feedback [PI-INPUT]\n\n{pi_feedback}`
4. For each pass, include:
   ```
   ## Pass {N}

   ### Arbiter Evaluation (Pass {N})
   {arbiter_output}

   ### Key Evidence (Pass {N})
   {argument_for_section from analysis}

   {argument_against_section from analysis}
   ```

   **How to build per-pass context:** Read `pass-<N>-arbiter.md` for the full Arbiter evaluation. Read `pass-<N>-analysis.md` and extract only the `## Argument For` and `## Argument Against` sections (header-based extraction — include everything under each header until the next `##` header). Do not include the full analysis, review, or counter-arguments — the Arbiter's evaluation already incorporates those.

5. `Synthesize all passes into a final hypothesis. The Arbiter evaluations contain the resolved/unresolved challenges and confidence assessments from each pass. The key evidence sections provide the core arguments. Be direct, honest about uncertainty, and actionable. Produce the full structured synthesis.`

**Task call:** Use `subagent_type: "general-purpose"`, `model: "sonnet"`, `max_turns: 15`. No web search needed.

---

## Integration With Keystone

### Triggering

**Explicit request** — "investigate adversarially", "run the engine on Q-TRJ-1", "stress-test this question".

**Claude Code suggests** — when a question has a clear thesis and scope. Suggestion only, not automatic.

### Outputs → Keystone Artifacts

The Synthesizer produces `synthesis.md`. Claude Code + human then decompose it conversationally:

1. Extract thesis points (one claim per point, per template)
2. Write the deep dive (adversarial process = research methodology section)
3. Resolve/update originating open question
4. Add new questions surfaced by the engine

Thesis points are earned through conversation, not auto-generated.

### Decomposition Guidelines

When decomposing synthesis into thesis points, preserve four layers:

1. **The claim.** One assertive sentence. What is true?
2. **The mechanism.** How and why is it true? The causal chain, not just the conclusion.
3. **The magnitude.** Specific numbers that make the claim concrete. If the synthesis quantifies $8.9T in daily FX exposure, that number belongs in the thesis point.
4. **The edge case.** The single most important "yes, but" that a reader needs alongside the claim.

Rules:
- Each thesis point should carry enough specificity that someone reading only THESIS.md could explain the claim to a colleague — with the mechanism, one key number, and one key caveat.
- Link to the deep dive for the full evidence base and extended analysis. The thesis point is the load-bearing extract, not a summary of the deep dive.
- If a synthesis section spans multiple failure categories, create one thesis point for the most consequential mode and note others as risks — or split into multiple points if they're independent.
- Flag any synthesis finding with no natural thesis point home. These become candidates for new thesis points or new open questions.

### Relationship to Research Progression

The adversarial engine is the challenge mechanism within layers 1 and 2 of the research progression (see CLAUDE.md "Research Progression"). It is not a research layer itself.

- **Layer 1 (Investigation):** Engine in investigate mode — per-question depth. Questions and investigation iterate until conviction emerges.
- **Layer 2 (Thesis):** Engine in review mode — per-thesis-point stress-test. Challenges may refine, supersede, or spawn new Layer 1 questions.
- **Layer 3 (Synthesis):** No adversarial engine involvement. One-directional extraction (see `SYNTHESIS.md`).
