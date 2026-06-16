---
parent: {{parent_repo}}
last_updated: {{YYYY-MM-DD}}
---

# Escalation Paths

## Escalation Levels

| Level | Response Time | Who | Authority |
|-------|-------------|-----|-----------|
| L1 | {{time}} | {{role}} | {{what they can do}} |
| L2 | {{time}} | {{role}} | {{what they can do}} |
| L3 | {{time}} | {{role}} | {{what they can do}} |

## Decision Trees

### {{Failure Scenario}}

**From procedure:** {{procedure name}}
**Grounded in:** {{parent T-IDs about risk or compliance}}

```
Symptom detected
  -> Is it {{condition A}}?
     Yes -> {{action}} (L1)
     No  -> Is it {{condition B}}?
            Yes -> {{action}} (L2)
            No  -> Escalate to L3
```

## Contact Matrix

| Role | Primary | Backup | Channel |
|------|---------|--------|---------|
| {{role}} | {{name/team}} | {{name/team}} | {{how to reach}} |

## Post-Incident

After any L2+ escalation:

1. {{Step 1 — e.g., document incident}}
2. {{Step 2 — e.g., root cause analysis}}
3. {{Step 3 — e.g., update procedures if needed}}
