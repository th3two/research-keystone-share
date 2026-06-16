---
last_updated: 2026-03-10
---

# Cross-References

This document maps dependencies between domains. Updated whenever a cross-domain reference is created or modified.

## Relationship Formats

### Standard Cross-Domain Dependency

```markdown
## research-domain-A -> research-domain-B

| Source | Depends On | Nature |
|--------|-----------|--------|
| T-A-1 | T-B-1, T-B-3 | Description of dependency |
```

### Derivation Relationship

```markdown
## sysdesign-X-platform <- research-domain-X (derived)

| Derived Section | Grounded In | Coverage |
|----------------|-------------|----------|
| BRIEF.md | T-X-1, T-X-3 | full |
| ARCHITECTURE.md | T-X-5 | partial |
| STACK.md | — | gap |
```

---

_No cross-domain references yet. Add them with `/ks-record-cross-reference`._
