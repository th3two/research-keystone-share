# Mutation Rules: Cross-References

Single source of truth for cross-reference mutations. Loaded by `/ks-record-cross-reference`.

---

## Within a Domain vs Across Domains

- **Within a domain:** Use short ID (`T-BNK-1`, `D-BNK-3`). These don't need CROSS-REFERENCES.md entries — the Dependencies field on the source item is sufficient.
- **Across domains:** Use full ID (`T-WM-3`, `D-PLT-2`). These DO need a CROSS-REFERENCES.md entry to make the dependency discoverable from both ends.

This skill handles cross-domain cross-references only.

---

## CROSS-REFERENCES.md Structure

```markdown
---
last_updated: YYYY-MM-DD
---

# Cross-References: <domain-name>

## research-domain-<source> → research-domain-<target>

| Source | Depends On | Nature |
|--------|-----------|--------|
| T-SRC-1 | T-TGT-1, T-TGT-3 | <one-line description> |
| D-SRC-2 | T-TGT-5 | <one-line description> |

## research-domain-<source> → <derived-target>

(same table format)

## <derived-source> → research-domain-<target>

(same table format)
```

One section per source-domain → target-domain pair. Within each section, one row per source item with its target dependencies.

---

## Add

### Inputs

- source ID (in current domain) — e.g., T-NC-3
- depends_on — list of items in other domains (e.g., T-WM-1, D-PLT-2)
- nature — one-line description of why source depends on these

### Validation

- Verify source ID exists in current domain
- Verify each depends_on item exists in its target domain (read DOMAIN-REGISTRY.md, resolve target path, check the item exists)
- Halt if any item is missing

### Direction

Dependencies are one-directional: "this item assumes these are true." Recorded on the source side. The target items don't get an inverse field (no "supports" field to maintain).

### Workflow

1. Determine target domain(s) from the depends_on items
2. For each unique target domain:
   - Add or update the section "## <source-domain> → <target-domain>"
   - Append a row to the relationship table
3. Update `last_updated` in frontmatter

### Bidirectional Visibility (optional but recommended)

After writing the source-domain entry, also write to target-domain's CROSS-REFERENCES.md:

- Section: "## <target-domain> ← <source-domain> (incoming dependencies)"
- Same table format, but indicates target items being depended upon by source

This makes cross-references discoverable from both ends. The plugin's permissions allow writes to other domains' CROSS-REFERENCES.md for this purpose.

---

## Update

### When to Update

- Source's depends_on list changes (added or removed dependencies)
- Nature description changes
- Source or target ID changes (e.g., due to supersede)

### Workflow

1. Find the existing row in the source's section
2. Update the row in place
3. Update `last_updated`
4. If bidirectional: update target-domain's incoming dependencies section too

---

## Cascade After Supersede

When a thesis or decision is superseded:
- Find all CROSS-REFERENCES.md entries that reference the old ID (in any domain)
- Update them to the new ID
- Skill `/ks-record-thesis` (supersede flow) calls this skill to update cross-references
