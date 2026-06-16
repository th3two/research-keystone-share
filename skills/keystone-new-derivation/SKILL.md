---
name: ks-new-derivation
description: Scaffold a derived artifact (sysdesign, runbook, etc.) from a mature research domain.
category: derivation
---

# New Derivation

Scaffold a Tier 2 artifact (system design, runbook, etc.) from a Tier 1 research domain. Sister to `/ks-new-domain` — same `new-` verb, same general shape, different tier.

## Invocation

```
/ks-new-derivation [<artifact-type> <name>]
```

If args omitted, skill asks interactively.

## Workflow

### 1. Identify parent

If pwd is a research domain, default to it. Otherwise list candidates from DOMAIN-REGISTRY.md and ask.

### 2. Verify parent maturity

Read parent THESIS.md — count active thesis points. Recommend ≥5 active before deriving.

- <5 active → warn, offer to proceed anyway
- ≥5 active → proceed

### 3. Choose artifact type

Read available types from `templates/artifact-types/` inside the plugin (currently `system-design`, `runbook`; more to come). Show menu with brief descriptions from each type's `type.md`.

### 4. Determine name and prefix

- **Name:** `<type-slug>-<name>` (e.g., `sysdesign-tokenized-platform`)
- **Prefix:** parent prefix + type abbreviation from `templates/artifact-types/<type>/type.md`. Example: `NC` (Newcore parent) + `SD` (system-design) = `NCSD`.
- Check DOMAIN-REGISTRY.md for collisions; iterate.

### 5. Confirm location

Default: parent of keystone repo (alongside the parent research domain). Offer alternative.

### 6. Scaffold the directory

Copy templates from inside the plugin:

| Source | Target | Substitutions |
|---|---|---|
| `templates/derived-claude.template.md` | `CLAUDE.md` | parent prefix, derived prefix, artifact type, `keystone_type: derived-domain` |
| `templates/artifact-types/<type>/section-templates/*.md` | section files (e.g., BRIEF.md, ARCHITECTURE.md) | empty templates |
| `templates/coverage.template.md` | `COVERAGE.md` | parent T-IDs listed but not analyzed yet |
| `templates/settings.template.json` | `.claude/settings.json` | minimal — no keystone path references |

Plus `.gitkeep` files for: `adversarial/`, `session-notes/`, `deep-dives/`, `build-clarifications/` (sysdesign only).

### 7. Verify prerequisites

Each artifact type's `type.md` defines parent prerequisites (e.g., system-design requires DESIGN-DECISIONS.md). Check parent meets them. Halt with the prerequisite list if not.

If parent has DESIGN-DECISIONS.md → auto-include as fixed constraints in derived CLAUDE.md.

### 8. Register in DOMAIN-REGISTRY.md

Append a row with parent and type filled in:

```
| <DERIVED_PREFIX> | <type-slug>-<name> | <description> | research-domain-<parent-name> | <type> | 🟡 Initialized | <YYYY-MM-DD> |
```

Update `domain_count` and `last_updated`.

### 9. Cascade: coverage check

Auto-prompt: "Run `/ks-check-coverage` now to populate COVERAGE.md against parent thesis?" User can defer if they want to write some sections first, but recommended to do it now.

### 10. Initial git

- `git init` in the new derivation
- Stage all files
- Draft `[<type-slug>-<name>] Initialize <type> derivation: <one-line>` commit
- Confirm with user before commit (memory rule)

### 11. Final summary

Show what was created. Suggest:

```
cd <new-derivation> && /ks-start-session
```

## Cascading Effects

- After scaffold complete → automatic prompt to run `/ks-check-coverage`
- Parent has DESIGN-DECISIONS.md → auto-included as constraints in derived CLAUDE.md
- Artifact type prerequisites unmet (per `type.md`) → halt with prerequisite list

## Frontmatter Convention

The new derived CLAUDE.md must include:

```yaml
---
keystone_type: derived-domain
artifact_type: <system-design | runbook | ...>
derived_prefix: <DERIVED_PREFIX>
parent: research-domain-<name>
parent_prefix: <PARENT_PREFIX>
---
```

This is what hooks and skills use to detect type and route correctly.

## What This Skill Does NOT Do

- Run coverage analysis inline (cascade to `/ks-check-coverage`)
- Initial design review (separate workflow `/ks-review-design`)
- Populate section content (sections scaffold empty; content emerges from real work)
- Build pipeline setup (`/ks-sysdesign-build-pipeline` for sysdesign — currently deferred)
