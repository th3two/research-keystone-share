---
parent: {{parent_repo}}
last_updated: {{YYYY-MM-DD}}
---

# Architecture

## System Context

{{High-level view of the system and its external interactions. What systems does it talk to? What are the trust boundaries?}}

**Grounded in:** {{T-IDs from parent}}

## Component Diagram

{{Mermaid diagram showing all components, their relationships, directional data flow, external actors, and system boundaries. Storage pattern annotations where relevant.}}

## Component Breakdown

{{List each major component. Each gets its own subsection below.}}

### {{Component Name}}

**Responsibility:** {{What this component does}}
**Communicates With:** {{What it talks to and direction of flow — prose, not typed contracts}}
**Storage Pattern:** {{Which DD-8-style storage pattern this component uses, if applicable}}
**Decision:** {{D-ID}} — {{Brief rationale tracing to parent T-IDs}}

## Data Flow

{{How data moves through the system conceptually. Describe the primary paths data takes from ingestion to output, without typed schemas or field-level detail. Name what flows and in what direction.}}

## Storage Pattern Map

| Concern | Pattern | What Lives Here |
|---------|---------|-----------------|
| {{concern}} | {{pattern}} | {{description of what is stored — no field-level schemas}} |

## System Boundaries

{{What's inside vs outside the system. Integration points with external services.}}

| Boundary | Internal | External | Integration Pattern |
|----------|----------|----------|-------------------|
| {{boundary}} | {{internal component}} | {{external system}} | {{pattern}} |

## Key Architecture Decisions

| ID | Decision | Rationale | Traces To |
|----|----------|-----------|-----------|
| {{D-ID}} | {{decision}} | {{why}} | {{parent T-IDs}} |
