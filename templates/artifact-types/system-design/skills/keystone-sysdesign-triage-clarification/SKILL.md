---
name: ks-sysdesign-triage-clarification
description: Triage a build clarification (BC-N) filed by a build agent during sysdesign implementation.
category: derivation:sysdesign
---

# Triage Build Clarification (sysdesign-specific)

Process a build clarification (BC-N) filed by a build agent during sysdesign implementation. Three-way classification with auto-classification first-pass.

## Invocation

```
/ks-sysdesign-triage-clarification [<BC-ID>] [--all] [--auto-classify]
```

- No args: triage the most recent unprocessed (OPEN/IN_PROGRESS) BC
- `<BC-ID>`: triage a specific BC
- `--all`: batch mode — walk the OPEN/IN_PROGRESS queue in priority order, single commit at end
- `--auto-classify`: skip user confirmation step on high-confidence classifications (default: always confirm)

## Workflow

### 1. Precondition

- Pwd is sysdesign derivation (`keystone_type: derived-domain`, `artifact_type: system-design`)
- `build-clarifications/` directory exists (created by `/ks-new-derivation` for sysdesign)

Halt with helpful error if not in sysdesign derivation.

### 2. Identify clarification(s)

- BC-ID provided → read it
- `--all` → scan `build-clarifications/` for OPEN/IN_PROGRESS, sort by priority (severity field), queue them
- Pasted content → offer to file as next BC-N first

### 3. Auto-classify

Read BC content + relevant section file + DESIGN-DECISIONS.md. Reason about classification:

- **Design gap** — design *should* have specified this; ARCHITECTURE/STACK/etc. has no answer
- **Implementation detail** — design intentionally left this open; needs clarification only
- **Research question** — answering requires fresh research outside design's scope

Output a classification proposal with rationale and confidence.

```
Reading BC-3. Auto-classification: DESIGN GAP (high confidence).
Rationale: BC asks about behavior in concurrent-failure case; ARCHITECTURE.md
doesn't specify this and the section is in scope.
Confirm? [y/n/override]
```

### 4. User confirms or overrides

User accepts the classification or picks a different one.

### 5. Apply resolution per classification

#### Design gap

- Edit the affected section file(s) to specify the missing behavior
- Flag coverage impact if the change involves a new claim or constraint
- Cascade: propose `/ks-review-design` on the section(s)

#### Implementation detail

- Annotate the section with a clarification note (preserves design intent visibility)
- Format: a quoted block in the relevant subsection saying "Note (BC-3, YYYY-MM-DD): <clarification>"
- No structural rewrite

#### Research question

- Call `/ks-record-question` in the parent research domain (cross-domain mutation)
- Cross-link the new Q- back to this BC-ID in BC-N file
- Note in BC-N: "Filed as Q-<PARENT-PREFIX>-<N> in research-domain-<parent>"

### 6. Update BC-N file

Add to BC-N frontmatter and body:
- `status: RESOLVED`
- `resolved_on: <YYYY-MM-DD>`
- `resolution_commit:` (set after commit)
- Triage decision section: classification + rationale
- Resolution summary: what was changed, where, why

### 7. Impact sweep

Walk section dependencies — if changes touched specs other sections reference, list them and ask whether they need updating too.

### 8. Batch loop (if --all)

Loop to next BC. Single commit at end with all resolutions.

## Cascading Effects

- **Design gap** → propose `/ks-review-design` on affected section(s)
- **Research question** → `/ks-record-question` in parent domain (cross-domain Q-)
- **Section edits affecting coverage** → suggest `/ks-check-coverage`
- **Implementation detail** → no further cascades; BC closed

## BC-N File Format

```yaml
---
id: BC-3
status: OPEN | IN_PROGRESS | RESOLVED | ESCALATED | DUPLICATE
priority: critical | major | minor
section: <section name where BC was raised>
filed_by: <build-agent-id or human>
filed_on: <YYYY-MM-DD>
resolved_on: <YYYY-MM-DD or null>
resolution_commit: <git SHA or null>
---

# BC-3: <one-line summary>

## What was unclear

<from build agent>

## What was attempted

<from build agent>

## Triage Decision

(populated by this skill)

**Classification:** <design gap | implementation detail | research question>
**Rationale:** <why this classification>
**Confidence:** <high | medium | low>

## Resolution

(populated by this skill)

<description of what was changed, where, and why; or where the question was filed>
```

## Inputs / Preconditions

- Pwd is sysdesign derivation
- BC-ID exists in `build-clarifications/` or content can be pasted
- For research-question category: parent domain accessible

## Outputs

- Updated `build-clarifications/BC-N-<slug>.md` with full audit trail
- Possibly updated section files (BRIEF, ARCHITECTURE, STACK, OPERATIONS, SECURITY, SPEC)
- Possibly new Q- in parent domain via `/ks-record-question`

## Supporting Files

```
templates/artifact-types/system-design/skills/keystone-sysdesign-triage-clarification/
├── SKILL.md
├── classification-prompts.md       ← reasoning prompts for auto-classify
└── triage-decision-template.md     ← format for the triage decision block in BC-N
```

## Improvements vs. Pre-Plugin

- **Auto-classification** — first-pass with rationale, user confirms; cuts cognitive overhead on easy cases
- **Session-start awareness** — `/ks-start-session` dashboard surfaces unprocessed BC count when count > 0 (sysdesign derivations only)
- **Batch mode** — `--all` flag processes the OPEN/IN_PROGRESS queue in single invocation, single commit at end

## What This Skill Does NOT Do

- File the BC in the first place (build pipeline writes BC- files; or user does it manually)
- Run review on affected sections (`/ks-review-design`, cascaded)
- Coverage analysis (`/ks-check-coverage`, cascaded)
- Add a new Q- to parent (`/ks-record-question` mutation, cascaded)
