---
name: ks-record-cross-reference
description: Add or update a cross-domain reference in CROSS-REFERENCES.md.
category: mutation
---

# Record Cross-Reference

Atomic mutation skill for cross-domain dependencies. Branches on intent (add / update). Apply rules from `docs/mutations/cross-reference.md`.

## Detect Intent

From user's message:
- "add a cross-reference" / "this depends on T-X-N in domain Y" → **Add**
- "update the cross-reference for T-X-N" / "the relationship changed" → **Update**

## Inputs (gather conversationally if missing)

### For Add
- source ID — the item in the current domain (e.g., T-NC-3)
- depends_on — list of items in other domains (e.g., T-WM-1, T-WM-3, D-PLT-2)
- nature — one-line description of why source depends on these

Validate:
- All depends_on items exist in their respective domains
- The source ID exists in the current domain
- This relationship isn't already recorded (would be a duplicate)

### For Update
- target source ID
- new depends_on list (or new nature description)
- reason for change

## Apply

Follow `docs/mutations/cross-reference.md § <Add | Update>`. Rule file specifies:
- The relationship table format
- One section per source-domain → target-domain pair
- How to handle multi-domain dependencies (a single source item depending on items in multiple other domains)
- Where to write — both source domain's CROSS-REFERENCES.md AND (optionally) target domain's CROSS-REFERENCES.md for bidirectional visibility

## Bidirectional Update

When a cross-reference is added:
- Source domain's CROSS-REFERENCES.md: add the relationship row
- Target domain's CROSS-REFERENCES.md (in the other domain): add the inverse row noting "this is depended on by..."

This requires writing to a different domain's directory. Plugin permissions cover this.

## What This Skill Does NOT Do

- Update Dependencies fields on the actual items (those go through `/ks-record-thesis` etc.)
- Detect missing cross-references automatically (user invokes when they realize)
- Notify the target domain's owner (keystone is single-user)
