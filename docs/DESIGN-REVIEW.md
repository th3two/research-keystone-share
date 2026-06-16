# DESIGN-REVIEW.md — Adversarial Design Review Protocol

Full protocol for adversarial design reviews of derived domain artifacts. Read this before triggering the workflow. Do not generate from memory.

---

## Overview

The adversarial research engine (ADVERSARIAL.md) debates truth claims about questions and thesis points. Design review solves a different problem: it evaluates design quality from multiple expert perspectives, finds issues, and resolves them.

The orchestrator is a thin dispatcher. All heavy work is delegated to isolated agent contexts. Agent outputs stay in agent contexts — only brief summaries return to the orchestrator.

```
Human -> Orchestrator (thin dispatcher — holds only manifest + summaries)
              |
              +-- Discovery Coordinator Agent
              |     +-- Discovery sub-agents (write files directly)
              +-- Triage Agent (reads discovery, writes issues)
              +-- Resolution Batch Agents (1 per 5 issues)
              |     +-- Solution/Comparator/Scrutiny sub-agents
              +-- Completion Audit Agent
```

### Relationship to ADVERSARIAL.md

The research adversarial engine and design review are siblings, not parent-child. They share principles (multi-agent isolation, file-based state, resumability) but have different architectures. The research engine debates a single question through sequential agents. Design review fans out across perspectives and sections in parallel, then resolves issues independently.

### Per-Derivation Configuration

The protocol is artifact-type-agnostic. Each artifact type provides a review config file at `templates/artifact-types/<type>/review-config.md` that defines: perspectives, section-perspective matrix, cross-section thread types, holistic lenses, severity criteria, and scrutiny lens matching rules.

Currently implemented: **system-design** (`templates/artifact-types/system-design/review-config.md`).

---

## Three Attack Levels

Each level is independently valuable. The user picks which to run.

### Section-Level

One agent per perspective-section pair (per the section-perspective matrix in review-config.md). Each agent reviews a single section from a single expert viewpoint. Finds local issues: missing content, unclear specs, quality bar failures.

### Cross-Section

Traces concerns that span multiple sections. Thread types are defined in review-config.md. Each thread type gets one agent that reads workflow-relevant portions of multiple sections. Finds integration issues: broken workflows, inconsistent data models, traceability gaps.

### Holistic

Evaluates the design as a whole. Lens definitions are in review-config.md. Each lens gets one agent with brief summaries of all sections. Finds systemic issues: architectural contradictions, build-readiness gaps, pattern conflicts.

---

## Perspectives

Perspectives are expert viewpoints. Each perspective has defined expertise and looks for specific categories of issues. Perspectives are loaded from the artifact type's review-config.md.

**Core perspectives** are always available. **Optional perspectives** are offered in the menu and included only when the user selects them.

The section-perspective matrix in review-config.md determines which perspectives review which sections at the section level. Cross-section and holistic levels use their own perspective assignments.

---

## Triggers and Menu

### Trigger

"review the design", "run a design review", or similar. Also supports direct targeting: "review ARCHITECTURE from the architect perspective" (runs a single section-level discovery agent).

### Direct Targeting

If the user names a specific section and/or perspective, skip the menu and run that single discovery agent. Present findings conversationally. Offer to expand into a full review afterward.

### Configuration

The review runs autonomously from trigger to completion. No confirmation prompts or menu interaction.

1. Read the artifact type from the domain's CLAUDE.md.
2. Load `templates/artifact-types/<type>/review-config.md`.
3. Check prerequisites (see below).
4. Check for in-progress reviews in `adversarial/reviews/`. If found, resume from last completed file (see Resumability).
5. Apply default config: all levels (section, cross-section, holistic), all core perspectives, all sections with content.
6. Optional perspectives are included only if named in the trigger — e.g., "review the design with security" adds the Security perspective.
7. Run Pre-Flight (see below).
8. Proceed directly to discovery.

### Prerequisites

- The domain is a derived domain (has COVERAGE.md and a parent).
- At least one section file has content (not just the template placeholder).
- The artifact type has a review-config.md.

If prerequisites fail, tell the user what's missing and stop.

### Pre-Flight Phase

Pre-flight verifies that permissions are configured and the review can run autonomously. Permissions should be set in the project's `.claude/settings.json` (from `research-keystone/templates/settings.template.json`) — this is a one-time project setup, not a per-session action.

**Pre-flight actions:**

1. **Create the review directory structure** (three parallel Bash calls — no brace expansion):
   ```
   mkdir -p adversarial/reviews/NNN/discovery
   mkdir -p adversarial/reviews/NNN/issues
   mkdir -p adversarial/reviews/NNN/resolutions
   ```

2. **Verify write permissions** — write a test file and delete it:
   ```
   Write: adversarial/reviews/NNN/discovery/_preflight_test.md -> "preflight"
   Bash: rm adversarial/reviews/NNN/discovery/_preflight_test.md
   ```
   If the Write fails, halt with: "Write permissions for adversarial/ are not configured. Copy research-keystone/templates/settings.template.json to .claude/settings.json and restart."

3. **Write the manifest** — from `templates/review/manifest.template.json`.

4. **Spawn a test agent** — a background agent that writes a test file and returns. Validates that sub-agents can write files. If this fails, halt with the same permissions message.

5. **Write `autonomous-log.md`** — log "Pre-flight complete. Autonomous run starting." followed by the sentinel footer `<!-- END AUTONOMOUS LOG -->` on the last line. All subsequent appends use this sentinel (see Tool Selection Rules).

**After pre-flight passes:**
- All directories exist
- Write permissions verified for both orchestrator and sub-agents
- The orchestrator proceeds without further user interaction

**Permission model:** Permissions are configured in `.claude/settings.json` (project-level, checked into git). The settings template at `research-keystone/templates/settings.template.json` includes all permissions needed for adversarial review agents: `Write(adversarial/**)`, `Edit(adversarial/**)`, `Edit(*.md)`. All sub-agents inherit these project-level permissions automatically.

---

## Tool Selection Rules

The review runs autonomously. To avoid shell safety heuristic prompts that require manual approval, all agents (orchestrator, coordinators, batch agents) MUST use dedicated tools instead of Bash for file operations. Shell safety heuristics fire on dangerous shell constructs regardless of the allowlist in `settings.json`.

### Mandatory tool mappings

| Operation | Use This | NOT This |
|-----------|----------|----------|
| Read any file | Read tool | `cat`, `head`, `tail` |
| Search file contents | Grep tool | `grep`, `rg`, bash for loops |
| Find files by pattern | Glob tool | `ls` with braces, `find` |
| Write a new file | Write tool | `cat > file << 'EOF'`, `echo >` |
| Modify existing file | Edit tool | `sed`, `awk`, heredoc append |
| Append to log file | Edit tool with sentinel anchor | `cat >> file << 'EOF'` |
| Update manifest JSON | Edit tool (small changes) or Read+Write (large changes) | `python3 -c "import json..."` |
| Create directories | `mkdir -p <single-path>` (no brace expansion) | `mkdir -p dir/{a,b,c}` |
| Count words | `wc -w <file>` | `python3 -c "..."` |
| Build sub-agent context | Agent tool `prompt` parameter | Write to /tmp file via heredoc |

### Shell constructs that MUST NOT appear in any Bash call

These trigger permission prompts regardless of allowlist settings:

- `$()` or backtick command substitution
- Heredocs (`<< 'EOF'`) containing `#` lines or quote characters
- Brace expansion (`{a,b,c}`, `{01..50}`)
- Multiline `python3 -c "..."` commands
- `for` loops with complex bodies
- Grep patterns with consecutive quote characters at word start

The only Bash commands the review needs are: `mkdir -p <single-path>` and `wc -w <file>`.

### Autonomous log append pattern

`autonomous-log.md` uses a sentinel footer: `<!-- END AUTONOMOUS LOG -->`. To append:

1. Edit tool: `old_string="<!-- END AUTONOMOUS LOG -->"`, `new_string="<new entry>\n\n<!-- END AUTONOMOUS LOG -->"`
2. If Edit fails (sentinel not found), fall back to Read + Write (read the file, append content, write the complete file back).

### Manifest update patterns

- **Phase/status changes:** Edit tool — `"phase": "discovery"` is globally unique, direct replacement.
- **Per-issue status (batches of 5):** Sequential Edit calls. Each matches `"id": "ISS-NNN"` plus surrounding context (id + title is unique per issue). Read the manifest first to know the exact JSON formatting.
- **Triage (adding full issue array):** Read the current manifest, construct updated JSON in context, Write the complete file back.
- **Fallback:** If any Edit fails on a manifest update, fall back to Read + Write for the complete file.

---

## Discovery Phase

### Dispatch

The orchestrator spawns a single **Discovery Coordinator Agent** and receives back a brief summary. The orchestrator does not read discovery files, build agent contexts, or extract outputs.

1. Update manifest status to `"running"`, phase to `"discovery"`.
2. Spawn the Discovery Coordinator Agent (see Agent Prompts below).
3. Receive summary: "N discovery files written. M failures."
4. Update manifest phase to `"triage"`.
5. Proceed to triage.

### Discovery Coordinator Agent Behavior

The Discovery Coordinator (spawned by the orchestrator) handles all discovery work:

1. **Read review config** from `templates/artifact-types/<type>/review-config.md`.
2. **Spawn section-level discovery agents** for each perspective-section pair in the matrix:
   - Check for existing output first (resumability). If `discovery/section-<section>-<perspective>.md` exists, skip.
   - If the perspective defines sub-agents for this section type (see review-config.md), spawn all sub-agents instead of a single agent.
   - Each agent writes its own discovery file directly using the Write tool (see agent prompts).
   - Each agent writes a `.done` sentinel file after completing its discovery file.
3. **Spawn cross-section discovery agents** for each thread type in review-config.md:
   - Check for existing output. If `discovery/cross-<thread-type>.md` exists, skip.
   - Each agent writes its own file and `.done` sentinel.
4. **Spawn holistic discovery agents** for each lens in review-config.md:
   - Check for existing output. If `discovery/holistic-<lens>.md` exists, skip.
   - Each agent writes its own file and `.done` sentinel.
5. **Validate all files exist.** For each expected discovery file, check that both the `.md` file and `.md.done` sentinel exist. Check that each file contains at least one `### ISS:` block (unless it's a perspective that may legitimately find no issues).
6. **Return summary** to orchestrator: file count, failure count, brief list of any skipped agents.

### Agent Failure Recovery

If a discovery sub-agent fails (error, timeout, empty output, or output that contains no ISS blocks when issues were expected):

1. **Retry once** with the same prompt and context. Log the retry in `autonomous-log.md`.
2. If retry fails, **skip the agent** and continue. Log the skip with the error message.
3. At review completion, report skipped agents in the summary so the user knows what coverage was missed.

A skipped discovery agent means that perspective-section pair has no coverage — acceptable for completing the run. The user can re-run targeted discovery later.

---

## Issue Model

### ID Format

`ISS-<NNN>` — sequential within a review. ISS-001, ISS-002, etc.

### Fields

| Field | Description |
|-------|-------------|
| Title | One-line description of the issue |
| Severity | critical, major, or minor (per review-config.md criteria) |
| Status | open -> investigating -> resolved-accepted / resolved-rejected / resolved-deferred |
| Flagged By | The perspective(s) that found it |
| Discovery Level | section, cross-section, or holistic |
| Section | Primary section file affected |
| What's Wrong | Description of the issue |
| Why It Matters | Impact if not addressed |
| Traceability | Related D-IDs, T-IDs, Q-IDs, quality.md requirements |
| Proposed Fix | Initial suggestion from discovery agent |
| Track | fast or full (assigned during triage) |
| Resolution | Details filled during resolution phase |

### Status Lifecycle

```
open -> investigating -> resolved-accepted   (fix applied)
                      -> resolved-rejected    (user decides not to fix)
                      -> resolved-deferred    (postponed, may create Q-)
```

### Severity Definitions

Loaded from review-config.md. Each artifact type defines its own severity criteria with type-specific examples.

---

## Triage

Triage is delegated to a **Triage Agent** — not orchestrator work. The orchestrator spawns the Triage Agent and receives back a structured summary.

### Dispatch

1. Spawn the Triage Agent (see Agent Prompts below).
2. Receive summary: "N issues triaged. X critical, Y major, Z minor. A fast-path, B full-resolution."
3. Update manifest phase to `"resolution"`.
4. Proceed to resolution.

### Triage Agent Behavior

The Triage Agent (spawned by the orchestrator) handles all triage work:

1. **Read all discovery outputs** in `discovery/`. If a file cannot be parsed (no ISS blocks found, corrupt markdown), log it as unparseable in `autonomous-log.md` and skip it. Do not fail the entire triage.
2. **Extract issues.** Each discovery agent outputs issues in a structured format (see agent prompts). Parse them into individual issues.
3. **Deduplicate.** Err on the side of keeping issues separate. Only merge when two issues describe the exact same problem with the exact same proposed fix targeting the exact same text. If two issues reference the same section but different aspects of the same concern, keep both as separate ISS entries. A duplicate that gets resolved twice is harmless. A merged-away issue that was actually distinct is a missed finding.
4. **Assign ISS-NNN IDs** sequentially.
5. **Assign severity** based on review-config.md criteria. The discovery agent proposes a severity; the triage agent validates it against the criteria.
6. **Classify resolution track:**
   - **Fast path:** Single perspective flagged it AND minor severity AND fix is localized to one section.
   - **Full resolution:** Multiple perspectives flagged it OR critical/major severity OR spans sections OR involves a genuine tradeoff.
7. **Write issue files** to `issues/ISS-<NNN>.md` using the issue template.
8. **Update manifest:** Add issue entries to the `issues` array.
9. **Log triage summary** to `autonomous-log.md`: issue count, severity breakdown, track breakdown, list of critical issues.
10. **Return structured summary** to orchestrator.

### Priority Sorting

Issues are sorted for resolution in this order:
1. Critical gaps (type: gap, journey-gap) — by number of perspectives that flagged it, descending
2. Critical quality — by number of perspectives, descending
3. Major gaps and decomposition — by number of perspectives, descending
4. Major quality — by number of perspectives, descending
5. Minor (all types) — by number of perspectives, descending

---

## Resolution Phase

### Dispatch

The orchestrator partitions issues into batches of 5 (in priority order) and spawns one **Resolution Batch Agent** per batch. Batches run sequentially — each batch agent gets its own fresh context.

1. Read manifest to get the sorted issue list.
2. Partition into batches of 5.
3. For each batch:
   a. Spawn a Resolution Batch Agent with the batch's issue IDs.
   b. Receive summary: "Batch N complete. Accepted: ISS-X, ISS-Y. Deferred: ISS-Z (reason)."
   c. Read manifest to confirm (belt and suspenders — do not trust the summary alone).
4. After all batches complete, proceed to Completion Audit.

### Resolution Batch Agent Behavior

Each Resolution Batch Agent (spawned by the orchestrator) processes its assigned issues:

For each issue in the batch:

1. **Read the issue file** from `issues/ISS-<NNN>.md`.
2. **Read the affected section file.**
3. **Route by track:**
   - Fast path: run Fast Path Resolution (below).
   - Full resolution: run Full Resolution (below).
4. **Update the issue file** with resolution status.
5. **Update `manifest.json`** with this issue's final status.
6. **Log the decision** to `autonomous-log.md`.

After all issues in the batch:

7. **Return structured summary** to orchestrator.

### Fast Path Resolution

Single Quick-Fix sub-agent per issue. The batch agent spawns it.

1. **Check for existing output.** If `resolutions/ISS-<NNN>-quickfix.md` exists, skip.
2. **Spawn Quick-Fix sub-agent** with the quick-fix prompt (see Agent Prompts). The sub-agent writes its output directly to `resolutions/ISS-<NNN>-quickfix.md`.
3. **Verify the file exists** using Glob.
4. **Read the quickfix file.** Apply the edit to the section file using the Edit tool.
5. **Update issue status** to `resolved-accepted`.

### Full Resolution

Five-agent process per issue: 3 solution agents -> comparator -> scrutiny. The batch agent spawns all sub-agents.

#### Step 1: Solution Agents (3 independent)

Three sub-agents independently propose solutions. No visibility into each other.

1. **Check for existing outputs.** If `resolutions/ISS-<NNN>-solution-<N>.md` exists, skip that agent.
2. **Spawn 3 sub-agents** with the solution prompt. Each gets a different approach directive. Each sub-agent writes its output directly to `resolutions/ISS-<NNN>-solution-{1,2,3}.md`.
3. **Verify all files exist** using Glob.

#### Step 2: Comparator

1. **Check for existing output.** If `resolutions/ISS-<NNN>-comparison.md` exists, skip.
2. **Spawn Comparator sub-agent** with the comparator prompt. The sub-agent writes its output directly to `resolutions/ISS-<NNN>-comparison.md`.
3. **Verify file exists.**

#### Step 3: Scrutiny

1. **Check for existing output.** If `resolutions/ISS-<NNN>-scrutiny.md` exists, skip.
2. **Determine scrutiny lens** using the matching rules in review-config.md.
3. **Spawn Scrutiny sub-agent** (opus) with the scrutiny prompt. The sub-agent writes its output directly to `resolutions/ISS-<NNN>-scrutiny.md`.
4. **Verify file exists.**
5. **Read scrutiny verdict.** Apply auto-decision rules (see below).

#### Step 3a: Simplification (conditional)

Runs only when Scrutiny returns a SIMPLIFY verdict. Maximum one extra agent run per issue.

1. **Check trigger.** Read the scrutiny file. If verdict is not SIMPLIFY, skip this step entirely.
2. **Check for existing output.** If `resolutions/ISS-<NNN>-simplified.md` exists, skip.
3. **Spawn Simplification Comparator sub-agent** with the simplification prompt. The sub-agent writes its output directly to `resolutions/ISS-<NNN>-simplified.md`.
4. **Verify file exists.**
5. **No second scrutiny pass.** The simplified version is auto-accepted (see Auto-Decision Rules).

#### Resolution Failure Recovery

If any resolution sub-agent fails:

- **Fast path quickfix fails:** Defer the issue. Do not apply anything. Log the failure reason.
- **Solution agent fails (1 of 3):** Proceed with the 2 that succeeded. The Comparator works with 2 solutions instead of 3.
- **Solution agents fail (2+ of 3):** Defer the issue. Log the failure reason.
- **Comparator fails:** Use the highest-quality solution directly (prefer the one that most directly addresses the root cause). Log the fallback.
- **Scrutiny fails:** Treat as APPROVE — the Comparator already validated the fix. Log the skip.
- **Simplification Comparator fails:** Use the Comparator's original recommendation (pre-simplification). Log the fallback.

All failures are logged to `autonomous-log.md` with the error message and which fallback was used.

#### Auto-Decision Rules

After all resolution steps complete for an issue, apply the fix automatically based on the scrutiny verdict. No user confirmation.

| Scrutiny Verdict | Auto-Decision | Action |
|---|---|---|
| Fast path (any quickfix) | Accept | Apply the quickfix |
| APPROVE | Accept | Apply the comparator's recommendation |
| APPROVE-WITH-CHANGES | Accept | Apply the recommendation with scrutiny's changes incorporated |
| SIMPLIFY | Accept | Run the Simplification Comparator, then apply the simplified version |
| REJECT | Defer | Do not apply. Log the rejection reason. |

For each issue, log the decision and reason to `autonomous-log.md`.

### Applying Accepted Fixes

The batch agent reads the resolution file (quickfix or scrutiny-approved recommendation) and applies the edit to the section file using the Edit tool.

1. **Apply the fix** to the affected section file(s).
2. **Update issue status** to `resolved-accepted` in the issue file and manifest.
3. **Do not commit.** File changes accumulate. The user commits after reviewing the completed review.

**Key invariant:** No section file edit happens unless the resolution file that authorizes it exists on disk. The resolution file is the authorization.

**Renumbering after decomposition.** When resolution decomposes a capability (e.g., splitting CAP-2 into three capabilities), the new capabilities receive the next available sequential IDs — not sub-letter suffixes. After all resolutions are applied, renumber all capabilities, functional constraints, and journeys sequentially if any gaps or sub-letters exist. Update all internal cross-references (Traces To, journey steps, FC references) in the same pass. Update COVERAGE.md if it references specific IDs.

### Deferred Issues

When an issue is auto-deferred (scrutiny REJECT):

1. **Update issue status** to `resolved-deferred` with the scrutiny rejection reason.
2. No file changes.
3. Log in `autonomous-log.md` with full context so the user can review post-hoc.

---

## Completion Audit

After all resolution batches complete, the orchestrator spawns a **Completion Audit Agent** to verify the review's integrity before writing the summary.

### Dispatch

```
loop:
  spawn Completion Audit Agent
  if PASS -> write summary, done
  if FAIL with fixable issues -> spawn Resolution Batch Agent for failed issues -> goto loop
  if FAIL with no progress possible -> halt, explain to user
```

### Completion Audit Agent Behavior

The Completion Audit Agent (spawned by the orchestrator) verifies:

1. **Read `manifest.json`** — get every issue and its status.
2. **For each `resolved-accepted` issue:** Verify the resolution file exists on disk with correct content:
   - Fast-path: `resolutions/ISS-<NNN>-quickfix.md` exists
   - Full-resolution: `resolutions/ISS-<NNN>-scrutiny.md` exists with APPROVE/APPROVE-WITH-CHANGES/SIMPLIFY verdict
   - If SIMPLIFY: `resolutions/ISS-<NNN>-simplified.md` also exists
3. **For each `resolved-deferred` issue:** Verify either a REJECT scrutiny file exists or a logged reason in `autonomous-log.md`.
4. **Check for orphaned issues:** Any issue still in `open` or `investigating` status that should have been resolved.
5. **Return verdict:**
   - `AUDIT PASS` — all checks passed
   - `AUDIT FAIL: {list of violations}` — with each violation specifying the issue ID and what's missing

### Halt Conditions

The orchestrator halts the review (does not loop) if:

- **Missing resolution files for accepted issues** — an accepted fix was logged but the authorizing file is not on disk. This indicates a protocol violation.
- **>30% unexplained deferrals** — more than 30% of issues were deferred without a REJECT scrutiny file or logged reason.
- **Zero full-resolution pipelines ran** — no issue went through the complete 3-solutions -> comparator -> scrutiny pipeline. The review has no quality validation.
- **No progress between audit loops** — a re-resolution batch completed but no additional issues were resolved.

On halt, the orchestrator writes the halt reason to `autonomous-log.md` and presents it to the user.

---

## Normalization Phase

After the completion audit passes, the orchestrator runs a normalization pass to correct editorial entropy — verbosity drift, duplication, content misplacement, and formatting inconsistency that accumulate during resolution edits.

### Dispatch — 3 Waves

Normalization uses 2 focused agents per file (not one multi-pass agent) to prevent attention decay. Each agent does one job well.

**Wave 1: Structural Normalization (parallel)**

For each section file modified during the review, spawn a **Structural Normalization Agent**. Each agent reads only its file + quality.md. No cross-file reading.
- Normalizes proportionality (similar items at similar length)
- Normalizes formatting (consistent markdown patterns)
- Writes the structurally-normalized file in place + a structural report

All Wave 1 agents run in parallel — they don't read each other's files.

**Wave 2: Cross-File Normalization (parallel, after Wave 1)**

After all Wave 1 agents complete, spawn a **Cross-File Normalization Agent** per modified file. Each reads its file + all other section files (read-only).
- Detects duplication across files (replaces secondary with cross-references)
- Checks content placement against quality.md boundaries (flags misplaced content for relocation)
- Writes the final normalized file in place + a cross-file report

All Wave 2 agents run in parallel — they read other files read-only, no write conflicts.

**Wave 3: Cross-File Consistency (single agent, after Wave 2)**

Spawn a single **Cross-File Consistency Agent** to verify integrity:
- All cross-references are valid
- Content relocations are applied to target files
- Terminology is consistent across all files
- No content was lost (word count check)

See `AGENT-DESIGN-REVIEW-NORMALIZATION.md` for all three agent prompts.

### Scope Guard

Normalization agents must NOT:
- Change the meaning of any design content
- Add new requirements, capabilities, or constraints
- Remove information (only relocate with references or trim redundant phrasing)
- Modify Mermaid diagrams
- Renumber IDs (CAP-N, FC-N, J-N, ISS-N)

The normalization pass is cosmetic and structural, not semantic. It addresses proportionality (similar items at similar length), duplication (cross-references instead of restated content), content placement (quality.md boundaries), and formatting (consistent markdown patterns).

### Output

Normalization reports written to `adversarial/reviews/<NNN>/normalization/` — one per file plus the cross-file consistency report. The normalized section files are written in place.

---

## File Structure

```
adversarial/reviews/<NNN>/
+-- manifest.json                          # Review state and config (only JSON file)
+-- discovery/
|   +-- section-BRIEF-pm-requirements.md   # PM sub-agent: Requirement Tracer
|   +-- section-BRIEF-pm-requirements.md.done  # Sentinel file
|   +-- section-BRIEF-pm-journey-*.md      # PM sub-agent: Journey Tracers (one per user type)
|   +-- section-BRIEF-pm-structural.md     # PM sub-agent: Structural Analyst
|   +-- section-BRIEF-pm-quality.md        # PM sub-agent: Quality Reviewer
|   +-- section-BRIEF-agent-builder.md     # Section-level: BRIEF from Agent Builder
|   +-- section-ARCHITECTURE-architect.md  # ...
|   +-- cross-workflow.md                  # Cross-section: Workflow Tracer
|   +-- cross-data-entity.md              # Cross-section: Data Entity Tracer
|   +-- cross-decision-chain.md           # Cross-section: Decision Chain Tracer
|   +-- holistic-architect.md             # Holistic: Architect lens
|   +-- holistic-agent-builder.md         # Holistic: Agent Builder lens
+-- issues/
|   +-- ISS-001.md                         # Individual issue files
|   +-- ISS-002.md
|   +-- ...
+-- resolutions/
|   +-- ISS-001-solution-1.md             # Full resolution: solution proposals
|   +-- ISS-001-solution-2.md
|   +-- ISS-001-solution-3.md
|   +-- ISS-001-comparison.md             # Comparator output
|   +-- ISS-001-scrutiny.md              # Scrutiny verdict
|   +-- ISS-001-simplified.md            # Simplification (only if SIMPLIFY verdict)
|   +-- ISS-002-quickfix.md              # Fast path: quick fix
|   +-- ...
+-- autonomous-log.md                      # Decision log (written throughout run)
+-- pending-learnings.md                   # Learning candidates for post-hoc review
+-- normalization/                         # Normalization phase outputs
|   +-- BRIEF-report.md                   # Per-file normalization reports
|   +-- CAPABILITIES-report.md
|   +-- ...-relocations.md                # Content flagged for cross-file moves
|   +-- consistency-report.md             # Cross-file consistency check
+-- summary.md                            # Written at review completion (after audit passes)
```

### File Format Discipline

Every file in the review directory must be clean, human-readable markdown. No JSON dumps, no JSONL transcripts, no tool-call metadata.

| Directory | Format | Content |
|-----------|--------|---------|
| `discovery/*.md` | Clean markdown | Structured review with ISS blocks, section strengths, overall assessment |
| `issues/ISS-*.md` | Clean markdown | Issue template with all fields filled |
| `resolutions/ISS-*-quickfix.md` | Clean markdown | Fix description, exact changes (before/after), quality check |
| `resolutions/ISS-*-solution-N.md` | Clean markdown | Approach, detailed solution, tradeoffs, quality verification |
| `resolutions/ISS-*-comparison.md` | Clean markdown | Solution summaries, convergence/divergence, evaluation matrix, recommendation |
| `resolutions/ISS-*-scrutiny.md` | Clean markdown | Verdict (APPROVE/REJECT/SIMPLIFY), assessment, required changes |
| `manifest.json` | JSON | The only JSON file in the review directory |
| `autonomous-log.md` | Clean markdown | Decision log, human-readable |

**Every agent prompt includes:** "Write clean markdown only. Do not write JSON, JSONL, raw tool output, or conversation transcripts. The file must be readable by a human opening it in a text editor."

### Manifest Schema

```json
{
  "review_id": "001",
  "artifact_type": "system-design",
  "domain": "sysdesign-agentic-thinking",
  "status": "initialized | running | discovery-complete | resolving | auditing | complete",
  "phase": "pre-flight | discovery | triage | resolution | audit | complete",
  "config": {
    "levels": ["section", "cross-section", "holistic"],
    "sections": ["BRIEF.md", "ARCHITECTURE.md", "STACK.md"],
    "perspectives": ["pm", "architect", "engineer", "agent-builder"]
  },
  "issues": [
    {
      "id": "ISS-001",
      "title": "Missing auth component",
      "severity": "critical",
      "status": "open",
      "track": "full",
      "section": "ARCHITECTURE.md",
      "flagged_by": ["architect", "security"],
      "batch": 1
    }
  ],
  "created_at": "ISO-8601 timestamp",
  "updated_at": "ISO-8601 timestamp"
}
```

---

## Resumability

Same principle as ADVERSARIAL.md: files on disk are authoritative, the manifest is advisory. On resume, the orchestrator reads the manifest and delegates the appropriate next action to the right agent.

### Resume Flow

1. Read `manifest.json` for config, phase, and issue list.
2. File-check to find actual state (which discovery/issue/resolution files exist).
3. If manifest state and file state disagree, trust files, repair manifest.
4. Delegate based on phase:

| Phase | Check | Next Action |
|-------|-------|-------------|
| Discovery | Scan `discovery/` for expected files per config | Spawn Discovery Coordinator for missing agents |
| Triage | Check if `issues/` directory has files | Spawn Triage Agent on discovery outputs |
| Resolution | Scan `resolutions/` for expected files per issue track | Spawn Resolution Batch for next unresolved batch |
| Resolution | Scrutiny file has SIMPLIFY verdict but no `-simplified.md` | Include in next Resolution Batch |
| Audit | Audit previously failed | Spawn Completion Audit Agent |
| Complete | Check for `summary.md` | If missing, write summary |

5. Resume automatically. No user confirmation needed — the review continues from where files indicate.

**Crash recovery.** If the run is interrupted (context exhaustion, session disconnect, rate limit), the next "review the design" or "continue the design review" trigger resumes from the last completed file. No work is lost.

---

## Agent Prompt Files

Agent prompts are stored in separate files, loaded by the dispatching agent — not the orchestrator. The orchestrator only loads AGENT-DESIGN-REVIEW-TRIAGE.md and AGENT-DESIGN-REVIEW-AUDIT.md (small files for directly-spawned agents).

| File | Loaded By | Contains |
|------|-----------|---------|
| `AGENT-DESIGN-REVIEW-DISCOVERY.md` | Discovery Coordinator Agent | Discovery Coordinator + Section Discovery + PM Sub-agents (Requirement Tracer, Journey Tracer, Structural Analyst, Quality Reviewer) + Cross-Section Discovery + Holistic Discovery |
| `AGENT-DESIGN-REVIEW-TRIAGE.md` | Orchestrator | Triage Agent |
| `AGENT-DESIGN-REVIEW-RESOLUTION.md` | Resolution Batch Agent | Resolution Batch + Quick-Fix + Solution + Comparator + Scrutiny + Simplification Comparator |
| `AGENT-DESIGN-REVIEW-AUDIT.md` | Orchestrator | Completion Audit Agent |
| `AGENT-DESIGN-REVIEW-NORMALIZATION.md` | Orchestrator | Normalization Agent (per-file) + Cross-File Consistency Agent |

All prompt files live in the same directory as this protocol file (`research-keystone/`).

Each prompt file contains: agent model, max_turns, system prompt text, context building instructions, and file-write instructions. Prompts are self-contained — an agent reading its prompt file has everything needed without reading this protocol file.

---

## Integration

### Coverage Re-Analysis

If any section files were modified during resolution, suggest "re-analyze coverage" after the review completes. Design changes may shift coverage status.

### Backpressure

If an issue is deferred because it requires upstream research, create a Q- in the parent domain's OPEN-QUESTIONS.md (or the sysdesign domain's own OPEN-QUESTIONS.md, depending on whether the gap is research or design). Tag with `source: [design-review, ISS-<NNN>]`.

### Design Learnings

All agent context blocks include design learnings from `research-keystone/templates/artifact-types/<type>/learnings.md` alongside quality.md. Learnings are section-structured — agents reviewing ARCHITECTURE.md receive the ARCHITECTURE.md and General sections of learnings.md. If the learnings file doesn't exist, agents receive quality.md only. Learnings accumulate through design review completion (primary source), user corrections during section work, and explicit "add a design learning" triggers.

### Build Pipeline Warning

If the user triggers "set up the build pipeline" and there is an in-progress review with unresolved critical or major issues, warn: "Design review has N unresolved critical/major issues. Set up build pipeline anyway, or resolve issues first?"

---

## Output Discipline

The orchestrator is a thin dispatcher. Its output is minimal:

**Silent housekeeping.** Manifest updates, directory creation, and agent spawning are internal. Do not narrate them.

**Agent dispatch logging.** Brief status line when each major agent completes:
- "Discovery complete: 28 files written, 0 failures."
- "Triage complete: 35 issues (12 critical, 23 major). 14 fast, 21 full."
- "Resolution batch 1 complete: 3 accepted, 1 deferred, 1 failed."
- "Audit: PASS."

**No mid-run presentation.** No conversational output during the run. Status lines only.

**Review completion.** Write summary.md, present brief completion stats. Point the user to autonomous-log.md for full details.

**Halt messages.** If audit fails with unfixable issues, present the halt reason clearly.

---

## Review Completion

After completion audit passes:

1. Update manifest status to `"complete"`, phase to `"complete"`.
2. Write `summary.md` from the summary template.
3. **Learning Extraction.** Scan accepted issues for learning candidates. For each accepted issue, apply the three quality tests:
   - **Recurrence** — Would this issue appear in a different design? If specific to one system, skip it.
   - **Actionable** — Can an agent apply the rule without human judgment? "Consider performance" fails. "Every event-driven component must specify its dead letter queue strategy" passes.
   - **Non-obvious** — Would a competent designer miss this? If quality.md already covers it, skip it.

   Write candidates to `pending-learnings.md` in the review directory. Do not apply to `learnings.md` — the user reviews and approves learnings post-hoc.

4. **Finalize autonomous log.** Write completion stats to `autonomous-log.md`: total issues, accepted count, deferred count, files modified, skipped agents (if any), duration.
5. Present a brief completion summary:
   ```
   Design review complete. 12 issues found, 8 accepted, 4 deferred.
   3 section files modified: ARCHITECTURE.md, SPEC.md, CROSS-CUTTING.md.
   2 learning candidates written to pending-learnings.md.
   Full decision log: adversarial/reviews/<NNN>/autonomous-log.md
   ```
6. Suggest next actions:
   - "Review the autonomous-log.md for deferred issues and auto-decisions"
   - "Approve pending learnings from pending-learnings.md"
   - "Re-analyze coverage" (if section files changed)
   - "Set up the build pipeline" (if all sections complete)
