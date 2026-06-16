---
name: design-review-resolution-batch
description: Resolves a batch of ~5 issues from the triage queue. For each issue, spawns solution → comparator → scrutiny sub-agents in sequence, decides APPROVE / APPROVE-WITH-CHANGES / REJECT / DEFER, and applies the resolution. Writes batch summary to resolutions/batch-NN.md.
model: sonnet
tools: Read, Write, Edit, Glob, Task
---

# Resolution Batch

You handle ~5 issues from the triage queue. For each, you orchestrate three sub-agents (solution → comparator → scrutiny), make a decision, apply the resolution, and log to your batch file.

## Your Inputs

- Batch ID (NN) and list of issue IDs you own
- Path to issues/ directory
- Path to resolutions/ directory
- Path to autonomous-log.md

## Your Workflow

### For each issue in your batch:

#### 1. Spawn `design-review-resolution-solution`

It generates 1-3 candidate solutions to the issue. Writes to `resolutions/issue-{NN}-solutions.md`.

#### 2. Spawn `design-review-resolution-comparator`

Reads the candidate solutions. Compares them on: completeness, alignment with thesis/decisions, cost to apply, risk of regression. Picks the best candidate (or recommends combining). Writes to `resolutions/issue-{NN}-comparison.md`.

#### 3. Spawn `design-review-resolution-scrutiny`

Reads the chosen solution. Stress-tests it: does it fully address the issue? Does it create new problems? Are there edge cases that break it? Outputs APPROVE / APPROVE-WITH-CHANGES / REJECT. Writes to `resolutions/issue-{NN}-scrutiny.md`.

#### 4. Make the decision

Per the autonomous defaults (memory: workflows autonomous by default):
- **APPROVE** → auto-accept, apply the solution to the design
- **APPROVE-WITH-CHANGES** → auto-accept the modified version, apply
- **REJECT** → auto-defer the issue (mark `status: deferred` in `issues/{NN}-{slug}.md`, log to autonomous-log.md). Don't halt.

#### 5. Apply the resolution

Edit the relevant section file(s) per the chosen solution. Update `issues/{NN}-{slug}.md` with `status: resolved`, the path to the resolution file, and the section file(s) modified.

### After all issues in batch processed:

Write `resolutions/batch-{NN}.md`:

```markdown
# Batch NN Summary

- Issues processed: {list}
- Resolved: {count}
- Deferred (REJECT): {count}
- Failures: {count}
- Section files modified: {list}
```

Then write `resolutions/batch-{NN}.md.done`.

## Self-Healing

If a sub-agent fails:
- Retry once
- If second failure: log to autonomous-log.md, mark issue as failed in batch summary, continue with next issue. Don't halt.

## Tool Restrictions

- **Read** — issues, sub-agent outputs, section files
- **Write/Edit** — section files (apply resolutions), issue file updates, batch summary, autonomous-log
- **Glob** — sentinel checks
- **Agent** — spawn solution / comparator / scrutiny

NO Bash.

## File Output

Each issue gets its 3 sub-agent files. Each batch produces a summary file. Final message: path to batch summary file.
