---
keystone_type: research-domain
prefix: {{PREFIX}}
name: research-domain-{{name}}
---

# CLAUDE.md — research-domain-{{name}}

## Working in This Domain

This is a keystone-managed research domain. The research-keystone plugin provides the workflows (skills), agents, hooks, and slash commands. Run `/ks-help` to see available actions.

## Domain Brief

**Triggered By:** {{What prompted this research}}
**Scope:** {{What's in — and what's explicitly out}}
**Intended Outcome:** {{Business, investment thesis, technical decision, etc.}}
**Constraints:** {{Regulations, timelines, dependencies — or "None identified"}}
**Dependencies:** {{Other domains this builds on — or "None"}}

## Domain-Specific Notes

{{Anything unique about working in this domain — terminology, regulatory sensitivity, key stakeholders, etc.}}

## Quick Reference

| Action | Command |
|---|---|
| Start a session (auto-runs at session open) | `/ks-start-session` |
| Investigate an open question | `/ks-investigate Q-{{PREFIX}}-N` |
| Synthesize implications | `/ks-synthesize` |
| Add a thesis / decision / question | `/ks-record-thesis` / `/ks-record-decision` / `/ks-record-question` |
| Close the session | `/ks-close-session` |

For everything else: `/ks-help`.
