<p align="center">
  <img src="https://img.shields.io/badge/protocol-Claude_Code-5a32a8?style=for-the-badge&labelColor=06060e" alt="Protocol: Claude Code" />
  <img src="https://img.shields.io/badge/plugin-research--keystone-f59e0b?style=for-the-badge&labelColor=06060e" alt="Plugin: research-keystone" />
  <img src="https://img.shields.io/badge/engine-multi--agent-34d399?style=for-the-badge&labelColor=06060e" alt="Engine: multi-agent" />
</p>

<h1 align="center">
  Research Keystone
</h1>

<p align="center">
  <strong>A Claude Code plugin for structured research and design.</strong><br/>
  Turns open questions into high-conviction thesis points through adversarial investigation,<br/>
  synthesizes actionable implications, and scaffolds derived artifacts (system designs, runbooks)<br/>
  with traceability back to research.
</p>

<p align="center">
  <a href="showcase/index.html"><strong>View the Interactive Showcase →</strong></a>
</p>

---

## What Is It

Research Keystone is a **Claude Code plugin** that gives you a complete research methodology:

- **Research domains** (Tier 1) — investigate questions, build a thesis, synthesize implications.
- **Derived artifacts** (Tier 2) — system designs, runbooks, etc., grounded by ID reference to parent thesis points.
- **Adversarial investigation** — six-agent debate engine that stress-tests every claim.
- **Multi-agent design review** — autonomous discovery → triage → resolution → audit pipeline.
- **Mutation lifecycle** — every change (thesis, decision, question, cross-reference, implication) flows through canonical mutation skills with rule files as single source of truth.

## Install

No clone required. In any Claude Code session (any directory):

### 1. Add the marketplace from GitHub

```
/plugin marketplace add th3two/research-keystone-share
```

The repo doubles as a single-plugin marketplace — its `.claude-plugin/marketplace.json` lists the keystone plugin alongside `.claude-plugin/plugin.json`.

### 2. Install the plugin

```
/plugin install research-keystone@research-keystone
```

(`<plugin-name>@<marketplace-name>` — both are `research-keystone`. The marketplace name comes from `marketplace.json`'s `name` field, not the repo name.)

That's it. The plugin is now permanent across all sessions. Skills, agents, hooks, and slash commands are available in any directory you open Claude in. Verify with `/ks-help`.

### Local clone (alternative)

If you'd rather work from a local checkout:

```bash
git clone https://github.com/th3two/research-keystone-share ~/research/research-keystone
```

Then `/plugin marketplace add ~/research/research-keystone` and install as above.

### Updating the plugin

After pulling new changes from this repo:

```
/plugin marketplace update research-keystone
/plugin install research-keystone@research-keystone --force
```

Or simply: `/reload-plugins` for hot-reload of skills/agents/hooks during active development.

### Dev mode (alternative)

If you're actively developing the plugin and want fastest iteration without committing changes to the marketplace, launch Claude with:

```bash
claude --plugin-dir ~/research/research-keystone
```

This loads the plugin for one session only.

## Quick Start

### Create a new research domain

```
/ks-new-domain
```

Walks you through the Domain Brief (trigger / scope / outcome / constraints), scaffolds the repo, seeds initial open questions, and registers the domain.

### Run a session

```bash
cd research-domain-<your-domain>
claude
```

The session-start hook auto-loads the dashboard. Pick a focus from the open questions and:

```
/ks-investigate Q-<id>
```

Spawns the six-agent adversarial engine. Findings cascade into thesis points, cross-references, and new questions automatically.

### Synthesize implications

```
/ks-synthesize
```

Pick a lens (Builder / Investor / Career / General / Custom). Get actionable I- entries linked back to source thesis.

### Derive a system design from research

```
/ks-new-derivation system-design <name>
```

Scaffolds a Tier 2 artifact with sections, COVERAGE.md against parent thesis, and ID-prefixed structure.

### Review a derived artifact

```
/ks-review-design
```

Autonomous multi-agent review: discovery → triage → resolution → normalization → audit. Runs in foreground or background.

## Slash Commands

Type `/ks-` in any keystone domain to see the full surface, or:

```
/ks-help
```

Common commands:

| Command | Purpose |
|---|---|
| `/ks-start-session` | Dashboard at session open (auto-runs via hook) |
| `/ks-close-session` | Update files, write session note, prep commit |
| `/ks-new-domain` | Initialize a new research domain |
| `/ks-investigate` | Adversarial investigation of a question or thesis review |
| `/ks-synthesize` | Extract implications from mature thesis |
| `/ks-new-derivation` | Scaffold a derived artifact (sysdesign, runbook) |
| `/ks-review-design` | Multi-agent adversarial design review |
| `/ks-record-thesis` | Add / revise / supersede a thesis point |
| `/ks-record-decision` | Add / revise / override / retire a decision |
| `/ks-record-question` | Add / revise / resolve an open question |
| `/ks-record-implication` | Add / revise an implication |
| `/ks-record-cross-reference` | Add / update cross-domain dependency |
| `/ks-record-learning` | Record a design learning rule |
| `/ks-check-coverage` | Re-analyze derivation coverage against parent |
| `/ks-build-presentation` | Build presentation (auto-routes by artifact type) |
| `/ks-build-showcase` | Update the cross-domain showcase index |
| `/ks-sysdesign-triage-clarification` | Triage build clarifications (sysdesign-specific) |
| `/ks-migrate-domain` | One-time migration for pre-plugin domains |

## Architecture

```
research-keystone/                          ← The plugin (single source of truth)
├── .claude-plugin/
│   ├── plugin.json                         ← Plugin manifest
│   └── marketplace.json                    ← Marketplace manifest (lists this plugin)
├── skills/                                 ← Universal workflow skills
├── agents/                                 ← Subagent definitions
├── commands/                               ← Slash command files
├── hooks/                                  ← Event hooks (SessionStart, etc.)
├── docs/                                   ← Human-readable spec
│   ├── ADVERSARIAL.md
│   ├── SYNTHESIS.md
│   ├── DERIVATION.md
│   ├── DESIGN-REVIEW.md
│   ├── BUILD-CLARIFICATION-HANDLING.md
│   └── mutations/                          ← Rule files (one per entity type)
├── templates/
│   ├── domain-claude.template.md
│   ├── derived-claude.template.md
│   └── artifact-types/
│       └── system-design/
│           ├── type.md / quality.md / learnings.md / review-config.md
│           └── skills/                     ← Type-specific skills
├── browser/                                ← Showcase site (generated)
├── DOMAIN-REGISTRY.md                      ← Cross-domain index
└── CROSS-REFERENCES.md                     ← Cross-domain dependency map

research-domain-<name>/                     ← Tier 1 (one repo per research area)
├── CLAUDE.md (with keystone_type: research-domain)
├── THESIS.md, DECISIONS.md, HISTORY.md
├── OPEN-QUESTIONS.md, IMPLICATIONS.md
├── CROSS-REFERENCES.md
├── deep-dives/, session-notes/, adversarial/
└── presentation/

<type-slug>-<name>/                         ← Tier 2 (derived from research-domain-<x>)
├── CLAUDE.md (with keystone_type: derived-domain, artifact_type: <type>)
├── COVERAGE.md                             ← traces sections to parent T-IDs
├── <section>.md per artifact-type spec     ← e.g. BRIEF, ARCHITECTURE, STACK, OPERATIONS, SECURITY, SPEC
├── adversarial/, build-clarifications/
└── presentation/
```

## ID System

Every item gets a permanent, never-reused ID. Format: `<Type>-<Domain>-<Number>`.

| Prefix | Type |
|---|---|
| T | Thesis point |
| D | Decision |
| Q | Open question |
| I | Implication |
| H | History (superseded) |
| BC | Build clarification (sysdesign-specific) |

Domain prefixes registered in [DOMAIN-REGISTRY.md](DOMAIN-REGISTRY.md). Derived domains use compound prefixes: parent prefix + type abbreviation (e.g., NC + SD = NCSD).

## Showcase

The **[Interactive Showcase](showcase/index.html)** is a self-contained HTML slide deck demonstrating the system with animated terminal demos. Open in any browser.

The **[Research Browser](browser/index.html)** is a client-side navigator for research files (Chrome/Edge only). Open `browser/index.html`, point it at your research directory, and browse visually.

## License

Private research system. Not open source.
