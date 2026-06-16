# Derivation Workflow

Triggered by "derive a system-design from...", "derive a runbook from...", or similar. Transforms mature research into purpose-built artifacts grounded in thesis findings. The thesis describes the world. The derivation tells the builder what to construct in it.

---

## Overview

Keystone research is two-tiered. Tier 1 domains are research domains. They investigate questions, build thesis points, and synthesize implications. Tier 2 domains are derived artifacts. They inherit structure from an artifact type definition and ground every section in parent research.

Derived domains are independently usable. The parent relationship is informational, not a runtime dependency. Launch them with `--add-dir ../research-keystone` like any other domain.

The key principle: **cross-references, not copies.** Derived domains reference parent thesis points by ID. They never duplicate parent content. When the parent revises a thesis point, the derived domain's coverage map flags affected sections as stale.

---

## Artifact Type System

Each artifact type lives in `templates/artifact-types/<type>/type.md`. The type definition specifies required sections, completeness criteria, and category mapping hints.

### Available Types

| Type | Slug | Abbreviation | Description |
|------|------|-------------|-------------|
| System Design | sysdesign | SD | Architecture, stack, and specification for a software system |
| Runbook | runbook | RB | Operational procedures, escalation paths, and checklists |

To add a new type: create a directory under `templates/artifact-types/`, write a `type.md` following the system-design pattern, add section templates, and register the type in this table.

---

## Prerequisites

Before deriving:

1. Parent domain exists in DOMAIN-REGISTRY.md.
2. Parent status is Active or Mature.
3. Parent has at least 5 active thesis points.

If prerequisites are not met, tell the user what's missing and stop.

---

## Derivation Workflow

### Step 1: Trigger

User says "derive a system-design from research-domain-X" or similar. Confirm the artifact type with the user. Show available types from the table above if unclear.

### Step 2: Validate

Check prerequisites against the parent domain. Read parent's THESIS.md and count active thesis points.

### Step 3: Gap Analysis

This is the core innovation. The gap analysis maps parent research to artifact requirements and identifies what's missing.

1. Read parent THESIS.md. Extract each active thesis point: ID, title, category.
2. Read `type.md` for the chosen artifact type. Get required sections and category mapping hints.
3. For each required section, identify grounding thesis points by matching categories and keywords. CAPABILITIES.md draws from product, user workflow, and requirements categories — thesis points about what users need and how they work.
4. Sections with no grounding thesis points become gap questions.
5. Parent open questions affecting derived sections become upstream dependencies.
6. If the user identifies secondary source domains, read their THESIS.md and map selected thesis points to derived sections in COVERAGE.md's Secondary Sources table.

Present the coverage table to the user:

```
## Coverage Analysis

| Section | Grounded In | Gaps |
|---------|-------------|------|
| BRIEF.md | T-NC-1, T-NC-3 | No hard constraints researched |
| CAPABILITIES.md | T-NC-2, T-NC-4 | User journeys not explored |
| ARCHITECTURE.md | T-NC-5 | Data model not explored |
| STACK.md | — | No technology research yet |

Gap questions to seed:
- Q-NCSD-1: What are the hard constraints (budget, timeline, team size)?
- Q-NCSD-2: What data model supports the core entities?
- Q-NCSD-3: What technology stack fits the constraints and architecture?
```

Wait for user validation before proceeding.

### Step 4: Scaffold

Create the derived domain:

1. Create `<type-slug>-<name>/` directory.
2. Copy `research-keystone/templates/settings.template.json` to `.claude/settings.json`. Add any domain-specific permissions (e.g., WebFetch filters for domain-specific URLs, Write rules for domain-specific output directories).
3. Initialize standard files from base templates: DECISIONS.md, HISTORY.md, OPEN-QUESTIONS.md, `session-notes/`, `deep-dives/`.
4. Initialize type-specific section files from artifact type templates (e.g., BRIEF.md, ARCHITECTURE.md).
5. Write COVERAGE.md from gap analysis results using `templates/artifact-types/<type>/COVERAGE.template.md`.
6. Seed OPEN-QUESTIONS.md with gap questions from the analysis.
7. Write CLAUDE.md from `templates/derived-claude.template.md`.

### Step 5: Quality Orientation

Read `templates/artifact-types/<type>/quality.md` and `templates/artifact-types/<type>/learnings.md` (if it exists). Before populating each section, review its quality bar, minimum requirements, and any active learnings for that section. When a section is marked complete, evaluate it against the quality test. If it fails, flag specific gaps before advancing COVERAGE.md status to `full`.

### Step 6: Naming

- **Repo:** `<type-slug>-<name>` (e.g., `sysdesign-tokenized-platform`). Name is freeform and descriptive — not forced to match parent repo name.
- **Prefix:** Parent prefix + type abbreviation (e.g., TKN + SD = TKNSD).
- **IDs:** Use standard T/Q/D/H prefixes with the compound domain prefix (e.g., Q-TKNSD-1).

### Step 7: Register

Add to DOMAIN-REGISTRY.md with Parent and Type columns filled.

### Step 8: Cross-Reference

Add a derivation relationship to CROSS-REFERENCES.md:

```markdown
## sysdesign-X-platform <- research-domain-X (derived)

| Derived Section | Grounded In | Coverage |
|----------------|-------------|----------|
| BRIEF.md | T-X-1, T-X-3 | full |
| ARCHITECTURE.md | T-X-5 | partial |
| STACK.md | — | gap |
```

### Step 9: Commit

```
[<type-slug>-<name>] Initialize derived domain: <description>
```

### Step 10: Orient

Tell the user: launch the derived domain with `claude --add-dir ../research-keystone` and start a session. The seeded open questions from gap analysis drive the first session.

---

## Coverage Tracking

Each derived domain has a COVERAGE.md file tracking how well parent research grounds each section. The template is at `templates/artifact-types/<type>/COVERAGE.template.md`.

### Coverage Statuses

| Status | Meaning |
|--------|---------|
| full | Section fully grounded in parent thesis points |
| partial | Some grounding exists but gaps remain |
| gap | No grounding — needs research before this section can be written |
| stale | Parent thesis points were revised since last analysis |

### Staleness Detection

A section is stale when any thesis point or design decision in its "Grounded In" column has a Last Revised date newer than COVERAGE.md's `last_analysis` date. Staleness detection checks revision dates of both THESIS.md and DESIGN-DECISIONS.md in the parent domain. The session start workflow surfaces stale sections.

COVERAGE.md maps sections to both T-IDs and DD-IDs. A section grounded in `T-AT-3, DD-5` is stale if either was revised since `last_analysis`.

### Re-Analysis

Triggered by "re-analyze coverage" or "update coverage."

1. Re-read parent THESIS.md.
2. Compare against current COVERAGE.md.
3. Identify: new unmapped thesis points, removed mapped points, revised mapped points.
4. Present changes to user.
5. Update COVERAGE.md with new mappings and `last_analysis` date.

### Secondary Sources

A derived domain may draw on thesis points from domains other than its primary parent. These are tracked in COVERAGE.md's Secondary Sources section.

During gap analysis (Step 3), after mapping the primary parent, ask the user: "Does this artifact draw on any other research domains?" If yes, read those domains' THESIS.md files and let the user select relevant thesis points. Map them to sections in the Secondary Sources table.

Staleness detection applies to secondary sources too — if a referenced thesis point is revised, the affected section is flagged stale.

---

## Change Propagation

When a parent thesis point is revised:

1. Check COVERAGE.md in derived domains that reference it.
2. Mark affected sections as stale: add `stale since YYYY-MM-DD` to the Notes column.
3. During session close in the parent domain: list affected derived domains and which T- IDs were revised.
4. During session start in the derived domain: show stale sections in the dashboard.

Change propagation is advisory. Derived domains do not auto-update. The staleness flag tells the user to re-examine the section against the revised parent thesis.

---

## Backpressure

When building a derived section and parent research is incomplete:

1. Create a Q- in the parent research domain with `source: [derived-domain-slug, section-file]`.
2. The Q- is worked through the normal research process.
3. When resolved, staleness detection in the derived domain picks up the change via COVERAGE.md.

Same mechanism works from build → sysdesign. Two forms:

- **Gap backpressure:** Create a Q- in the sysdesign domain with `source: [build, Phase N]` for questions the design hasn't answered. The sysdesign domain works the question, updates its section, and the impact sweep propagates the change to affected work items.
- **Research briefs:** Implementation agents file structured research briefs in `research-briefs/`. These are triaged against the existing design (covered vs. gap), gaps become Q- items, and the triage notes feed into design section updates which trigger impact sweeps. See `RESEARCH-BRIEF-HANDLING.md` for the full protocol, and `BUILD-PIPELINE.md` for how briefs integrate into the build pipeline.

Backpressure is pull-based. The upstream domain resolves the question on its own timeline. The downstream domain absorbs the result when it next checks for staleness.

---

## Session Integration

### Derived Domain Sessions

The derived domain's CLAUDE.md carries its own Session Start instructions that override the standard dashboard. These are set up during scaffolding from the derived-claude template.

### Derived Domain Session Close

Check parent thesis revision dates against COVERAGE.md `last_analysis`. If any parent thesis points were revised since the last analysis, suggest running "re-analyze coverage."

### Parent Domain Session Close

If derived domains exist (check DOMAIN-REGISTRY.md for rows with this domain as Parent), note which T- IDs were revised during the session and which derived domains may be affected.

---

## Build Pipeline Output

The build pipeline is the terminal output of a complete system design derivation. Once all sections pass quality checks, the user sets up the build pipeline via an orchestrator coordinator. Design sections are translated into self-contained work items.

Full protocol is in `BUILD-PIPELINE.md` — read it before proceeding. Do not generate from memory.

---

## Domain File Structure (Derived)

Derived domains extend the standard domain structure:

```
<type-slug>-<name>/
├── .claude/
│   └── settings.json
├── CLAUDE.md              # Points to parent, artifact type, and this protocol
├── COVERAGE.md            # Coverage tracking against parent thesis
├── DECISIONS.md           # Architectural and design decisions
├── HISTORY.md             # Superseded decisions
├── OPEN-QUESTIONS.md      # Gap questions + emergent questions
├── deep-dives/
│   └── .gitkeep
├── session-notes/
│   └── .gitkeep
├── research-briefs/       # Implementation feedback (RB-N files)
│   └── .gitkeep
├── backport-sets/         # Frozen records of build decisions back-ported to design
│   └── .gitkeep
├── [type-specific section files]  # e.g., BRIEF.md, CAPABILITIES.md, ARCHITECTURE.md, STACK.md
├── build-pipeline/          # Coordinator context and impact logs
└── presentation/
    └── (created on demand)
```

Type-specific section files are defined by the artifact type's `type.md`.
