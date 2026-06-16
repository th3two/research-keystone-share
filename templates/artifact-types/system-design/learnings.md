---
artifact_type: system-design
last_updated: 2026-03-17
learning_count: 13
sections: [General, BRIEF.md, CAPABILITIES.md, ARCHITECTURE.md, STACK.md, CROSS-CUTTING.md, SPEC.md]
---

# Design Learnings — System Design

Accumulated rules from design reviews, session work, and user corrections.
Read alongside quality.md before section work and during design review.

## How Learnings Work

- **Active:** Applied during section writing and design review.
- **Graduated:** Promoted to quality.md as a permanent requirement or anti-pattern. Removed from this file.
- **Retired:** No longer applicable. Moved to the Retired section.

### Quality Gate (three tests)

A candidate must pass all three to become a learning:

1. **Recurrence** — Would this issue appear in a different design? If specific to one system, it's a domain decision, not a learning.
2. **Actionable** — Can an agent apply it without human judgment? "Consider performance" fails. "Every event-driven component must specify its dead letter queue strategy" passes.
3. **Non-obvious** — Would a competent designer miss this? If quality.md already covers it, it's not a learning.

### Graduation

When a learning has been applied in 3+ reviews without being contested, promote it to quality.md as a permanent anti-pattern or requirement. Remove it from this file.

## General

(No learnings yet.)

## BRIEF.md

### DL-7: User descriptions must start at provisioning
User type descriptions must cover how the user gains access to the platform (invitation, provisioning, first login), not just what they do once inside. A description that begins mid-workflow hides provisioning capabilities that downstream sections need to define.
- **Source:** Review 004 — ISS-001
- **Applied:** 0 reviews

### DL-10: Success criteria must test the outcome claim, not infrastructure
When a success criterion's title claims a user outcome (e.g., "participants demonstrate improved reliability"), the pass condition must test that outcome — not the infrastructure that enables it (e.g., "data model supports longitudinal comparison"). Split criteria into structural (testable at build time) and outcome (testable with real usage data) components when the outcome requires empirical validation.
- **Source:** Review 004 — ISS-006, ISS-007
- **Applied:** 0 reviews

## CAPABILITIES.md

### DL-8: Legal gates need journey steps with decline paths
Cross-cutting legal gates (consent collection, terms acceptance, data processing agreements) must also appear as named journey steps with explicit decline paths — not just as cross-cutting concern descriptions. A consent framework in CROSS-CUTTING.md without a corresponding journey step and capability will be implemented without a participant-facing decline flow.
- **Source:** Review 004 — ISS-004
- **Applied:** 0 reviews

### DL-9: Decompose capabilities with independent change cycles
Capabilities bundling subsystems with independent change cycles must be decomposed. The test: can one part change without touching the other? If the LLM provider can change without affecting event capture, and event schema can change without affecting exercise presentation, they are three capabilities — not one.
- **Source:** Review 004 — ISS-019, ISS-005
- **Applied:** 0 reviews

### DL-11: Resolve opacity-constraint vs. capability tensions explicitly
When an opacity or privacy constraint (e.g., "no scoring data visible to participants") conflicts with a user-facing capability (e.g., "training dashboard explains what participants are learning"), the reconciliation must be resolved explicitly at the capability level with specific framing language — not left to the implementer to guess.
- **Source:** Review 004 — ISS-032
- **Applied:** 0 reviews

### DL-12: Word-bans become content-review gates
Finite word-ban lists in constraints give false confidence — they miss synonyms, paraphrases, and localization. Reframe as checklist-based content review gates with human approval for non-automated content and machine linting against a maintained synonym list for platform-authored content.
- **Source:** Review 004 — ISS-044
- **Applied:** 0 reviews

### DL-13: Diagnostic outputs need defined content structure
Capabilities producing user-facing diagnostic outputs (flags, scores, recommendations, reports) must define the content structure the user actually sees — not just state that something is shown. "Client sees disposition flag" is incomplete; "Client sees disposition type label, behavioral description, and non-prescriptive response category" is implementable.
- **Source:** Review 004 — ISS-022
- **Applied:** 0 reviews

## ARCHITECTURE.md

### DL-1: Verify data flow edge directions against prose
Every component in a data flow diagram must have directed edges that match the actual producer→consumer relationship described in prose. Verify each edge direction against the component responsibility text.
- **Source:** Review 001 — ISS-006, ISS-034, ISS-035
- **Applied:** 0 reviews

### DL-2: Task/job queue IPC must be fully specified
When a design uses a task/job queue for IPC, ARCHITECTURE.md must specify: minimum task table fields, dequeue/locking strategy, all task types with input/output shapes, and dead-letter handling.
- **Source:** Review 001 — ISS-004, ISS-016
- **Applied:** 0 reviews

## STACK.md

### DL-6: Pin versions and include container artifacts
STACK.md must pin all library versions to at least minor version (e.g., v5.7.x, not 'latest') and include container build artifacts (Dockerfile, compose config) when the deployment target is containerized.
- **Source:** Review 001 — ISS-009, ISS-010
- **Applied:** 0 reviews

## CROSS-CUTTING.md

### DL-3: Shared types need definitions, not just usage examples
When CROSS-CUTTING.md defines a shared type (error, event, config), show the struct/interface definition and the middleware/handler skeleton — not just usage examples of the type.
- **Source:** Review 001 — ISS-019
- **Applied:** 0 reviews

### DL-4: LLM/metered API cost controls
When the design uses LLM or external API calls with per-request costs, CROSS-CUTTING.md must specify: budget model (per-tenant/global), per-operation cost ceiling, and circuit breaker threshold.
- **Source:** Review 001 — ISS-033
- **Applied:** 0 reviews

### DL-5: Consent withdrawal deletion cascade
When data privacy or consent withdrawal is in scope, specify the deletion/anonymization cascade for every entity type that contains or references personal data, including retention period and deletion treatment.
- **Source:** Review 001 — ISS-028
- **Applied:** 0 reviews

## SPEC.md

(No learnings yet.)

## Retired

(No retired learnings.)
