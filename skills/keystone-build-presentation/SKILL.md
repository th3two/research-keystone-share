---
name: ks-build-presentation
description: Build a presentation from the current artifact (slides for research domains, HTML reference doc for sysdesign).
category: output
---

# Build Presentation

Single skill that auto-routes based on artifact type. Output goes to `presentation/index.html`.

## Invocation

```
/ks-build-presentation
```

## Workflow

### 1. Detect artifact type

Read CLAUDE.md frontmatter:
- `keystone_type: research-domain` → research-presentation path
- `keystone_type: derived-domain` → check `artifact_type:` (system-design / runbook / etc.)

### 2. Route

#### Research-domain path

a. **Preconditions:** ≥3 active thesis points; optionally IMPLICATIONS.md if user wants implications-focused deck.

b. **Ask narrative angle:**
- "Thesis-focused" — claims + evidence
- "Implications-focused" — what to do about it (requires IMPLICATIONS.md)
- "Both"

If only THESIS.md exists, default to thesis-focused.

c. **Ask audience tuning** (optional): free-form prompt like "for investors", "for engineers". Passed through to `/frontend-slides`.

d. **Invoke `/frontend-slides`** with constructed prompt: chosen content (thesis points / implications), narrative arc, audience cue, voice rules from CLAUDE.md.

e. `/frontend-slides` produces `presentation/index.html`.

#### Sysdesign-derivation path

a. **Preconditions:** all 6 section files have content beyond template; COVERAGE.md current; parent THESIS.md accessible.

b. **Generate section fragments:** for each section file (BRIEF.md, ARCHITECTURE.md, STACK.md, OPERATIONS.md, SECURITY.md, SPEC.md), produce `<sysdesign>/.gen-<section>.html` with cross-reference resolution (T- and D- IDs become hover/click links to parent).

c. **Generate metadata:** `<sysdesign>/.gen-meta.json` with parent-domain link, last-modified per section, coverage status.

d. **Run `scripts/assemble-sysdesign.py`** (existing script in keystone) which merges fragments + metadata + the HTML template into `presentation/index.html` and cleans up intermediates.

#### Other derived types (runbook, etc.)

For now: same as sysdesign path but with type-specific section list. Future: each type may bring its own assembler script (kept in `templates/artifact-types/<type>/scripts/`).

### 3. Final output

Both paths produce `presentation/index.html`. Skill prints the path and offers to open in browser.

## Cascading Effects

- After build → suggest `/ks-build-showcase` to update the cross-domain showcase
- Sysdesign with outdated sections (drift detected during fragment generation) → suggest `/ks-review-design` on those sections
- Research with empty IMPLICATIONS.md → suggest `/ks-synthesize` for implications-focused version next

## Inputs / Preconditions

- Pwd is research or derived domain
- Type-specific preconditions per path
- `/frontend-slides` available for research mode

## Outputs

- `presentation/index.html`
- Sysdesign mode: intermediate `.gen-*.html` fragments and `.gen-meta.json` (cleaned up post-assembly)

## Supporting Files

```
skills/keystone-build-presentation/
├── SKILL.md
├── narrative-templates/
│   ├── research-thesis.md
│   ├── research-implications.md
│   └── research-both.md
└── sysdesign-presentation.template.html    ← HTML shell for sysdesign mode
```

The existing `scripts/assemble-sysdesign.py` is the canonical sysdesign assembler — stays.

## What This Skill Does NOT Do

- Render slides directly for research mode (`/frontend-slides` does that)
- Assemble sysdesign HTML directly (script does that)
- Update the cross-domain showcase (`/ks-build-showcase` does that, cascaded)
- Host or serve the output (user's responsibility)
