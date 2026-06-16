---
name: ks-help
description: List keystone skills grouped by category, or show details for one skill.
category: meta
---

# Keystone Help

In-session skill discoverability. Solves "I forgot what skill X does" without leaving the terminal.

## Invocation

```
/ks-help                          → list all available skills, grouped by category
/ks-help <skill-name>             → detailed info about one skill
/ks-help --context                → only skills applicable to current pwd
/ks-help --type sysdesign         → only skills for the sysdesign artifact type
```

## Workflow

### 1. Scan skill folders

Read frontmatter from every SKILL.md under:
- `<plugin-root>/skills/**/SKILL.md` — universal skills
- `<plugin-root>/templates/artifact-types/*/skills/**/SKILL.md` — type-specific skills

### 2. Apply filters

- `--context` — auto-detect domain type from pwd's CLAUDE.md `keystone_type:` and `artifact_type:` fields; only show skills relevant to that context
- `--type <type>` — only show skills with `category:` matching `derivation:<type>` plus universal skills
- `<skill-name>` argument — print full frontmatter + first 20 lines of SKILL.md body

### 3. Group by category

Categories (in display order):

1. `session` — start-session, close-session
2. `research` — investigate, synthesize, new-domain
3. `derivation` — new-derivation, check-coverage
4. `derivation:sysdesign` — sysdesign-specific (only shown by default if pwd is sysdesign derivation)
5. `derivation:runbook` — runbook-specific (future)
6. `review` — review-design
7. `mutation` — record-thesis, record-decision, record-question, record-cross-reference, record-implication, record-learning
8. `output` — build-presentation, build-showcase
9. `bootstrap` — migrate-domain
10. `meta` — help

### 4. Default output

Table grouped by category. For each skill: slash command + one-line description (from frontmatter `description:`, truncated to ~80 chars).

Type-specific categories not matching pwd are collapsed under "Other types: …" line.

### 5. Specific skill output

When `<skill-name>` provided:
- Print full frontmatter
- Print first 20 lines of SKILL.md body (the workflow header)
- Print "For full details: see `<plugin-root>/skills/<skill>/SKILL.md`"

## Output Format

### Default

```
Keystone Skills

Session
  /ks-start-session              Dashboard at session open
  /ks-close-session              Wrap up: review, update, write note, prep commit

Research
  /ks-investigate                Adversarial investigation of a question or thesis
  /ks-synthesize                 Extract implications from mature thesis
  /ks-new-domain                 Initialize a new research domain

... (etc)

Other types: derivation:runbook (4 skills hidden — pwd not a runbook derivation)
```

### Specific skill

```
keystone-investigate

Slash command: /ks-investigate <Q-ID or T-ID> [--background | --foreground]
Category: research
Description: Run the adversarial investigation engine on a research question or
             thesis point. Use when the user says "investigate Q-...", "let's
             investigate", "review the thesis", or wants to deeply explore a
             claim through multi-agent debate.

Workflow header:
  1. Identify target
  2. Confirm before launch
  3. Detect resume
  4. Mode prompt
  5. Pre-flight
  6. Spawn orchestrator subagent
  ...

For full details: skills/keystone-investigate/SKILL.md
```

## What This Skill Does NOT Do

- Run the skills it lists (just describes them)
- Modify any files (read-only)
- Show internal implementation (just frontmatter + workflow header)
