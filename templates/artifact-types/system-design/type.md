# System Design — Artifact Type Definition

## Metadata

| Field | Value |
|-------|-------|
| Name | System Design |
| Slug | sysdesign |
| Abbreviation | SD |
| Description | Architecture, stack, and specification for a software system |
| Minimum parent thesis points | 5 |

## Required Sections

| Section File | Purpose | Completeness Criteria |
|-------------|---------|----------------------|
| BRIEF.md | System brief — problem, users, constraints, success criteria | All fields filled, hard constraints quantified |
| CAPABILITIES.md | Capabilities, user journeys, functional constraints | Every capability has testable acceptance criteria tracing to BRIEF success criteria |
| ARCHITECTURE.md | Architecture decisions — components, data model, boundaries | Every component has a D- decision with rationale tracing to parent T- IDs |
| STACK.md | Technology choices — language, database, hosting | Every choice has options considered, rationale, and constraints from ARCHITECTURE.md |
| CROSS-CUTTING.md | Cross-cutting concerns — error handling, security, testing | Each concern addressed with strategy and grounding in parent thesis |
| SPEC.md | Specification output — API contracts, data models, deployment | References all D- IDs that shaped each section |

## Section Dependency Order

Sections should be completed in this order. Later sections depend on earlier ones.

```
BRIEF -> CAPABILITIES -> ARCHITECTURE -> STACK -> CROSS-CUTTING -> SPEC
```

BRIEF defines the problem space. CAPABILITIES defines what the system does in user terms. ARCHITECTURE defines the structure. STACK chooses tools within architectural constraints. CROSS-CUTTING addresses concerns that span all components. SPEC produces the buildable output.

## Category Mapping Hints

These hints guide gap analysis. Parent thesis categories that typically map to each section:

| Section | Likely Parent Categories |
|---------|------------------------|
| BRIEF.md | market, product, users, requirements |
| CAPABILITIES.md | product, users, workflows, requirements, experience |
| ARCHITECTURE.md | architecture, infrastructure, data, integration |
| STACK.md | technology, tooling, platform |
| CROSS-CUTTING.md | security, compliance, operations, testing |
| SPEC.md | (derived from decisions in all sections above) |

## Terminal Output

A complete system design feeds into the build pipeline. The build pipeline translates design sections into self-contained work items via an orchestrator coordinator.

Full protocol is in `BUILD-PIPELINE.md`. The coordinator context template is at `templates/artifact-types/system-design/coordinator-context.template.md`.

## Completeness Checklist

A system design is complete when:

- [ ] Every section file exists and has content beyond the template
- [ ] Every architectural decision has a D- ID
- [ ] Every D- ID traces to at least one parent T- ID
- [ ] Every capability traces to a BRIEF success criterion and parent T-ID/DD-ID
- [ ] COVERAGE.md shows no sections with "gap" status
- [ ] SPEC.md references all D- IDs from ARCHITECTURE.md and STACK.md
- [ ] No stale sections in COVERAGE.md
- [ ] Every section passes its quality test from `quality.md`
