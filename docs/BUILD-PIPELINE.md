# Build Pipeline Workflow

The terminal output of a system design derivation. This workflow feeds design sections directly into a work-item-based build system. Design sections remain the single source of truth. Work items are self-contained build orders — no intermediate document that can drift.

**Reference implementation:** Gas City (orchestrator) + Beads (work-item tracker). The principles apply to any work-item-based orchestration system.

Must be run from within a sysdesign derived domain.

---

## Prerequisites

All four must pass before pipeline setup begins.

1. **All six section files exist and have content beyond templates.**
2. **No gap sections in COVERAGE.md.** Every section must be `full` or `partial`.
3. **No stale sections in COVERAGE.md.**
4. **Each section passes its quality test.**

Present results as a table before proceeding.

---

## Core Principles

### Single Source of Truth

Design sections (BRIEF.md through SPEC.md) are the only place where design decisions live. Work items reference design by ID (CAP-N, D-PREFIX-N) but never duplicate design content. When design changes, work items are updated from the source — there is no intermediate representation that can drift.

### Self-Contained Work Items

Each work item is a complete build order. The building agent reads only the work item — no design section access needed. All implementation detail (what to build, how to build it, how to verify it, what it consumes and produces) is in the work item itself.

**Tags trace UP** to design (for traceability and impact analysis).
**Contents trace DOWN** to implementation (for the builder).

### Vertical Decomposition

Work items are split by domain boundary, not by technical layer. Each work item delivers a testable vertical slice: data model + business logic + API/UI + tests.

### Human Gates Where Judgment Is Needed

Some work items need human acceptance before they can close. Visual/UX work, phase-level acceptance, and architectural decisions that require human judgment are gated. Everything else closes autonomously when tests pass.

---

## Work Item Content Standards

Every work item must contain enough detail for a building agent to execute without reading design sections or asking questions.

### Required Fields

| Field | Purpose | Content |
|-------|---------|---------|
| Title | One-sentence scope | What this work item delivers |
| Type | Categorization | feature, task, bug, spike |
| Priority | Build ordering | P0 (urgent) through P3 (lowest) |
| Tags | Traceability (UP to design) | CAP-N, D-PREFIX-N, phase-N, human-review, ux-design, phase-gate |
| Description | What to build | Concrete, implementation-specific. Not abstract capabilities. |
| Design notes | How to build it | Patterns, conventions, gotchas, relevant code references |
| Acceptance criteria | How to verify | Testable assertions — the builder's "done" signal |
| Inputs | Starting point | What already exists: tables, packages, types, endpoints |
| Outputs | What this produces | What other work items will consume |
| Dependencies | Build order | Which work items must complete first |

### Content Quality Rules

- **Description** reads like implementation instructions, not design intent. "Implement a state machine with transitions: draft → validated → internal → pilot → GA → retired" not "Implement the discipline versioning capability (CAP-3)."
- **Design notes** reference specific code patterns from STACK.md and CROSS-CUTTING.md, translated into concrete guidance. "Use the DomainError pattern (sentinel errors, middleware translation)" not "Follow error handling conventions."
- **Acceptance criteria** are runnable assertions. "Illegal transitions return 409 with DomainError body" not "Error handling works correctly."
- **Inputs and Outputs** name specific artifacts. "discipline_versions table with columns: id UUID PK, state TEXT" not "the discipline data model."

---

## Decomposition Rules

The orchestrator coordinator (e.g., Gas City Mayor, or equivalent coordinator) decomposes design sections into work items following these rules.

### Split by Domain Boundary

- ✓ Vertical: "Discipline version state machine" (migration + service + handler + tests)
- ✗ Horizontal: "Create all database migrations" (touches everything, no testable outcome per item)

### Size Checks

- More than 5 acceptance criteria → probably split
- Touches more than 2 packages/modules → probably split
- Can't describe in one sentence → probably split
- Smaller than "create a type and its tests" → probably merge with parent

### Dependency Checks

- If B can't be tested until A is merged → A blocks B (hard dependency)
- If B can be tested with a stub/fixture → no hard dependency, describe the expected interface in B's inputs
- Circular dependencies → decomposition is wrong, re-split

### Phase Structure

Work items are grouped into phases (convoys/epics). Each phase delivers a coherent set of capabilities. Phase 1 is always foundation: scaffold, data layer, conventions, design system (if UX present). Subsequent phases follow capability dependency order from CAPABILITIES.md.

Within a phase, work items have their own dependency graph. Between phases, the phase gate (see Testing Gates below) controls progression.

---

## Work Item Planning Process

How the coordinator produces work item breakdowns. The decomposition rules above define what good work items look like. This section defines how to arrive at them.

### Planning Scope

Scale planning effort to the scope of work:

| Scope | Planning Approach |
|-------|------------------|
| Full phase (5+ capabilities, 10+ expected work items) | Full process: competing decompositions → synthesis → refinement → polishing → human review |
| Feature addition (1-3 capabilities) | Standard: coordinator decomposes directly, 1 refinement round, human reviews |
| Bug fix / small change (1-3 work items) | Lightweight: coordinator creates work items directly, human reviews |

The full process is described below. Standard and lightweight approaches follow the same content standards and decomposition rules — they just skip the multi-agent steps.

### Plan-Build-Learn Cycle

**Plan one phase at a time.** Never plan phases ahead of the current build.

```
Phase N: Plan → Build → Learn
  ↓
  Update design sections from learnings (if needed)
  Run impact sweep (if design changed)
  ↓
Phase N+1: Plan → Build → Learn
  ↓
  ...
```

Why:
- Building Phase N teaches you things that affect Phase N+1's design
- Design sections evolve during implementation — planning from stale design produces stale work items
- One phase's worth of work items fits in LLM context with full quality; all phases don't
- If the planning process produces poor work items, the damage is contained to one phase

**Interface forward-check:** During Phase N planning, do a lightweight check against Phase N+1. Not full decomposition — just verify that Phase N's planned outputs (tables, APIs, types) will feed Phase N+1's expected inputs (from the phase plan). Flag gaps before building, not after.

### Full Planning Process (Phase-Level)

Four phases. The first three are automated by the coordinator. The fourth is a human gate.

#### Workflow Execution Requirements

**Orchestrator-native execution:** Phase-level planning must run through the orchestrator's configured workflow artifact (formula, pipeline, template, etc.). A planning run is invalid if the coordinator substitutes direct reasoning, internal alternate delegation, or manual approximation for the configured workflow. The coordinator invokes its installed planning workflow; it does not improvise the steps.

**Run identity:** Each planning run must have a durable root identifier (run ID) that links all child legs (decomposition, synthesis, refinement, polishing). The root identifier must be readable by the coordinator after all worker sessions end.

**Assignment delivery:** Creating a work item, task, or routing intent for a planning leg is not sufficient. The orchestrator must confirm that a fresh worker session is active and has acknowledged the assignment before counting the leg as started. A leg that was created but never delivered to a worker does not count as executed.

**Workspace-scoped source access:** If a planning model runs inside a constrained workspace or sandbox and the assignment references absolute source-doc paths outside that workspace, the coordinator must stage or mirror those source docs into an agent-readable input bundle, or inline the source contents into the dispatched execution path. Passing unreachable absolute paths alone is not a valid assignment delivery for that model.

**Helper workflow contracts:** If the orchestrator uses reusable helper workflows (e.g., a generic review or decomposition formula), the parent planning workflow must populate the helper's assignment metadata completely. Required metadata includes: coordinator identity, stable run ID, planning phase/stage, leg identity/purpose, and source artifact locations. The coordinator must not assume helpers can infer these implicitly.

**No recursive delegation:** Planning subagents (decomposition, refinement, polishing workers) must not recursively delegate their assignment to further subagents unless that delegation path is explicitly supported by the orchestrator runtime. A planning leg assigned to a worker must be executed by that worker, not re-dispatched.

**No redundant session priming:** Planner prompts must not instruct agents to self-prime, self-check hooks, or run startup routines on session start if the orchestrator already handles these via session hooks or agent lifecycle management. Redundant priming can create tool-call instability and interfere with assignment delivery. Defer to the orchestrator's native session initialization.

**Deterministic provider fallbacks:** If a specific planner provider is known to behave unreliably with interactive continuation nudges for review legs, the orchestrator should prefer a deterministic one-shot execution path for that provider, as long as the run still records the same provenance artifacts: assignment bead, wrapper bead, durable notes, completion signal, and final status.

**Canonical command set:** Planner prompts must use only the orchestrator's declared work ledger commands. If the orchestrator specifies a command family (e.g., `bd show`, `bd update`, `bd close`), planner prompts must not use deprecated, assumed, or alternative command forms. The orchestrator declares its canonical command set during setup (see Orchestrator Integration); planner prompts must reference that set exactly.

**Parallel leg reconciliation:** For any parallel planning stage (e.g., competing decompositions), leg completion alone is not sufficient. After all dispatched legs settle, the workflow must:

1. Inspect each leg's result for durable output
2. Reconcile each leg back into the parent stage — mark it as completed (durable output exists), skipped, or failed
3. Close the parent stage once all legs are reconciled
4. Advance the planning run's stage metadata to the next workflow step

A leg that closes with durable output counts as completed. A leg that closes without durable output must be explicitly reconciled as skipped or failed — it must not silently strand the workflow. A planning run is incomplete if legs settle but reconciliation has not happened. The workflow must not remain blocked on open intermediate objects after their children have already closed.

**Provider anomaly handling:** If a planning agent emits structurally usable output but exits with an error status (non-zero exit, provider timeout with partial response, etc.), preserve the usable output as the durable leg result and record the exit anomaly separately. Do not discard usable planning output solely because the provider process returned an error status. Treat "usable output + error exit" as a recoverable anomaly, not an automatic leg failure. Retain execution logs for provider-side debugging.

**Workflow provenance:** A valid planning run must produce durable evidence that the workflow executed correctly. The coordinator must retain:
- Workflow root/run identifier
- Decomposition leg outputs (from each competing agent)
- Synthesis output (merged breakdown + disagreement log)
- Refinement round records (issues found, changes made, per round)
- Polishing round records (issues found, changes made, per round)
- Per-agent status: which agents/models were attempted, which completed, which were skipped or unavailable
- Current run status and stage

Provenance must be readable by the coordinator after worker sessions end.

**Fail-closed behaviour:** The coordinator must fail closed on incomplete evidence:
- If a required workflow stage did not run → planning run is incomplete
- If a planning leg was created but not delivered to a worker → does not count as executed
- If provenance is missing for any required stage → planning run is incomplete
- The coordinator must not present a final plan as complete unless all required stages finished with evidence
- If the run is incomplete, the coordinator reports what ran, what didn't, and why — the human decides whether to accept a partial run or re-run

**Bounded wait before failure:** Fail-closed does not mean fail-fast. After dispatching planning legs, the coordinator must allow a bounded settle window for worker completion and perform at least one final reconciliation pass against wrapper bead status, durable notes, and completion mail before marking the stage incomplete. A leg that is still open immediately after dispatch or after a single wait cycle must not be classified as failed prematurely.

#### Planning Phase 1: Competing Decompositions

2-3 agents independently produce a proposed breakdown from the same inputs. Each agent works in a **fresh, isolated context** with no knowledge of others' proposals. The orchestrator must verify that a fresh worker session is actually active and has acknowledged the assignment before counting the leg as started.

**Input (identical to all agents):**
- Design sections relevant to the target phase (read directly, not summarised)
- Phase plan entry (capabilities, journeys, migrations for this phase)
- Decomposition rules and work item content standards from this document
- What already exists in the codebase (for phases after Phase 1)

**Output (from each agent):**
- Proposed work item list (titles, scopes, types)
- Dependency graph
- Brief rationale for key decomposition choices (why split here, why group there)

Each agent should use a **different prompt emphasis** to maximise diversity:
- Agent A: Optimise for minimal dependencies and maximum parallelism
- Agent B: Optimise for self-contained testability of each work item
- Agent C: Optimise for smallest possible work items with clear interfaces

The diversity of approaches surfaces blind spots. One agent might split auth into 3 items where another uses 2. One might spot a cross-cutting dependency another misses.

#### Planning Phase 2: Synthesis + Refinement

One agent receives all competing proposals and synthesises the best of each.

**Synthesis step:**
- Receive all competing proposals side by side
- For each area: which proposal had the best scope, granularity, and dependencies?
- Produce a merged breakdown taking the strongest choices from each
- Log a disagreement summary: where proposals diverged and which approach won, with rationale
- Run initial coverage check: every capability in the phase plan has work items, every work item traces to at least one capability

**Refinement rounds (2-3, each in a fresh context):**
Each round receives the current synthesised plan plus the design sections (for ground-truth checking) and the prompt:

> "Review this work item breakdown against the design sections. Find: missing work items, wrong dependencies, items too big or too small, missing acceptance criteria, gaps in coverage, interface mismatches between items. Assume you have missed at least 20 issues — be exhaustive."

The "assume you have missed at least 20" forcing technique prevents premature declaration of completeness. Models typically stop finding issues after ~20 unless pushed.

Each round in a **fresh context** prevents anchoring on prior output. The orchestrator must confirm a fresh worker session is active for each round — merely queuing the round is not sufficient. Integrate improvements after each round.

**Convergence:** Stop when a round finds fewer than 5 substantive issues (sizing, dependency, or coverage changes — not just wording tweaks).

#### Planning Phase 3: Content Generation + Polishing

From the stable breakdown, generate **full internal work item bodies**. Every work item must be builder-ready before human review. This is not optional — planning is not complete until full bodies exist and have been through polishing.

**Content generation:**
- For each work item, read the actual design sections it implements (not summaries)
- Write the complete body: description, design notes, acceptance criteria, inputs, outputs per the content standards
- Embed all context — a builder should never need to read design sections
- Full bodies are required for comparison, refinement, builder-readiness checks, and quality review in polishing rounds

**Polishing rounds (2-3, automated):**

Per work item:
- Is it self-contained? Could a builder implement without reading design sections?
- Are acceptance criteria testable assertions, not vague descriptions?
- Do inputs and outputs name specific artifacts (table columns, Go types, endpoint paths)?
- Does sizing comply with decomposition rules?
- Does the body include all required fields from the Work Item Content Standards?

Across all work items:
- Forward coverage: every capability in the phase plan has at least one work item
- Reverse coverage: every work item traces to at least one capability (via tags)
- Duplicates: any work items covering the same scope?
- Dependencies: any missing? Any circular?
- Interface consistency: if item A's outputs feed item B, do B's inputs match A's outputs?
- Phase structure: UX items before UI build items, E2E item at end, gate item at end

Stop at convergence (polishing round finds <3 issues).

**Completion criteria:** A planning run is not complete until every work item has a full, polished, builder-ready body containing all required fields. Work items without complete bodies must not proceed to human review.

#### Planning Phase 4: Human Review

The human review package is a **summary** of the planning output. It does not need to include the full internal work item bodies — those exist internally and are available on request. The summary presents:

- Full work item list with titles, types, tags, dependencies
- Dependency graph
- Coverage summary (capabilities → work items)
- Disagreement log from synthesis (where competing proposals diverged)
- Any open questions or ambiguities the planning process couldn't resolve

The human reviews, adjusts, or requests changes. The human may request full bodies for specific work items to verify quality. **Only after human approval does the coordinator create work items in the system.**

---

## Traceability

### Forward Traceability (Work Item → Design)

Work item tags contain design references: CAP-N, D-PREFIX-N. These exist for impact analysis and coverage tracking. Building agents ignore tags — they read only the content fields.

### Reverse Traceability (Design → Work Items)

A traceability file (TRACEABILITY.md) provides the reverse index. It is **auto-generated** from work item metadata, never hand-maintained.

Indexed by design concept, it shows:
- Which work items implement each capability and decision
- Status of each work item (open, in_progress, closed)
- Progress per capability (e.g., 2/4 done)
- Uncovered capabilities (no work items assigned)

The coordinator regenerates TRACEABILITY.md after any work item state change as a standing instruction.

### Traceability Format

```markdown
## CAP-N: {{capability name}}
  Status: X/Y done
  Work items:
    {{id}}  {{title}}  {{status}}  ({{phase}})
    {{id}}  {{title}}  {{status}}  ({{phase}})
  Produces: {{interfaces this capability's work items output}}
  Consumes: {{interfaces this capability's work items require}}

## D-PREFIX-N: {{decision name}}
  Status: X/Y done
  Work items:
    {{id}}  {{title}}  {{status}}  ({{phase}})

## Uncovered
  CAP-N: {{capability name}} — no work items assigned
```

---

## Change Management

This is the critical section. Design changes during implementation are expected, not exceptional. The system must handle them without losing coherence or accumulating cruft.

### Change Scenarios

**Scenario 1: Design change, no work items started yet**
Trivial. Regenerate affected work items from updated design sections. No waste.

**Scenario 2: Design change affects existing work items**
This is the common case. Handled by an impact sweep (see below).

**Scenario 3: New capabilities added to design**
New work items need creating. The uncovered section of TRACEABILITY.md identifies the gap. The coordinator generates new work items for the new capabilities and inserts them into the appropriate phase.

**Scenario 4: Capabilities removed or merged in design**
Work items implementing removed capabilities need archiving. Open/unstarted work items are closed with reason "design removed." In-progress work items are flagged for human decision (may have partial value). Closed work items may need rework work items to remove built code.

**Scenario 5: Design change affects interfaces between work items**
Cross-cutting change. The impact sweep identifies all work items whose Inputs or Outputs reference the changed interface. Consumers and producers are both flagged.

**Scenario 6: Design change requires phase restructuring**
Rare but possible. If capabilities move between phases or new phases are needed, the coordinator proposes a restructured phase plan to the human for approval before modifying work items.

### Impact Sweep Process

Triggered manually by human instruction (not automated). The human decides when a design change is significant enough to warrant a sweep.

**Step 0: Determine sweep range**
Read the most recent impact log entry (`IL-{PREFIX}-NNN.md` with the highest number) and take its `design_diff` `to_commit` as the starting point for this sweep. If no impact log entries exist (or only the baseline marker IL-{PREFIX}-000 exists), use the baseline commit recorded during pipeline setup. If no baseline exists, ask the human for a starting commit.

The human can also override the range explicitly: "sweep since commit X" or "sweep since the last sweep" (which uses the automatic range).

**Step 1: Identify what changed**
The coordinator reads the git diff of design section files from the starting commit (Step 0) to the current HEAD. Extracts: which capabilities changed (CAP-N), which decisions changed (D-PREFIX-N), what the nature of each change is (modified, added, removed).

**Step 2: Map to affected work items**
Using TRACEABILITY.md, the coordinator identifies every work item tagged with affected capabilities or decisions.

**Step 3: Classify impact by work item status**

| Work Item Status | Action |
|-----------------|--------|
| Open (not started) | Coordinator rewrites work item content from current design. No human decision needed. |
| In progress | Coordinator flags to human with a summary of what changed and how it affects the work. Human decides: continue (change is minor), pause and update (change affects current work), or restart (fundamental rework). |
| Closed (built) | Coordinator assesses whether the change affects the built output. If yes, creates a rework work item (type: bug or task) referencing the original. If no, no action. Human confirms rework assessment. |

**Step 4: Handle interface changes**
If the change affects interfaces between work items (one item's Outputs changed, affecting another's Inputs), all consumers are flagged regardless of status. Interface changes are inherently cross-cutting.

**Step 5: Update traceability**
After all work item updates, regenerate TRACEABILITY.md.

**Step 6: Persist impact log**
Save the impact report as a frozen record in the **build repository** at `build-pipeline/impact-log/IL-{PREFIX}-{NNN}.md`. Sequential numbering. The coordinator creates the `impact-log/` directory on first sweep if it doesn't exist. Impact logs live in the build repo (alongside the work items they describe), not in the design repo — they are build-time artifacts, not design artifacts.

The impact log is frozen after creation, with one exception: the Decisions section is filled once after the human reviews and decides. After that, the log is never modified.

Human reviews the report, decides on flagged items, coordinator records decisions in the log, then executes. The sweep is complete.

### Impact Log Format

Each sweep produces a frozen impact log entry:

```markdown
---
id: IL-{PREFIX}-{NNN}
date: {{YYYY-MM-DD}}
design_diff: {{from_commit}}..{{to_commit}}
---

# Impact Log IL-{PREFIX}-{NNN}

## Trigger
- {{file}}: {{what changed}}
- {{file}}: {{what changed}}

## Capabilities Affected
- CAP-N: {{brief description of change}}

## Decisions Affected
- D-PREFIX-N: {{if any}}

## Work Items Affected

### Rewritten (open, not started)
  {{id}}  {{title}}  (Phase N)

### Flagged (in progress — needs human decision)
  {{id}}  {{title}}  (Phase N) — {{what changed and how it affects this work}}

### Rework Assessment (closed)
  {{id}}  {{title}}  (Phase N) — {{rework needed: yes/no, reason}}

### Interface Impacts
  {{output changed}} → consumers: {{list}}

## New Work Items Needed
  CAP-N — {{reason, no work items exist}}

## Work Items Archived
  {{id}}  {{title}} — {{reason}}

## Decisions
  {{what the human decided for each flagged item — filled after review}}
```

### Baseline Marker (IL-{PREFIX}-000)

Created during pipeline setup (Step 8). Establishes the starting commit for the first real sweep. No impact content — just a marker.

```markdown
---
id: IL-{PREFIX}-000
date: {{YYYY-MM-DD}}
design_diff: baseline
design_commit: {{current design repo HEAD commit}}
---

# Impact Log IL-{PREFIX}-000

Baseline marker — pipeline setup. Design repo commit at setup: {{commit}}.
No work items exist. First sweep will diff from this commit.
```

---

## Design Backpressure During Build

Change Management (above) handles design→build propagation. This section handles the reverse: build→design. During build, implementation decisions are made that the design sections don't cover or that diverge from what the design describes. These decisions must flow back to the design to prevent drift.

### Severity Classification

| Severity | Example | Action |
|----------|---------|--------|
| Minor | Convention, naming, status code difference | Log in design decision log. Back-port at phase gate. |
| Moderate | New field, new event type, interface change affecting other beads | Log in design decision log. Update affected open beads in current phase immediately. Back-port at phase gate (or sooner if next phase planning is imminent). |
| Major | New capability, architecture change, phase restructuring | Stop. Escalate to human. This is formal design work, not a build-time decision. |

The coordinator classifies severity by asking: "Does this affect only the current bead (minor), other beads in this or next phase (moderate), or the system fundamentally (major)?"

### Design Decision Log

The coordinator maintains a design decision log in the build repository. Standing instruction: **when implementation diverges from what the design sections describe, or a decision is made that the design doesn't cover, log it.**

Location: `build-pipeline/design-decisions-log.md` in the build repository.

Format:

```markdown
## Phase {{N}} — {{Active|Complete}}

### DDL-{{NNN}} | {{Minor|Moderate}} | {{YYYY-MM-DD}} | bead {{id}}
{{What changed and why.}}
Affects: {{design section}} § {{specific section}}
Back-ported: {{pending | BP-PREFIX-NNN, YYYY-MM-DD}}
```

Entries accumulate during the phase. The `Back-ported` field is updated when the decision is processed by the design agent.

### Phase Gate Back-Port

At each phase gate (see Testing Gates § Layer 3), the gate work item's review checklist includes:

> "Review design decision log. Carry accumulated decisions to the design context for back-port."

The human opens a session in the design repository and triggers the back-port process:

> "Back-port build decisions from Phase N. Here is the design decision log: [paste or provide path]"

The design agent reads the decisions, updates the affected design sections, and produces a frozen back-port set.

### Back-Port Set Format

Back-port sets live in the design repository at `backport-sets/BP-{PREFIX}-{NNN}.md`. Sequential numbering. Frozen after creation.

```markdown
---
id: BP-{PREFIX}-{NNN}
date: {{YYYY-MM-DD}}
phase: {{N}}
decisions: [DDL-NNN, DDL-NNN, ...]
---

# Back-Port Set BP-{PREFIX}-{NNN}

## Source
Design decisions from Phase {{N}} build (design-decisions-log.md, entries DDL-{{from}} through DDL-{{to}}).

## Design Section Updates

### {{section file}}
- § {{subsection}}: {{what changed}} (DDL-NNN)
- § {{subsection}}: {{what changed}} (DDL-NNN)

### {{section file}}
- § {{subsection}}: {{what changed}} (DDL-NNN)
```

### Lineage

The full chain from build decision to design update to work item update:

```
Build: bead discovers divergence → DDL-NNN in design-decisions-log.md
  ↓ (human carries at phase gate)
Design: BP-PREFIX-NNN updates design sections
  ↓ (if future phases affected)
Build: impact sweep IL-PREFIX-NNN updates affected beads
```

### Urgent Back-Ports

For moderate decisions that affect the next phase's planning (not just open beads in the current phase), don't wait for the phase gate. The human can trigger a back-port at any time. The design decision log entry is still created first — the back-port set references it.

---

## UX Design Integration

Applies to any project with a user interface. Design work is interactive (human + coordinator), not autonomous.

### Phase 1: Design System (Foundation)

A design system work item in the foundation phase. Interactive — the coordinator and human work together using design tools (e.g., pencil.dev MCP tools).

**Output:**
- Design system files (e.g., .pen files) — visual source of truth
- Base component library (coded components implementing the design system)
- Design tokens exported to code (CSS variables, Tailwind config, etc.)

**Convention:** When a project has UX, design files live in the build repository alongside code:
```
src/
  design/
    system.pen              ← design system
    {{feature}}/
      {{flow}}.pen          ← per-feature designs
  features/
    {{feature}}/
      Component.tsx         ← implementation
```

Tagged `human-review`. Blocks all subsequent UI work items but not backend work items.

### Phase 2: Per-Feature UX Design

Each feature with UI gets design work scoped to **one user flow** (not one screen, not one whole feature). Design and build alternate in vertical pairs with learning loops:

```
UX work item: flow A (interactive, human + coordinator)
  → Build work item: flow A (autonomous, depends on UX)
    → UX work item: flow B (interactive, depends on previous BUILD — learn from seeing it)
      → Build work item: flow B (autonomous, depends on UX)
```

Each UX work item depends on the previous build work item. Seeing the built result informs the next design.

### UX Work Item Contents

```
Title: UX: {{flow name}}
Type: task
Tags: {{CAP-N}}, {{phase}}, ux-design, human-review

Description:
  Screens needed, user flows, constraints, responsive requirements.

Design notes:
  Reference the design system. Use design tools interactively.

Outputs:
  - Design files for each screen in this flow
  - Component breakdown (base components used, new components needed)
  - Interaction notes (hover, error, loading, empty states)
```

### From UX to Build

The coordinator translates UX work item output into concrete implementation instructions in the build work item. The building agent never opens design files or interprets visual design — it gets specific layout, component, and behaviour instructions in the description and design notes fields.

### Formulaic Screens

Standard patterns (CRUD tables, settings pages, simple data display) skip the UX step. The build work item references the design system directly and describes the layout in its content. Reserve interactive UX work for novel interaction patterns, user flows with decisions, or visual composition beyond the design system.

---

## Testing Gates

Four layers, from narrow to broad.

### Layer 1: Work-Item Level (Automated)

Each work item includes tests as part of its acceptance criteria. The building agent writes and runs tests before pushing. CI validates on the pull request.

- Unit tests for business logic
- Integration tests for storage and external service interactions
- CI pipeline: lint → unit → integration → build

This layer is fully autonomous. If CI fails, the builder fixes it.

### Layer 2: Journey Level (Automated, Dedicated Work Item)

An E2E work item at the end of each phase, depending on all feature work items in that phase. The building agent writes end-to-end tests (e.g., Playwright) covering the full user journey for the phase.

```
Phase: {{name}}
  {{feature work items...}}
  E2E: {{journey name}}  (depends on all feature work items above)
```

One E2E work item per journey per phase. Autonomous — tests pass or they don't.

### Layer 3: Phase Acceptance (Human Gate)

A gate work item at the end of each phase, depending on the E2E work item. Tagged `human-review` + `phase-gate`.

The human walks through the journey manually, checks edge cases, verifies design consistency, and either approves or files issues.

```
Phase: {{name}}
  {{feature work items...}}
  E2E: {{journey name}}
  GATE: {{phase}} acceptance  (depends on E2E, human-review + phase-gate)
```

The gate work item's review checklist should include:
- Walk through the journey manually
- Check error states, edge cases, design consistency
- Review design decision log — carry accumulated decisions to design context for back-port

Accept → next phase's work items unblock. Reject → issues filed as bug work items in current phase, gate stays open.

### Layer 4: Regression (Automated, CI — No Work Item)

The full E2E suite runs on every pull request as it grows. No dedicated work item — CI configuration from the foundation phase handles this. Catches regressions across phases automatically.

---

## Human-Review Gate Convention

Work items tagged `human-review` cannot be closed by building agents. The builder pushes a pull request and leaves the work item open. The coordinator notifies the human.

- **Accept:** Human (or coordinator on human instruction) closes the work item, merges the PR, unblocks dependents.
- **Reject:** Human adds feedback (comment on the work item or PR). Coordinator reassigns to builder with feedback. Builder iterates on the same work item. Same work item throughout — the comment thread becomes the review history.

### Which Work Items Get Human-Review

| Work Item Type | Human-Review? | Why |
|---------------|--------------|-----|
| UX design | Always | Visual/interaction decisions need human judgment |
| UI build | Always | Visual output needs human verification |
| Phase gate | Always | Phase progression is a human decision |
| Backend build | Rarely | Tests are the acceptance gate |
| E2E test | No | Automated — tests pass or fail |
| Infrastructure/CI | Sometimes | If it affects shared systems |

---

## Coordinator Protocol

The orchestrator's coordinator (e.g., Gas City Mayor, or equivalent coordinator) needs standing instructions covering the full pipeline. These are provided via a **Coordinator Context Document** — a template-based file handed to the coordinator at project start.

See `templates/artifact-types/system-design/coordinator-context.template.md` for the template.

The coordinator context document provides project-specific information (design section locations, phase plan, repo structure, technology notes). The coordinator reads **this file** (BUILD-PIPELINE.md) for all process rules, conventions, and standards. **Do not duplicate process content in the coordinator context document.**

**Critical rule: Read, don't paraphrase.** When generating work items, always read the actual design sections for details (table schemas, repo layout, API contracts, etc.). Never rely on summaries in the project context document or your own memory of the design. The project context document provides pointers and project-specific context — the design sections are the source of truth for implementation details. Paraphrasing risks introducing discrepancies.

The coordinator's responsibilities:

1. **Work item generation:** Read design sections, decompose into self-contained work items per the rules above, set dependencies, assign to phases.
2. **Traceability maintenance:** Regenerate TRACEABILITY.md after any work item state change.
3. **Impact sweeps:** On human instruction, run the impact sweep process and present the report.
4. **Human-review enforcement:** Work items tagged `human-review` are only closed on human instruction, never by builders.
5. **UX collaboration:** Work interactively with the human on UX-tagged work items using design tools.
6. **Phase gate management:** Present gate work items to the human for acceptance when all dependencies are met.
7. **Work item content quality:** Every work item meets the content standards — self-contained, concrete, implementation-ready.
8. **Impact log persistence:** During sweeps, persist the impact report as a frozen log entry in the build repository before executing changes.
9. **Planning process orchestration:** For phase-level work, run the full planning process (competing decompositions, synthesis, refinement, polishing). For smaller scopes, use standard or lightweight planning per the planning scope rules.
10. **Design decision logging:** When implementation diverges from design or a decision is made that the design doesn't cover, log it in the design decision log with severity and affected design section.

---

## Pipeline Setup Process

Triggered by "set up the build pipeline" or similar. Run after design sections are complete and prerequisites pass.

### Step 1: Validate Prerequisites

All four must pass before pipeline setup begins.

### Step 2: Define Phases

Read CAPABILITIES.md journeys, ARCHITECTURE.md components, and SPEC.md migration plan. Propose ordered phases (max 6). Phase 1 is always foundation.

Present phase plan to human for approval:

| Phase | Capabilities | Journeys | Depends On |
|-------|-------------|----------|------------|
| 1. Foundation | — | — | — |
| 2. {{name}} | CAP-1, CAP-2 | J-1 | Phase 1 |
| 3. {{name}} | CAP-3, CAP-4, CAP-5 | J-2, J-3 | Phase 2 |

Include UX design system in Phase 1 if the project has UI. Include E2E and gate work items in each phase.

### Step 3: Generate the Project Context Document

Instantiate `templates/artifact-types/system-design/coordinator-context.template.md` with project-specific values (prefix, capability list, phase plan, repo structure). This document provides project-specific context — it does not duplicate process rules from this file.

### Step 4: Hand Off to Coordinator

Give the coordinator two files:
1. **This file** (BUILD-PIPELINE.md) — process rules, conventions, standards
2. **The project context document** — project-specific information

Then run the orchestrator integration questions (see "Orchestrator Integration" section above). Configure the orchestrator per its answers.

### Step 5: Plan and Generate Phase 1 Work Items

The coordinator runs the planning process (see "Work Item Planning Process") for Phase 1. This produces work items through competing decompositions, synthesis, refinement, and polishing. Human reviews and approves the plan. Coordinator creates work items. Building begins.

Subsequent phases are planned only after the current phase is built and its gate is closed. The coordinator reads current design sections (which may have evolved) and runs the planning process fresh for each phase.

### Phase Planning Prompt Template

When the human needs the prompt to trigger phase planning with the orchestrator, generate it from this template using the project context document's values:

```
Run the configured phase-planning workflow for {{PHASE_NAME}}.

Use:
- process rules: {{BUILD_PIPELINE_PATH}}
- project context: {{PROJECT_CONTEXT_PATH}}

Read the source design directly from {{DESIGN_ROOT}} for the capabilities in scope:
{{CAPABILITY_SCOPE_LIST}}

Also read any additional directly relevant sections needed for completeness from:
- ARCHITECTURE.md
- SPEC.md
- STACK.md
- CROSS-CUTTING.md

Execute the installed orchestrator planning workflow for this environment using the configured phase-planning formula/workflow artifact and planning agents. Do not substitute a direct single-pass plan, ad hoc reasoning, or an internal alternate delegation path.

Requirements:
- run the full phase-level planning process for this phase
- use the configured parallel decomposition/review agents and fresh-context rounds
- treat the design docs as the only source of truth
- generate full internal work-item bodies for analysis, refinement, and polishing
- keep the human review package summarized; do not include the full internal item bodies unless needed
- include UX work, E2E work, and phase-gate work where required
- do forward interface checking against {{NEXT_PHASE_NAME}} without planning it in full
- do not create work items, tickets, convoys, or execution artifacts yet
- stop after producing the human review package
- if the workflow does not fully run, report the planning run as incomplete instead of presenting a final plan as complete

Present:
1. a brief process report confirming the workflow ran, including which planning agents/legs ran and whether any were skipped
2. the final review package for approval
```

**Template variables** (filled from the project context document):
- `{{PHASE_NAME}}`: Phase name from the phase plan (e.g., "Phase 1 — Foundation + Auth + Event Capture")
- `{{BUILD_PIPELINE_PATH}}`: Absolute path to BUILD-PIPELINE.md
- `{{PROJECT_CONTEXT_PATH}}`: Absolute path to the coordinator context document
- `{{DESIGN_ROOT}}`: Absolute path to the design repository root
- `{{CAPABILITY_SCOPE_LIST}}`: Bulleted list of capabilities in scope for this phase (from phase plan)
- `{{NEXT_PHASE_NAME}}`: Name of the next phase for interface forward-checking (from phase plan)

---

## Orchestrator Integration

When first connecting a build orchestrator to this pipeline, the orchestrator must resolve these integration points. These are **one-time configuration questions** — once answered and configured, the orchestrator is operational.

### Integration Questions

The human presents these questions to the orchestrator during initial setup. The orchestrator answers based on its native capabilities, and the human configures accordingly.

1. **Where do standing instructions live?** The orchestrator needs persistent instructions for traceability regeneration, human-review enforcement, and content quality standards. Where in the orchestrator's configuration do these go? (System prompt, CLAUDE.md, agent config, hooks, or another mechanism?)

2. **Can builders be prevented from closing `human-review` tagged work items natively?** The pipeline requires that builders push PRs but do not close human-review work items. Is this enforceable at the tooling level, or must it be a protocol rule in builder instructions?

3. **How does the orchestrator handle interactive work items?** UX design work items require the coordinator and human to collaborate interactively (e.g., using design tools). This is not a task assigned to a builder — it's a joint session. Is this a natural pattern for the orchestrator, or does it need special configuration?

4. **How does the orchestrator support phase/convoy grouping?** Work items are grouped into phases. Within a phase, work items have dependencies. Between phases, gate work items control progression. How does the orchestrator represent this grouping? (Hierarchical IDs, labels, parent-child relationships, or a separate mechanism?)

5. **Is there a post-state-change hook for traceability regeneration?** The coordinator must regenerate TRACEABILITY.md after any work item state change. Is there a hook or event that fires on state changes, or must the coordinator do this as a manual step after every operation?

6. **Can builders be instructed to push PRs without merging?** For human-review work items, builders must push a PR and leave it unmerged for human review. Is this the orchestrator's default behaviour, or does it need explicit configuration?

7. **Can the orchestrator spawn 2-3 parallel agents with different prompts?** The planning process requires competing decompositions from independent agents working simultaneously on the same input with different optimisation emphases.

8. **Can the orchestrator guarantee fresh contexts for each planning round?** Refinement and polishing rounds must not carry state from previous rounds to prevent anchoring. Each round needs a new agent session, not a continuation of an existing one.

9. **Can the planning workflow be defined as a reusable template?** The same planning process runs for each phase. It should be a defined workflow (formula, template, pipeline, etc.) that the coordinator instantiates per phase, not a manual sequence repeated each time.

10. **How does the orchestrator maintain the design decision log?** The coordinator must log design decisions as they occur during build. Is a markdown file in the build repo the right mechanism, or does the orchestrator have a native annotation or logging facility that better serves this purpose?

11. **How does the orchestrator enforce workflow execution over ad-hoc planning?** Phase-level planning must run through the installed workflow artifact. How does the orchestrator prevent the coordinator from substituting direct reasoning or internal alternate delegation? Is this enforced at the workflow level or by protocol?

12. **How does the orchestrator capture and retain workflow provenance?** Each planning run needs: a root run identifier, per-leg outputs, per-agent completion status, and current stage. Where is provenance stored? Is it readable after worker sessions end? How does the coordinator query it?

13. **How does the orchestrator confirm assignment delivery?** Creating a task for a planning leg is not sufficient — a fresh worker must acknowledge the assignment. How does the orchestrator confirm delivery before counting a leg as started? How does it detect legs that were created but never picked up?

14. **How does the orchestrator provide operator visibility into planning runs?** The human must be able to see: run status, child leg status, which legs ran, which failed. How is this surfaced? Is there a dashboard, status command, or query mechanism? Does it work when project rigs are suspended?

15. **How does the orchestrator handle helper workflow assignment contracts?** If reusable helper formulas are used for decomposition/review legs, how does the parent workflow pass required metadata (run ID, stage, leg purpose, source locations) to the helper? Is this automatic or must it be configured?

16. **What is the orchestrator's canonical work ledger command set?** Planner prompts must use only the declared command family. List the exact commands for: creating work items, viewing work items, updating work items, closing work items, managing dependencies, and querying status. Deprecated or alternative command forms must be identified so planner prompts can explicitly exclude them.

### Operator Visibility

Planning workflows must be observable by the human operator. This is a trust and debuggability requirement, not a cosmetic extra. A valid orchestrator integration must provide:

- One obvious planning root object (run) for each planning invocation
- Visible child legs for decomposition, synthesis, refinement, and polishing
- Clear current stage and status for each leg
- Visible skipped or failed legs with reason
- A way to distinguish planning work from execution/build work
- Usable visibility even when project-level contexts are suspended and planning runs at a higher orchestrator level

The human must be able to answer "what is the planning workflow doing right now?" and "what happened in the last planning run?" without reading raw logs.

### Setup Process

1. Human gives the orchestrator two files: this document (BUILD-PIPELINE.md) and the project context document.
2. Orchestrator reads both files.
3. Human presents the integration questions above.
4. Orchestrator answers based on its native capabilities.
5. Orchestrator **proposes its implementation of the planning workflow** using its native primitives. The proposal describes: what agents it will define, how competing decompositions will run in parallel, how synthesis and refinement are sequenced, and how the human review gate works.
6. Human reviews and approves the proposed implementation.
7. Human configures the orchestrator per the answers and approved implementation.
8. Coordinator records a **baseline impact log entry** (`IL-{PREFIX}-000`) in the build repository with the current design repo HEAD commit. This establishes the starting point for the first impact sweep. No work items exist yet, so no impact to assess — the entry is a marker only.
9. **Planning smoke test.** Before first real use, run a small planning smoke test to verify the workflow is correctly installed. The smoke test should confirm: workflow instantiation, planning leg creation, assignment delivery to workers, worker completion signaling, provenance capture, and operator visibility of the run. Use a trivial input (e.g., a single capability) to keep the test fast. Fix any issues before running the first real phase plan.
10. Orchestrator is operational — ready to plan and generate work items.

---

## Research Brief Integration

When implementation agents file research briefs with design questions (per `RESEARCH-BRIEF-HANDLING.md`), the triage and resolution process remains the same. Triaged briefs feed into design section updates, which trigger impact sweeps affecting specific work items. The research brief handling protocol does not change — only the downstream propagation path matters: design section updates → impact sweep → work item updates.
