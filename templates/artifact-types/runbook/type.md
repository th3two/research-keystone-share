# Runbook — Artifact Type Definition

## Metadata

| Field | Value |
|-------|-------|
| Name | Runbook |
| Slug | runbook |
| Abbreviation | RB |
| Description | Operational procedures, escalation paths, and checklists |
| Minimum parent thesis points | 5 |

## Required Sections

| Section File | Purpose | Completeness Criteria |
|-------------|---------|----------------------|
| SCOPE.md | Operational scope — what this runbook covers, who uses it, when | Scope boundaries defined, user roles identified |
| PROCEDURES.md | Step-by-step operational procedures | Every procedure has numbered steps, expected outcomes, and rollback instructions |
| ESCALATION.md | Escalation paths and decision trees | Every failure mode has an escalation path with contact roles and SLAs |
| CHECKLISTS.md | Pre/post operation checklists | Every procedure has a pre-flight and post-flight checklist |

## Section Dependency Order

```
SCOPE -> PROCEDURES -> ESCALATION -> CHECKLISTS
```

SCOPE defines what operations are covered. PROCEDURES documents how to perform them. ESCALATION handles when procedures fail. CHECKLISTS provide quick-reference validation.

## Category Mapping Hints

| Section | Likely Parent Categories |
|---------|------------------------|
| SCOPE.md | operations, product, users, requirements |
| PROCEDURES.md | infrastructure, operations, processes |
| ESCALATION.md | risk, compliance, operations |
| CHECKLISTS.md | (derived from procedures and escalation paths) |

## Completeness Checklist

A runbook is complete when:

- [ ] Every section file exists and has content beyond the template
- [ ] Every procedure has a D- ID for key operational decisions
- [ ] Every D- ID traces to at least one parent T- ID
- [ ] COVERAGE.md shows no sections with "gap" status
- [ ] Every procedure has matching entries in CHECKLISTS.md
- [ ] Every failure mode in PROCEDURES.md has an escalation path in ESCALATION.md
- [ ] Every section passes its quality test from `quality.md`
