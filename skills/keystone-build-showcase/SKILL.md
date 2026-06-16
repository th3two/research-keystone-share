---
name: ks-build-showcase
description: Build or refresh the cross-domain HTML showcase index from DOMAIN-REGISTRY.md.
category: output
---

# Build Showcase

Generate or update the cross-domain showcase site at `<keystone>/browser/index.html`. Universal — invocable from any directory.

## Invocation

```
/ks-build-showcase
```

## Workflow

### 1. Read DOMAIN-REGISTRY.md

Source of truth for what domains and derivations exist.

### 2. For each registered domain

- Read CLAUDE.md (scope, purpose)
- Count active items: T-, D-, Q- (priority breakdown), I-, H-
- Note status from registry (Initialized / Active / Mature / Paused / Archived)
- For derivations: link to parent, surface coverage status from COVERAGE.md (`last_analysis`, `last_parent_change`)
- For research domains: link to all derivations spawned from it
- Capture last-modified timestamp from latest session note

### 3. Generate index page

`<keystone>/browser/index.html`. Sections:

- **Research domains (Tier 1)** — table with prefix, name, description, status, item counts, last activity
- **Derived artifacts (Tier 2)** — grouped by parent, with coverage status badge
- **Cross-references graph** (optional, with `--with-graph` flag) — visualize the relationship graph

### 4. Generate per-domain detail pages

`<keystone>/browser/domains/<prefix>.html` per registered domain. Includes:
- Domain metadata (scope, status, dates)
- Stats: item counts, recent activity
- Links to: showcase, presentation (if exists), parent or derivations
- Recent session notes (last 5)

### 5. Static assets

Update `<keystone>/browser/static/*` (CSS/JS) as needed. Existing assets stay; new ones added.

### 6. Open

Print path; offer to open `<keystone>/browser/index.html` in browser.

## Cascading Effects

- Stale COVERAGE.md (>30 days `last_analysis`) → flag in showcase, suggest `/ks-check-coverage` for those domains
- Dormant domain (>60 days no session) → flag as "dormant" in status

## Inputs / Preconditions

- DOMAIN-REGISTRY.md exists
- Plugin can write to `<keystone>/browser/` (plugin-level permission)
- Each registered domain accessible via path

## Outputs

- `<keystone>/browser/index.html`
- `<keystone>/browser/domains/<prefix>.html` per domain
- `<keystone>/browser/static/*` updated as needed

## Supporting Files

```
skills/keystone-build-showcase/
├── SKILL.md
└── showcase.template.html      ← HTML shell for the index
```

## What This Skill Does NOT Do

- Update individual domain content (per-domain skills handle that)
- Coverage staleness analysis (`/ks-check-coverage` does that — showcase only flags from existing COVERAGE.md)
- Hosting / serving the site (user's responsibility)
- Per-presentation embedding (`/ks-build-presentation` makes those; this aggregates them)
- Auto-rebuild on domain changes (user-invoked only)
