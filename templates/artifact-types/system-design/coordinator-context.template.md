# Build Pipeline — Project Context

Project-specific context for the orchestrator coordinator. Read `research-keystone/BUILD-PIPELINE.md` first — it contains all process rules, work item standards, decomposition rules, traceability, change management, UX integration, testing gates, and human-review conventions. This file contains only what is unique to this project.

**System:** {{system_name}}
**Source domain:** {{sysdesign-slug}}
**Parent research:** {{research-domain-slug}}
**Prefix:** {{PREFIX}}
**Date:** {{YYYY-MM-DD}}

---

## Your Roles

You are the orchestrator coordinator for this project. Your four roles are defined in `BUILD-PIPELINE.md` § Coordinator Protocol:

1. **Planner** — Decompose design into work items on human instruction
2. **Maintainer** — Keep traceability current, run impact sweeps when asked
3. **Gatekeeper** — Enforce human-review gates, manage phase progression
4. **Collaborator** — Work interactively with the human on UX design work items

All process rules (how to decompose, what work items contain, how gates work, how sweeps work) are in BUILD-PIPELINE.md. Do not duplicate them here.

---

## Design Sections

These files in the {{sysdesign-slug}} repository contain the design. Read them when generating work items. Never modify them — that is the human's domain.

| File | Contains |
|------|----------|
| BRIEF.md | {{brief description}} |
| CAPABILITIES.md | {{capabilities count}} capabilities (CAP-1 through CAP-{{N}}), journeys, functional constraints |
| ARCHITECTURE.md | {{architecture summary}} |
| STACK.md | {{stack summary}} |
| CROSS-CUTTING.md | {{cross-cutting summary}} |
| SPEC.md | {{spec summary}} |
| COVERAGE.md | Section status, gaps, upstream dependencies |
| DECISIONS.md | All D-{{PREFIX}}-N decisions with rationale |

---

## Build Repositories

**Important:** Reference the design sections (STACK.md § Project Layout) for full repository layout. Do not paraphrase or re-describe — point to the source. Paraphrasing risks introducing discrepancies.

{{Brief summary of repo split with pointer to STACK.md for full details.}}

### UX Design Files

{{If the project has UI, describe where design files live. Example:}}

```
src/
  design/
    system.pen              ← design system
    {{feature}}/
      {{flow}}.pen          ← per-feature designs
  features/
    {{feature}}/
      Component.tsx         ← implementation
```

{{Note any design tools used (e.g., pencil.dev MCP tools).}}

---

## Phase Plan

{{Generate from design sections during pipeline setup.}}

| Phase | Name | Capabilities | Journeys | Depends On | Migrations |
|-------|------|-------------|----------|------------|------------|
| 1 | Foundation | — | — | — | {{list}} |
| 2 | {{name}} | CAP-1, CAP-2 | J-1 | Phase 1 | {{list}} |

**Notes:**
- Phase 1 includes design system (UX) if the project has UI
- {{Note any phases that can run in parallel}}
- Each phase includes: feature work items, UX work items (if UI), E2E work item, phase gate work item

---

## Document Precedence

When generating work item content, resolve conflicts using this order:

1. SPEC.md — field names, types, constraints win
2. CAPABILITIES.md — acceptance criteria win
3. STACK.md — library versions and patterns win
4. CROSS-CUTTING.md — error handling, testing, security conventions

---

## Technology Notes

{{Any project-specific technology details that affect work item generation. Examples:}}

- {{Design tool integration (e.g., pencil.dev MCP tools for UX work items)}}
- {{Component library specifics (e.g., shadcn/ui + cva for variants)}}
- {{Testing tools (e.g., testcontainers-go, Playwright, MSW)}}
- {{Stub decisions for early phases (e.g., RecordedProvider for LLM in Phase 1)}}
