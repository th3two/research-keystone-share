---
domain: keystone
last_updated: 2026-02-19
active_decisions: 5
---

# Keystone — Structural Decisions

Decisions governing the architecture and conventions of the Keystone research system.

---

## D-KS-1: Separate repos per domain, not a monorepo

**Made:** 2026-02-19
**Rationale:** Separate repos provide independent access control per domain, clean scoping for agents and collaborators, no painful splits as domains grow, and each domain remains self-contained. The cost is slightly more overhead managing multiple repos, offset by Claude Code making multi-repo work trivial.

**Alternatives Considered:**
- Monorepo with directories per domain — simpler cross-referencing via relative links, but access control is all-or-nothing, scaling to many domains gets unwieldy, and splitting later is painful.

---

## D-KS-2: Separate DECISIONS.md and HISTORY.md rather than a unified changelog

**Made:** 2026-02-19
**Rationale:** A unified CHANGELOG.md would require reading the entire log to understand current decisions. Separate files keep THESIS.md and DECISIONS.md focused on current state. HISTORY.md preserves superseded items with full rationale and git links, providing a readable narrative of how thinking evolved without cluttering active documents.

**Alternatives Considered:**
- Single CHANGELOG.md merging decisions and history — fewer files to maintain, but current decisions get buried in chronological noise.

---

## D-KS-3: Stable ID system (T/D/Q/H prefixed with domain codes)

**Made:** 2026-02-19
**Rationale:** Stable IDs enable precise cross-referencing within and across domains. Prefixes make IDs self-describing (type and domain visible at a glance). IDs are permanent and never reused, even when items move to history, ensuring references remain valid.

**Alternatives Considered:**
- No formal IDs, reference by section title — fragile, titles change, ambiguous across files.
- Auto-incrementing numbers without type prefix — loses the at-a-glance context of what the ID represents.

---

## D-KS-4: CLAUDE.md as the protocol enforcement mechanism

**Made:** 2026-02-19
**Rationale:** Claude Code reads CLAUDE.md automatically at session start. This makes the operating protocol, templates, and conventions part of every interaction without requiring manual loading. The research-keystone CLAUDE.md holds the master protocol; each domain's CLAUDE.md holds domain-specific context and points back to keystone.

**Alternatives Considered:**
- Separate OPERATING-PROTOCOL.md file — would need to be manually referenced, adding friction and risking drift from actual practice.

---

## D-KS-5: Domain Brief as the bootstrap mechanism for new domains

**Made:** 2026-02-19
**Rationale:** New domains start empty. The Domain Brief (captured in the domain's CLAUDE.md) provides enough context — trigger, scope, intended outcome, constraints — to generate initial open questions and guide the first research session. It's not a thesis point (those are earned through research), but the founding intent that makes the domain actionable from day one.

**Alternatives Considered:**
- Start with a thesis point — premature; beliefs should emerge from research, not precede it.
- Start with no context — leaves Claude unable to guide initial question generation.
