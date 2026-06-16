---
parent: {{parent_repo}}
last_updated: {{YYYY-MM-DD}}
generated_from: [{{D-IDs from ARCHITECTURE.md, STACK.md, CROSS-CUTTING.md}}]
---

# Specification

Generated from locked decisions. Every section traces to D- IDs.

## API Contracts

### {{Endpoint / Service Name}}

**Decision:** {{D-ID}}

```
{{Method}} {{Path}}
Request: {{schema}}
Response: {{schema}}
```

## Data Models

### {{Model Name}}

**Decision:** {{D-ID}}

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| {{field}} | {{type}} | {{constraints}} | {{notes}} |

## Deployment Topology

**Decision:** {{D-ID}}

```
{{Diagram or description of deployment architecture}}
```

## Migration Plan

{{How to get from current state to target state. Phased if needed.}}

| Phase | What | Dependencies | Decision |
|-------|------|-------------|----------|
| 1 | {{step}} | {{prereqs}} | {{D-ID}} |
| 2 | {{step}} | {{prereqs}} | {{D-ID}} |

## Decision Traceability

Every specification element traces back through the decision chain:

```
SPEC section -> D-ID (ARCHITECTURE/STACK/CROSS-CUTTING) -> T-ID (parent thesis)
```

| Spec Element | Decision | Parent Thesis |
|-------------|----------|---------------|
| {{element}} | {{D-ID}} | {{T-IDs}} |
