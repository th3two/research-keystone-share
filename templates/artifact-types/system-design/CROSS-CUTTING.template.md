---
parent: {{parent_repo}}
last_updated: {{YYYY-MM-DD}}
---

# Cross-Cutting Concerns

## Error Handling

**Strategy:** {{How errors are handled, propagated, and surfaced}}
**Grounded in:** {{parent T-IDs about reliability or user requirements}}

## Logging / Observability

**Strategy:** {{What is logged, how metrics are collected, alerting approach}}
**Grounded in:** {{parent T-IDs about operational requirements}}

## Security Model

**Strategy:** {{Threat model summary, data protection, access control beyond auth}}
**Grounded in:** {{parent T-IDs about security or compliance requirements}}

## Testing Strategy

| Level | Approach | Coverage Target |
|-------|----------|----------------|
| Unit | {{approach}} | {{target}} |
| Integration | {{approach}} | {{target}} |
| E2E | {{approach}} | {{target}} |

**Grounded in:** {{parent T-IDs about quality or reliability requirements}}

## CI/CD

**Pipeline:** {{Build, test, deploy flow}}
**Environments:** {{dev, staging, production — how they differ}}

## Compliance

{{Include if parent thesis identified regulatory requirements. Remove if not applicable.}}

**Requirements:** {{Applicable regulations}}
**Controls:** {{How the system meets each requirement}}
**Grounded in:** {{parent T-IDs about regulatory environment}}
