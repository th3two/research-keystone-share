---
name: ks-record-implication
description: Add or revise an implication in IMPLICATIONS.md.
category: mutation
---

# Record Implication

Atomic mutation skill for implications. Branches on intent (add / revise). Apply rules from `docs/mutations/implication.md`.

## Detect Intent

From user's message:
- "add an implication" / "build X" (in synthesis context) / "implication: ..." → **Add**
- "revise I-WM-3" / "update I-WM-3" → **Revise**

## Inputs (gather conversationally if missing)

### For Add
- statement — the implication itself (2-3 sentences stating what to do / what changes)
- lens — Builder / Investor / Career / General / Custom
- sources — T-/D- IDs that ground the implication
- confidence — HIGH / MEDIUM / LOW
- caveats — what would invalidate the implication; timeline if applicable

### For Revise
- target ID
- changed fields (statement, sources, confidence, caveats)
- reason for revision

## Apply

Follow `docs/mutations/implication.md § <Add | Revise>`. Rule file specifies:
- ID assignment (sequential within domain)
- Lens-tagged section structure in IMPLICATIONS.md (one section per lens run, IDs continue across)
- Source citation format
- Confidence values

## Most Common Caller

This skill is most often invoked by `/ks-synthesize`, which generates implications from thesis points and writes each via this mutation skill. It can also be invoked directly when the user wants to record a one-off implication outside a synthesis run.

## What This Skill Does NOT Do

- Generate implications from scratch (that's `/ks-synthesize`)
- Validate the lens framing (skill writes whatever lens is provided)
- Auto-update source thesis points' Dependencies (implications cite sources but don't create back-references)
