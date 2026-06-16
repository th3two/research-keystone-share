# Mutation Rules: Implications

Single source of truth for implication mutations. Loaded by `/ks-record-implication`.

---

## Where Implications Live

`IMPLICATIONS.md` in the current domain. Created on first synthesis run (by `/ks-synthesize`).

Structure:

```markdown
---
last_updated: YYYY-MM-DD
---

# Implications — <domain-name>

## <Lens> — <YYYY-MM-DD>

(implications from this lens run, in ID order)

## <Lens> — <later YYYY-MM-DD>

(implications from later lens run; IDs continue sequentially)
```

Each lens run starts a new section. IDs continue across all sections — they don't reset per lens.

---

## Add

### ID Assignment

- Read IMPLICATIONS.md across all sections
- Find max existing I-`<DOMAIN>`-N
- Assign next sequential N

### Required Body Per Implication

```markdown
### I-<DOMAIN>-<N>: <title>

**Lens:** <Builder | Investor | Career | General | Custom: "<framing>">
**Confidence:** <HIGH | MEDIUM | LOW>
**Created:** YYYY-MM-DD
**Sources:** T-<DOMAIN>-<N>, T-<DOMAIN>-<M>, D-<DOMAIN>-<K>

**Implication:**
<2-3 sentences stating the action / belief / call to act>

**Rationale:**
<Why this follows from the cited sources. 1-2 paragraphs.>

**Caveats:**
<What would invalidate this. What's uncertain. Timeline if applicable.>
```

### Validation

- Each `Sources` ID must exist (T- in THESIS.md, D- in DECISIONS.md or DESIGN-DECISIONS.md)
- Halt if any are missing
- Lens must be one of: Builder, Investor, Career, General, Custom (with framing text)

---

## Revise

Same shape as other revisions: change content, update `last_revised`, show diff, write.

Re-validate sources still exist.

---

## Lens-Tagged Sections

When `/ks-synthesize` runs, it knows which lens applies and writes implications to the corresponding section. This skill (`/ks-record-implication`) writes to the LATEST section matching the lens, OR creates a new section if today's date warrants one.

If invoked outside a synthesis run (e.g., user adds a one-off implication):
- Use the latest lens section that matches the requested lens
- Or create a new "## <Lens> — <today>" section

---

## Cross-Reference From Sources Back

Implications cite their sources but don't create back-references. The rationale: thesis points are stable beliefs; implications are downstream consequences. The arrow runs from source to implication, not vice versa.

If a thesis point is superseded after an implication cites it:
- The implication's `Sources` list still references the old ID
- Skill suggests revising the implication during the supersede cascade
- User decides whether to revise or retire the implication
