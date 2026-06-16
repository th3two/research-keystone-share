---
name: ks-new-domain
description: Initialize a new research domain repo from scratch via the Domain Brief.
category: research
---

# New Research Domain

Scaffold a Tier 1 research domain. Asks the Domain Brief, derives a name+prefix, builds the file structure, seeds the first questions, registers in the keystone, optionally commits.

## Workflow

### 1. Domain Brief intake

Ask one question at a time (more conversational than paste-all):

1. **What triggered this domain?** Why research this *now*?
2. **What's the scope boundary?** What's in and explicitly out?
3. **What's the intended outcome?** Business, investment thesis, technical decision?
4. **Any known constraints or dependencies?** Regulations, timelines, other domains?

Allow paste-all if the user provides a multi-paragraph brief upfront.

See `domain-brief.template.md` for prompt phrasing and how to use answers.

### 2. Propose name and prefix

- Name: derive `research-domain-<name>` slug from the brief
- Prefix: 2-4 uppercase letters
- Read DOMAIN-REGISTRY.md (in keystone repo); halt if collision; iterate with user

### 3. Confirm location

Default: parent directory of the keystone repo (`<keystone-parent>/research-domain-<name>/`). Offer alternative if pwd is elsewhere.

### 4. Scaffold the repo

Copy templates from inside the plugin (`templates/`) into the new directory:

| Source template | Target file | Substitutions |
|---|---|---|
| `templates/domain-claude.template.md` | `CLAUDE.md` | Brief answers, prefix, `keystone_type: research-domain` |
| `templates/thesis.template.md` | `THESIS.md` | Frontmatter with 2-4 categories derived from scope |
| `templates/decisions.template.md` | `DECISIONS.md` | Empty body |
| `templates/open-questions.template.md` | `OPEN-QUESTIONS.md` | 3-5 seed questions from the brief |
| `templates/history.template.md` | `HISTORY.md` | Empty body |
| `templates/cross-references.template.md` | `CROSS-REFERENCES.md` | Empty body |
| `templates/settings.template.json` | `.claude/settings.json` | Domain-specific permissions only |

Plus `deep-dives/.gitkeep` and `session-notes/.gitkeep` directories.

### 5. Seed open questions

Generate 3-5 Q-`<PREFIX>`-N entries from the Domain Brief. Each via `/ks-record-question` for consistency.

### 6. Register in DOMAIN-REGISTRY.md

Append a row to the registry table:

```
| <PREFIX> | research-domain-<name> | <brief description> | — | — | 🟡 Initialized | <YYYY-MM-DD> |
```

Update the `domain_count` and `last_updated` fields in the frontmatter.

### 7. Initial git

- `git init` in the new domain (each domain is its own repo)
- Stage all files
- Draft `[research-domain-<name>] Initialize domain: <one-line summary>` commit
- **Confirm with user before committing** (memory rule)

### 8. Final summary

Show what was created. Suggest next step:

```
cd <new-domain> && /ks-start-session
```

## Cascading Effects

- If brief mentions topics that overlap an existing domain → flag, propose `/ks-record-cross-reference` later (no targets yet to reference)
- After scaffold complete → suggest `/ks-start-session` as next step
- If brief includes specific named open questions → seed them via `/ks-record-question`

## Frontmatter Convention

The new CLAUDE.md must include:

```yaml
---
keystone_type: research-domain
prefix: <PREFIX>
name: research-domain-<name>
---
```

This frontmatter is what the SessionStart hook (H1) and `/ks-help --context` use for type detection.

## What This Skill Does NOT Do

- Run an initial investigation (suggest `/ks-investigate` later)
- Set up a derivation (`/ks-new-derivation` is separate)
- Add the first thesis point (user invokes `/ks-record-thesis` after some research)
