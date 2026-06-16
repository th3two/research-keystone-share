---
name: ks-record-learning
description: Record a design learning rule in learnings.md for the current artifact type.
category: mutation
---

# Record Learning

Record a design learning rule in `templates/artifact-types/<type>/learnings.md`. Both a workflow skill (entry point for adding learnings) and a mutation skill (applies the rules in `docs/mutations/learning.md`).

## Invocation

```
/ks-record-learning
```

## Workflow

### 1. Determine artifact type

- If pwd is a derived domain → auto-detect from `artifact_type:` in derived CLAUDE.md frontmatter
- If standalone invocation → ask which artifact type the learning applies to

### 2. Gather inputs

Conversationally gather:

- **Section** — which design section the learning applies to (e.g., ARCHITECTURE, BRIEF, etc.) or "General" for cross-section
- **Rule statement** — the bar that should be checked
- **Why it matters** — short rationale (1-2 sentences)
- **Anti-pattern example** — what triggers the rule (a representative case from past reviews)
- **Source** — review NNN where this was first surfaced, or "user-driven" if no source review

### 3. Write to learnings.md

Append the learning to `templates/artifact-types/<type>/learnings.md` under the right section header. Apply rules from `docs/mutations/learning.md`.

### 4. Confirm

Show the user what was written and which section it landed in.

## Cascading Effects

- After write → suggest re-running `/ks-review-design` on the most recent derivation to validate the new learning catches what it should
- If source review NNN provided → cross-link from `learnings.md` back to the originating review file

## Inputs / Preconditions

- Plugin installed
- An artifact type chosen (auto-detected or asked)
- Plugin can write to `templates/artifact-types/**` (covered by plugin-level permissions)

## Outputs

- Updated `templates/artifact-types/<type>/learnings.md` inside the plugin/keystone repo

## Architectural Note

This skill is **both** workflow AND mutation. Doesn't need a separate `m6` mutation skill because:
- Already named with `record-` matching mutation convention
- Recording a learning is the primary user action, not a sub-step of a larger workflow
- Avoids inflating the mutation list

## Rule File

`docs/mutations/learning.md` defines:
- Required fields per learning entry
- How sections in `learnings.md` are organized
- Format for the rule statement / why / anti-pattern blocks
- How learnings are referenced by review agents
