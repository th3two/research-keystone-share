---
name: ks-check-coverage
description: Re-analyze coverage of a derived artifact against its parent thesis and decisions; update COVERAGE.md.
category: derivation
---

# Check Coverage

Re-analyzes COVERAGE.md against the current state of the parent thesis and decisions. Universal across all derivation types.

## Invocation

```
/ks-check-coverage
```

## Workflow

### 1. Precondition

- Pwd is a derived domain (`keystone_type: derived-domain`)
- COVERAGE.md exists
- Parent registered in DOMAIN-REGISTRY.md

Halt with helpful error if any precondition fails.

### 2. Locate parent

Read derived CLAUDE.md for `parent:` field. Resolve parent path via DOMAIN-REGISTRY.md.

### 3. Read parent state

- Active T-IDs from parent THESIS.md (skip History)
- Active D-IDs from parent DECISIONS.md and DESIGN-DECISIONS.md if present
- For each, capture `Last Revised` date

### 4. Read derived state

- All section files
- Extract every `T-<DOMAIN>-<N>` and `D-<DOMAIN>-<N>` reference

### 5. Three-way analysis

- **Coverage gaps** — parent T-IDs / D-IDs with no reference in any derived section
- **Orphans** — derived sections (or large parts) that don't reference any parent T- or D-
- **Stale references** — references to parent items that have been revised since the `last_analysis` timestamp in COVERAGE.md

### 6. Update COVERAGE.md

Apply rules from `coverage-analysis.template.md`. Required structure:

```markdown
---
last_analysis: <YYYY-MM-DDTHH:MM:SSZ>
last_parent_change: <YYYY-MM-DDTHH:MM:SSZ — set by H2 hook on parent edits>
---

# Coverage Analysis

## Coverage Status

| Parent ID | Coverage | Sections | Notes |
|---|---|---|---|
| T-PRT-1 | full | ARCHITECTURE, STACK | — |
| T-PRT-2 | partial | BRIEF | acceptance criteria not derived |
| T-PRT-3 | gap | — | not addressed |
| D-PRT-1 | full | OPERATIONS | — |

## Gaps

- T-PRT-3: <description>; <recommendation: investigate, mark out-of-scope, etc.>

## Orphans

- ARCHITECTURE § <heading>: <text>; <doesn't trace to any parent>

## Stale References

- T-PRT-2 revised <date>; referenced in BRIEF, ARCHITECTURE; review impact
```

### 7. Surface findings

Conversational summary: gaps, orphans, stale refs, coverage percentage. Recommend specific actions per finding.

## Cascading Effects

| Finding | Cascade |
|---|---|
| Coverage gap | Propose `/ks-investigate` (research-side) or "mark out-of-scope in BRIEF" (design-side) |
| Orphan | Propose adding parent references where they should exist, or marking section as derivation-original |
| Stale references | Propose `/ks-review-design` on affected sections |
| All clear | Confirm; update timestamp; no further action |

## Inputs / Preconditions

- Pwd is derived domain
- COVERAGE.md exists (created by `/ks-new-derivation`)
- Parent reachable via DOMAIN-REGISTRY.md
- Plugin can read parent THESIS.md and DECISIONS.md

## Outputs

- Updated `COVERAGE.md` with timestamps, coverage table, findings sections
- Cascaded: possibly section edits, possibly new Q- in parent for gaps the user wants to investigate

## Foreground Only

Single-context analysis, typically <5 min. No background mode.

## What This Skill Does NOT Do

- Auto-modify section files (only updates COVERAGE.md; section edits are user-initiated cascades)
- Run after the H2 staleness-propagate hook automatically (hook flags via `last_parent_change`; user explicitly invokes this skill)
- Investigate gaps (back-pressure to research via `/ks-investigate`)
