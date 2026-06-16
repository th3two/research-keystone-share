---
keystone_type: keystone
name: research-keystone
---

# CLAUDE.md — Keystone (the plugin itself)

This is the research-keystone plugin repo. Skills, agents, hooks, slash commands, and rule files live here. Domains and derivations consume them via the installed plugin.

When working IN this repo (editing protocols, adding skills), normal permissions apply. When working IN a domain (research or derived), the plugin's surface is what runs.

## Quick Reference

- **List skills:** `/ks-help`
- **Set up a new domain:** `/ks-new-domain`
- **Migrate an existing domain to plugin model:** `/ks-migrate-domain`

Domain-specific commands appear in the relevant domain's CLAUDE.md.

## ID Conventions

Format: `<Type>-<Domain>-<Number>`

| Prefix | Type |
|---|---|
| T | Thesis point |
| D | Decision |
| Q | Open question |
| I | Implication |
| H | History (superseded) |
| BC | Build clarification (sysdesign-specific) |

IDs are **permanent** and never reused. Numbers are sequential within type and domain. Domain prefixes registered in `DOMAIN-REGISTRY.md`. Derived domains use compound prefixes: parent prefix + type abbreviation.

## Quality Tests

### Thesis points

- One claim per point. If two independent assertions, split.
- Direct, assertive language. No hedging. If the claim can't be stated plainly, it's an open question.
- Narrative states the belief and its justification. Detail in linked deep-dives.
- Evidence: max 5 bullets. Link to `deep-dives/` for depth, not raw adversarial outputs.
- Exactly one `category:` from THESIS.md frontmatter registry. Max 8 categories per domain.

### Decisions (three tests, must pass all)

1. **Eliminates options** — a builder reads it and knows what NOT to build.
2. **Was a choice** — other reasonable options existed.
3. **Testable against a design** — you can check compliance against a spec.

If empirical → it's a thesis. If derivable from thesis → it's an implication. If too vague to test → it's a principle (narrative or deep-dive).

## Voice & Tone

Plain English. Short sentences. Concrete over abstract.

- **Sentence cap:** 25 words.
- **Paragraph cap (in thesis points and questions):** 4 sentences.
- **Word budgets:** Thesis narrative 250 words. Open question context 100 words. Session note total 300 words.
- **Banned:** "the central tension", "it is worth noting", "this suggests that", "in other words", "substantially addressed". State the thing directly.
- **No hedge statuses.** Open or resolved — nothing in between. If 80% done, resolve and spawn a tighter question for the remainder.
- **No accumulation on questions.** When a question narrows, rewrite the question itself. No "Resolution Progress" / "Narrowed Focus" sections.

## Architecture

```
research-keystone/                    ← this plugin
├── plugin.json
├── skills/                           ← universal workflow skills
├── agents/                           ← subagent definitions (~26 agents)
├── commands/                         ← slash commands
├── hooks/                            ← event hooks
├── docs/                             ← human-readable spec + mutation rules
│   ├── ADVERSARIAL.md
│   ├── SYNTHESIS.md
│   ├── DERIVATION.md
│   ├── DESIGN-REVIEW.md
│   ├── BUILD-PIPELINE.md
│   ├── BUILD-CLARIFICATION-HANDLING.md
│   ├── PRESENTATION.md
│   ├── SYSDESIGN-PRESENTATION.md
│   ├── SHOWCASE.md
│   └── mutations/                    ← rule files per entity type
├── templates/
│   ├── domain-claude.template.md
│   ├── derived-claude.template.md
│   └── artifact-types/<type>/
│       ├── type.md / quality.md / learnings.md / review-config.md
│       └── skills/                   ← type-specific skills (e.g., sysdesign)
├── DOMAIN-REGISTRY.md                ← cross-domain index
└── CROSS-REFERENCES.md               ← cross-domain dependency map
```

## Where Things Live

- **Workflow logic** → `skills/<name>/SKILL.md`
- **Subagent prompts** → `agents/<name>.md`
- **Mutation rules** → `docs/mutations/<entity>.md`
- **Human-readable spec** → `docs/<protocol>.md`
- **Type-specific skills and templates** → `templates/artifact-types/<type>/`

For details on any specific protocol, read the matching file in `docs/`.
