# IMPLICATIONS.md Output Template

Skeleton for IMPLICATIONS.md. Each lens run appends a section.

---

```markdown
---
last_updated: YYYY-MM-DD
---

# Implications — <domain-name>

## <Lens> — <YYYY-MM-DD>

### I-<PREFIX>-1: <title>

**Lens:** <Builder | Investor | Career | General | Custom: "<framing>">
**Confidence:** <HIGH | MEDIUM | LOW>
**Sources:** T-<PREFIX>-<N>, T-<PREFIX>-<M>, D-<PREFIX>-<K>

**Implication:**
<2-3 sentences stating the action / belief / call to act>

**Rationale:**
<Why this follows from the cited sources. 1-2 paragraphs.>

**Caveats:**
<What would invalidate this. What's uncertain. Timeline if applicable.>

---

### I-<PREFIX>-2: <title>

(same shape)
```

## Notes

- Each lens run starts a new `## <Lens> — <date>` section
- IDs continue sequentially across all sections (don't reset per lens)
- A single implication can cite sources from multiple thesis points and design decisions
- The skill writes implications via `/ks-record-implication` per the rules in `docs/mutations/implication.md`
