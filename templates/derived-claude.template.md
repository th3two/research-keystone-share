---
keystone_type: derived-domain
artifact_type: {{artifact_type}}
derived_prefix: {{DERIVED_PREFIX}}
prefix: {{DERIVED_PREFIX}}
name: {{type_slug}}-{{name}}
parent: research-domain-{{parent}}
parent_prefix: {{PARENT_PREFIX}}
---

# CLAUDE.md — {{type_slug}}-{{name}}

## Working in This Derivation

This is a keystone-managed derived artifact ({{artifact_type}}) built from `research-domain-{{parent}}`. The research-keystone plugin provides workflows, agents, and slash commands. Run `/ks-help --context` to see available actions for this derivation type.

## Derivation Brief

**Derived From:** research-domain-{{parent}} ({{PARENT_PREFIX}})
**Artifact Type:** {{artifact_type}}
**Prefix:** {{DERIVED_PREFIX}}
**Triggered By:** {{parent}} research reached sufficient maturity to {{purpose}}
**Scope:** {{In/out for this derived artifact}}
**Intended Outcome:** {{What this artifact produces}}
**Constraints:** Must align with parent thesis points; decisions must trace to research findings.
**Dependencies:** research-domain-{{parent}} ({{key T- IDs}})

## Coverage

See `COVERAGE.md` — traces every section to parent thesis points and decisions. Re-analyze with `/ks-check-coverage` after parent thesis changes.

## Section Work

When working on section files, the relevant `templates/artifact-types/{{artifact_type}}/quality.md` and `learnings.md` (in the keystone) define quality bars and accumulated learnings. Skills like `/ks-review-design` apply these automatically.

## Quick Reference

| Action | Command |
|---|---|
| Start a session (auto-runs at session open) | `/ks-start-session` |
| Re-analyze coverage | `/ks-check-coverage` |
| Run multi-agent design review | `/ks-review-design` |
| Record a design learning | `/ks-record-learning` |
| Build presentation | `/ks-build-presentation` |
| Close the session | `/ks-close-session` |

{{#if artifact_type == "system-design"}}
### Sysdesign-specific

| Action | Command |
|---|---|
| Triage build clarifications (BC-N) | `/ks-sysdesign-triage-clarification` |
| Set up / run build pipeline | `/ks-sysdesign-build-pipeline` (currently deferred) |
{{/if}}

For everything else: `/ks-help --context`.
