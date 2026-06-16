---
name: ks-review-design
description: Run a multi-agent adversarial design review on a derived artifact.
category: review
---

# Review Design

Multi-agent adversarial design review. Most agent-heavy skill in the system. Runs autonomously from trigger to final audit log.

## Invocation

```
/ks-review-design [--background | --foreground] [<section> <perspective>] [--with <perspective>]
```

Aliases: `--bg` / `--fg`.

## Modes

- **Full** (default): all sections × all core perspectives × all three attack levels
- **Direct-targeted**: single section + perspective when args provided (e.g., `/ks-review-design ARCHITECTURE architect`)
- **With optional perspectives**: `--with security` adds Security perspective to the matrix

## Workflow

### 1. Pre-flight

- Verify pwd is a derived domain (`keystone_type: derived-domain` and has COVERAGE.md)
- Read artifact type from CLAUDE.md
- Load `templates/artifact-types/<type>/review-config.md` from inside the plugin
- Verify prerequisites: ≥1 section file has content (not just template)
- Check existing `adversarial/reviews/NNN/` — if found, offer "resume from last completed file" or "start new review NNN+1"

### 2. Mode prompt

Default: background for full reviews (20-60 min); foreground for direct-targeted single-section. Skip if `--bg` or `--fg` flag passed.

### 3. Setup

- Create review directory: `adversarial/reviews/NNN/{discovery,issues,resolutions,normalization}`
- Write manifest from `templates/review/manifest.template.json`
- Pre-flight: spawn a permission test agent (writes a test file, returns); halt with config message if write fails
- Initialize `autonomous-log.md` with sentinel `<!-- END AUTONOMOUS LOG -->`

### 4. Spawn orchestrator

```
Agent({
  subagent_type: "design-review-orchestrator",
  prompt: <constructed context with manifest path, review-config path, mode, perspectives>,
  run_in_background: <true if --bg, false if --fg>
})
```

The orchestrator runs all 6 phases internally. See `agents/design-review-orchestrator.md`.

### 5. Wait or return

- Foreground: wait for orchestrator; orchestrator writes audit results to autonomous-log.md
- Background: skill returns immediately; PushNotification on completion; user re-invokes `/ks-review-design` later → skill detects completion and runs cascade

### 6. Cascade phase

After orchestrator returns or on re-invocation post-background:

- Show audit summary: issues found, resolved, deferred, retried
- Propose cascading actions:
  - **Add design learnings** for general-applicability fixes → `/ks-record-learning` per learning
  - **File research questions** for unresolved research-layer issues → `/ks-record-question` in parent domain
  - **File build clarifications** for unresolved implementation-detail issues → triage them via `/ks-sysdesign-triage-clarification` (sysdesign) or skip
  - **Coverage check** if section edits affected coverage → suggest `/ks-check-coverage`
  - **Build pipeline** if design now build-ready → suggest `/ks-sysdesign-build-pipeline` (when implemented)

## Subagents (in `agents/`)

17 distinct types:

```
Coordinators
  design-review-orchestrator           (top-level autonomous runner)
  design-review-discovery-coordinator  (parallel discovery spawner)

Discovery
  design-review-section-discovery      (generic — perspective passed in)
  design-review-pm-requirement-tracer
  design-review-pm-journey-tracer
  design-review-pm-structural-analyst
  design-review-pm-quality-reviewer
  design-review-cross-section
  design-review-holistic-architect     (opus)
  design-review-holistic-agent-builder

Triage / resolution
  design-review-triage
  design-review-resolution-batch       (one per ~5 issues)
  design-review-resolution-solution    (sub-agent)
  design-review-resolution-comparator
  design-review-resolution-scrutiny

Normalization / audit
  design-review-normalization-structural
  design-review-normalization-cross-file
  design-review-normalization-consistency
  design-review-audit
```

Agent `tools:` frontmatter excludes Bash for discovery and most other phases — no heredocs, no permission stalls.

## Inputs / Preconditions

- Pwd is derived domain
- ≥1 section has content
- Artifact type has `review-config.md`
- Plugin perms cover `Write(adversarial/**)`, `Edit(*.md)`

## Outputs

- `adversarial/reviews/NNN/manifest.json`
- `discovery/`, `issues/`, `resolutions/`, `normalization/` directories
- `audit.md`, `autonomous-log.md`
- Cascaded edits to section files, possibly new T-/Q-/cross-references

## What This Skill Does NOT Do

- Run inline (always delegates to orchestrator subagent)
- Apply mutations directly (cascades through `/ks-record-*`)
- Build pipeline setup (separate skill, deferred)
- Generate the design review presentation
