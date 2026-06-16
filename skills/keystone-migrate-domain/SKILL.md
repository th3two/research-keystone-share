---
name: ks-migrate-domain
description: One-time migration of an existing keystone domain from the --add-dir model to the plugin model.
category: bootstrap
---

# Migrate Domain (Bootstrap)

One-time migration. Run once per existing domain at plugin adoption time. Idempotent — re-running on a migrated domain is a no-op.

## Invocation

```
/ks-migrate-domain
```

## Workflow

### 1. Precondition

- Pwd is a registered keystone domain (in DOMAIN-REGISTRY.md)
- Halt with helpful error if not

### 2. Detect type

Read CLAUDE.md to determine:
- Research domain (no `parent:` field) or derived domain (has `parent:`)
- For derived: artifact type from existing CLAUDE.md content

### 3. Detect already-migrated state

Check for `keystone_type:` field in CLAUDE.md frontmatter. If present, skill is already migrated — print "already migrated, nothing to do" and exit.

### 4. Migration steps in order

#### Step A: CLAUDE.md trim

- Add `keystone_type:` field to frontmatter (`research-domain` or `derived-domain`)
- For derived: also add `artifact_type:`, `derived_prefix:`, `parent:`, `parent_prefix:`
- Remove `../research-keystone/` path references from body
- Replace workflow pointers like "see SYNTHESIS.md" with "run `/ks-synthesize`"
- Reduce CLAUDE.md to its domain-specific content; pointers to keystone protocols become slash commands

Use `templates/domain-claude.template.md` or `templates/derived-claude.template.md` as the target shape.

#### Step B: `.claude/settings.json` trim

- Remove allow rules referencing `../research-keystone/**`
- Update from `templates/settings.template.json` minimal version
- Domain-specific permissions (writes to its own files, optional WebFetch domain filters) preserved

#### Step C: Sysdesign-specific (skip if not sysdesign)

For sysdesign derivations only:
- Rename `research-briefs/` → `build-clarifications/`
- Rename each `RB-N-<slug>.md` → `BC-N-<slug>.md` inside the renamed directory
- Update internal references in BC files (frontmatter `id:` field, body references)
- Add new fields to BC frontmatter: `status:` (set to OPEN if no resolution exists; RESOLVED if old file had a resolution), `resolution_commit:` (null unless determinable from git log)
- Update any references to "RB-N" in section files (BRIEF.md, etc.) to "BC-N"

#### Step D: Update CROSS-REFERENCES.md (if needed)

If CROSS-REFERENCES.md has any references to renamed RB-N → BC-N, update them.

### 5. Validate

- Load a skill to verify plugin works in this domain. Try `/ks-help --context` and confirm it returns without permission asks.
- Verify CLAUDE.md frontmatter is valid YAML
- Verify settings.json is valid JSON

### 6. Print summary

Show what was migrated:
- Files modified
- Renames (for sysdesign)
- Frontmatter additions
- Manual action item: "Remove `claude --add-dir ../research-keystone` from your shell rc — skill can't modify shell config."

### 7. Optional commit

Ask user: "Commit the migration?" If yes:
- Stage all changes
- Commit message: `[<domain-name>] Migrate to keystone plugin model`
- Confirm with user before commit (memory rule)

## Idempotency

Re-running on already-migrated domain:
- Detects `keystone_type:` in CLAUDE.md → exits early with "already migrated"
- Re-running is safe; no double-renames or duplicate frontmatter

## Inputs / Preconditions

- Pwd is a registered keystone domain
- Plugin installed at user level

## Outputs

- Updated `CLAUDE.md` (trimmed, frontmatter expanded)
- Updated `.claude/settings.json` (trimmed)
- For sysdesign: renamed directory + files
- For sysdesign: BC files with new `status:` and `resolution_commit:` fields
- Optional commit (after user yes)

## What This Skill Does NOT Do

- Modify the user's shell config (suggests manually removing `--add-dir`)
- Re-derive the domain (just rewires what's there)
- Run coverage analysis on derived domains (suggest `/ks-check-coverage` after migration)
- Trigger a design review (separate workflow)
