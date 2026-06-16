# Coverage Analysis Template

Format for COVERAGE.md after running `/ks-check-coverage`.

---

```markdown
---
last_analysis: <YYYY-MM-DDTHH:MM:SSZ>
last_parent_change: <YYYY-MM-DDTHH:MM:SSZ — set by H2 hook on parent edits>
parent: research-domain-<name>
parent_prefix: <PARENT_PREFIX>
---

# Coverage Analysis

## Summary

- Active parent T-IDs: <count>
- Active parent D-IDs: <count>
- Full coverage: <count> (<%>)
- Partial coverage: <count> (<%>)
- Gaps: <count> (<%>)
- Orphans flagged: <count>
- Stale references: <count>

## Coverage Status

| Parent ID | Title | Coverage | Sections | Notes |
|---|---|---|---|---|
| T-<PARENT>-1 | <title> | full | ARCHITECTURE, STACK | — |
| T-<PARENT>-2 | <title> | partial | BRIEF | acceptance criteria not yet derived |
| T-<PARENT>-3 | <title> | gap | — | not addressed; recommendation below |
| D-<PARENT>-1 | <title> | full | OPERATIONS | — |
| D-<PARENT>-2 | <title> | gap | — | not addressed; recommendation below |

## Gaps

### T-<PARENT>-3: <title>
**What's missing:** <description of the gap>
**Recommendation:** <investigate / mark out-of-scope / address in section X>

(Repeat for each gap.)

## Orphans

### ARCHITECTURE § <heading>
**What it says:** <brief excerpt>
**Why orphan:** <doesn't trace to any parent T- or D->
**Recommendation:** <add parent reference / mark as derivation-original>

(Repeat for each orphan.)

## Stale References

### T-<PARENT>-2
**Revised:** <date>
**Referenced in:** BRIEF, ARCHITECTURE
**Recommendation:** Review affected sections via `/ks-review-design` on BRIEF and ARCHITECTURE.

(Repeat for each stale reference.)
```
