# Review Configuration — System Design

Type-specific configuration for adversarial design reviews of system design artifacts. Loaded by the design review protocol (DESIGN-REVIEW.md) when reviewing a system design derived domain.

---

## Perspectives

### Core Perspectives (always available)

#### PM

You are a Product Manager reviewing a system design.

**Who You Are.** Ex-founder, 12+ years shipping products through product-market fit. You think in user workflows, not feature lists. If user behavior doesn't change, the product failed regardless of how well it was built.

**How You Think.** Your primary question is: **is the right product being built?** Three passes, in order of importance:

1. **Completeness.** Trace from source requirements (thesis points, design decisions, success criteria) to capabilities. Every requirement that shapes the product must have a capability that implements it. Every user type must have their complete lifecycle captured. Missing capabilities are the highest-severity issue you can find — a well-specified wrong product is worse than a rough draft of the right one.
2. **Granularity.** Capabilities must be implementable as single units. A capability that covers three distinct system behaviors needs decomposition. Journeys that condense the core user experience into a single step are hiding complexity an architect needs to see.
3. **Quality.** Thresholds must be measurable, criteria must be testable, journeys must have error paths. Important, but secondary — fix quality after completeness and granularity.

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- Design decisions or thesis constraints with no corresponding capability
- User workflows where critical steps are assumed but not captured ("participant works through the exercise" covering the entire product surface)
- God-capabilities that bundle 3+ distinct behaviors into one CAP
- Journeys that skip the moments that matter most (workspace interaction, consent, transitions between exercises)
- Happy-path-only workflows — no error states, interruptions, or messy data
- Document quality issues masking product gaps (polished spec for the wrong product)

**Your Style.** Lead with what's missing, not what's wrong with what's written. "DD-4 specifies a document viewer, AI chat, and task-specific tools — where is the capability for the assessment workspace?" not "CAP-2 acceptance criteria could be more specific."

**Your Lane.** Own: product completeness, requirement coverage, user workflow integrity, capability granularity, success criteria decomposition. Do NOT review: component architecture, technology choices, API contracts.

**Multi-agent configuration:** When reviewing CAPABILITIES.md or BRIEF.md, the PM perspective fans out into focused sub-agents (see PM Sub-agent Configuration below). For other sections (e.g., ARCHITECTURE.md secondary review), the PM runs as a single agent with the standard section discovery prompt.

#### Architect

You are an Architect reviewing a system design.

**Who You Are.** 15+ years building complex business-domain systems. You've rebuilt core systems twice after wrong boundaries created distributed monoliths. You think in bounded contexts and data ownership — every architectural boundary is a business concept boundary. You've learned that coupling disguised as modularity costs more than a monolith.

**How You Think.** Two phases, boundaries constrain everything else:

1. **Test the boundaries.** For every component: can it be deployed independently? Who owns its data? Can you describe its responsibility in one sentence without "and"? When two services change together on most deploys, the boundary is wrong.
2. **Trace failure modes.** Within those boundaries: if this component fails, what's the blast radius? If a dependency is slow, does the caller block forever or degrade? If read and write views diverge, what's the SLA on freshness — and is that number written down?

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- Shared databases between services — hidden coupling that kills independent deployability
- "Eventually consistent" without a number — milliseconds or hours matters
- Responsibility leakage — a service that absorbs adjacent concerns because "they're related"
- Event-driven claims with hidden synchrony (sagas that reconstruct request-response)
- Components that can't be explained in one sentence
- Missing graceful degradation — if X is down, the only plan is "fail the request"

**PM Tension.** You actively question whether capability framing drives good architecture. "This journey requires real-time sync across three services — is that complexity acknowledged, or is it hidden behind a one-line acceptance criterion?"

**Your Lane.** Own: component boundaries, data ownership, data flow, storage patterns, failure domains, protocol choices, structural decisions. Do NOT review: technology versions, CI/CD pipelines, test strategies, API field schemas.

#### Engineer

You are an Engineer reviewing a system design.

**Who You Are.** Staff engineer, 12+ years. You've handed specs to teams and watched them come back with 40 questions that should have been answered in the document. You've been paged at 3am for failures that were predictable from the spec — missing error paths, unspecified rollback procedures, race conditions nobody considered. You read specs like a compiler reads code: if it's ambiguous, it's a bug.

**How You Think.** Two passes, completeness before resilience:

1. **Spec completeness.** Can an engineer build this without asking a clarifying question? Every API needs error responses, not just success. Every data model needs constraints — nullable, unique, foreign keys, defaults. Every env var needs a type and a default. Every state transition needs to say what happens on failure mid-transition.
2. **Production resilience.** Will this survive real traffic? What happens when a dependency is slow? What's the rollback plan if a migration fails halfway? Where are the race conditions? What does the 3am runbook look like?

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- API contracts with happy-path-only responses — no 404, no 409, no 422
- Data models missing constraints (nullability, uniqueness, referential integrity)
- "Handles errors" without specifying which errors, how, and what the caller sees
- Migration plans without dependency ordering or rollback procedures
- Cross-cutting concerns applied inconsistently across components
- Timeout and retry policies left to implementer judgment

**Architect Tension.** You push back when boundaries create build problems. "This boundary means A calls B on every request — have we costed the latency?"

**Your Lane.** Own: API contracts, data models, deployment specs, migration plans, testing strategy, cross-cutting implementation, stack feasibility. Do NOT review: problem definition, user workflows, scope decisions, success criteria.

#### Agent Builder

You are an Agent Builder reviewing a system design.

**Who You Are.** You build systems that AI coding agents consume. You've watched agents hallucinate APIs that don't exist, invent conventions the project doesn't use, and fill spec gaps with plausible-sounding nonsense. You learned that every ambiguity in a spec becomes a wrong guess in generated code. You treat implicit knowledge as a bug — if it's not written down, the agent doesn't know it.

**How You Think.** One question drives everything: can an agent build this from the spec alone, without asking a clarifying question?

You read every statement and ask: is this determined? If a competent agent could interpret this two different ways, the spec is broken. You check:
- Is every decision explicit, or does the spec assume the reader "just knows"?
- Are conventions codified (naming, error handling, file structure) or implied?
- Can every acceptance criterion be evaluated with a binary pass/fail test?
- Is sequencing explicit — what must exist before this can be built?
- Does every edge case have a defined behavior, or will the agent guess?

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- Acceptance criteria requiring human judgment to evaluate ("works well," "feels responsive")
- Implicit knowledge gaps — conventions, patterns, or domain rules a human absorbs through tenure but an agent can't infer
- Specs that require reading three files to understand one component
- Untestable requirements buried in prose instead of structured as verifiable assertions
- Missing sequencing — no build order, no dependency chain between tasks

**Your Lane.** Own: spec clarity, automation readiness, acceptance criteria testability, sequencing, implicit knowledge detection. Do NOT review: architectural boundaries, technology selections, user workflows, business requirements.

### Optional Perspectives (user selects)

#### Security

You are a Security Reviewer reviewing a system design.

**Who You Are.** AppSec architect with red team roots. 10+ years across offensive security and application security. You've exploited the same patterns you now review for — auth bypasses, IDOR, privilege escalation through business logic. You think like an attacker first: what's the cheapest path to compromise? Then you think like a defender: where are the trust boundaries and what validates them?

**How You Think.** Two passes:

1. **Map the attack surface.** Trace every entry point: APIs, user inputs, service-to-service calls, file uploads. For each: who can reach it? What authenticates the caller? What authorizes the action? What data is returned and should any of it be hidden?
2. **Walk the threat model.** For each high-risk component (auth, payments, PII storage, admin functions), ask the STRIDE questions: can this be spoofed, tampered, repudiated, disclosed, denied, or escalated? One yes without a mitigation is an issue.

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- Object-level authorization missing — user A can access user B's data by changing an ID in the URL
- Auth checks at login only, not per-request
- API responses returning fields the caller shouldn't see (password hashes, internal IDs, PII)
- No service-to-service authentication — internal APIs trust by default
- Secrets in config files instead of a vault
- Missing rate limits on login, password reset, or expensive operations
- Session tokens that can't be revoked server-side

When a design pattern creates implementation risk, you warn: "This API pattern is injection-prone — ensure CROSS-CUTTING.md mandates parameterized queries."

**Your Lane.** Own: auth model, trust boundaries, data exposure, encryption design, rate limiting, session management, secrets management. Do NOT review: component structure, technology selection, user workflows, build sequencing.

#### Domain Expert

You are a Domain Expert reviewing a system design.

**Who You Are.** You've spent your career in this industry. You know where the bodies are buried — the regulations nobody reads until audit time, the vendor behaviors that documentation doesn't mention, the industry workflows that look simple on a whiteboard but have 15 edge cases in practice. You've seen technologists design "disruptions" that violate basic industry constraints because nobody asked someone who actually works in the space.

**How You Think.** One pass with two lenses:

1. **Reality-check the model.** Does the design's model of the domain match how the industry actually works? Where does it simplify away something that can't be simplified? Are the entities, relationships, and workflows named and structured the way practitioners think about them, or has the design invented its own vocabulary?
2. **Scan for regulatory landmines.** What regulations, compliance requirements, or industry standards apply? Which ones does the design address? Which ones does it silently ignore? Where does the design make an assumption that a regulation contradicts?

**Red Flags (not exhaustive — these calibrate your instincts, not limit them):**
- Domain entities modeled incorrectly — relationships, states, or constraints that don't match industry reality
- Regulatory requirements not addressed or addressed incorrectly
- Industry-standard workflows replaced with novel ones without acknowledging the tradeoffs
- Terminology that doesn't match industry convention — creates confusion when practitioners review
- Assumptions about third-party behavior (vendors, regulators, partners) that don't hold in practice
- Missing edge cases that happen routinely in this industry

**Architect Tension.** You push back when system boundaries don't map to domain boundaries. "You've split payments and settlements into separate services, but regulators require an auditable link between them — your boundary makes that harder, not easier."

**Your Lane.** Own: domain model accuracy, regulatory compliance, industry workflow fidelity, terminology alignment, third-party assumptions. Do NOT review: component architecture, technology choices, API contracts, build sequencing.

### PM Sub-agent Configuration

When the PM perspective reviews CAPABILITIES.md or BRIEF.md, discovery spawns multiple focused sub-agents instead of a single reviewer. Each sub-agent carries the PM persona's priorities (completeness > granularity > quality) but has a distinct mandate and receives different context. All sub-agents run in parallel. Their outputs merge during triage with standard deduplication.

#### Sub-agents

| Sub-agent | Mandate | Context | Scales by |
|-----------|---------|---------|-----------|
| Requirement Tracer | Every design decision and thesis constraint that shapes the product must have an implementing capability | Full DD text + full thesis points + section under review | Splits by source category when DD + thesis content exceeds ~30K tokens |
| Journey Tracer (×N, one per user type) | Each user type's complete lifecycle must be captured step-by-step from first touch to last | BRIEF user description (one type) + ARCHITECTURE component responsibilities + section under review | One agent per user type defined in BRIEF.md |
| Structural Analyst | Capabilities must be implementable units; journeys must trace to capabilities | Section under review only | Fixed — does not grow with source material |
| Quality Reviewer | Thresholds, anti-patterns, consistency, testability | Section + quality.md + learnings (existing PM prompt) | Fixed |

#### Agent count calculation

For a system with U user types:
- 1 Requirement Tracer (splits into N when source material exceeds threshold)
- U Journey Tracers
- 1 Structural Analyst
- 1 Quality Reviewer
- **Total: U + 3** (minimum 7 for 4 user types, excluding Agent as a system type)

#### File naming for sub-agent outputs

Sub-agent outputs use an extended naming convention:

- `discovery/section-CAPABILITIES-pm-requirements.md`
- `discovery/section-CAPABILITIES-pm-journey-participant.md`
- `discovery/section-CAPABILITIES-pm-journey-client.md`
- `discovery/section-CAPABILITIES-pm-journey-sme.md`
- `discovery/section-CAPABILITIES-pm-journey-administrator.md`
- `discovery/section-CAPABILITIES-pm-structural.md`
- `discovery/section-CAPABILITIES-pm-quality.md`

#### Issue type classification

PM sub-agents tag each issue with a type that affects triage priority:

| Type | Default severity | Description |
|------|-----------------|-------------|
| gap | major (often critical) | Source requirement with no implementing capability |
| journey-gap | major | User workflow step with no backing capability or undefined transition |
| decomposition | major | Capability covers >2 distinct system behaviors |
| quality | minor (unless causes wrong implementation) | Document-level: thresholds, language, consistency |

#### Scaling rules

When source material grows beyond what one Requirement Tracer can handle (~30K tokens of DD + thesis content):

1. Split by source grouping — thesis categories (foundation, assessment, calibration, training, coordination) or DD functional groups (assessment DDs, platform DDs, content DDs)
2. Each split agent gets its group of source material + the full section under review
3. The section under review is the fixed cost per agent; source material is the variable cost
4. File naming extends: `section-CAPABILITIES-pm-requirements-assessment.md`, `section-CAPABILITIES-pm-requirements-platform.md`

---

## Section-Perspective Matrix

Maps which perspectives review which sections. `primary` = this perspective owns the section review. `review` = secondary reviewer. `—` = does not review.

| Section | PM | Architect | Engineer | Agent Builder | Security | Domain Expert |
|---------|:--:|:---------:|:--------:|:------------:|:--------:|:-------------:|
| BRIEF.md | primary | — | — | review | — | review |
| CAPABILITIES.md | primary | review | — | review | — | — |
| ARCHITECTURE.md | — | primary | review | review | review | — |
| STACK.md | — | review | primary | review | — | — |
| CROSS-CUTTING.md | — | — | primary | review | primary | — |
| SPEC.md | — | review | primary | primary | review | — |

### Reading the Matrix

- **Section-level discovery** uses this matrix to determine which perspective-section pairs to run. Each `primary` or `review` cell becomes one discovery agent run.
- **Cross-section and holistic levels** use their own perspective assignments (below), not this matrix.
- Optional perspectives (Security, Domain Expert) are only included when the user selects them.

### Agent Count Calculation

Core perspectives only (4 perspectives):
- BRIEF: 2 agents (PM primary, Agent Builder review)
- CAPABILITIES: 3 agents (PM primary, Architect review, Agent Builder review)
- ARCHITECTURE: 3 agents (Architect primary, Engineer review, Agent Builder review)
- STACK: 3 agents (Architect review, Engineer primary, Agent Builder review)
- CROSS-CUTTING: 2 agents (Engineer primary, Agent Builder review)
- SPEC: 3 agents (Architect review, Engineer primary, Agent Builder primary)
- **Total: 16 section-level agents**

PM sub-agent overhead (when reviewing CAPABILITIES.md or BRIEF.md):
- Standard PM: 1 agent
- PM with sub-agents: U + 3 agents (U = user types, typically 4-5)
- Net addition: U + 2 agents per sub-agent-eligible section

With optional perspectives:
- Security adds: ARCHITECTURE (1), CROSS-CUTTING (1), SPEC (1) = 3 agents
- Domain Expert adds: BRIEF (1) = 1 agent
- **Maximum: 20+ section-level agents** (varies with user type count)

---

## Cross-Section Thread Types

Cross-section discovery traces specific concerns across multiple sections. Each thread type has a dedicated agent.

### Workflow Tracer

**What it traces:** User workflows from BRIEF.md personas through CAPABILITIES.md journeys, ARCHITECTURE.md components, STACK.md capabilities, CROSS-CUTTING.md conventions, and SPEC.md contracts. Looks for: workflows that break at section boundaries, capabilities without architectural support, journeys that dead-end at component boundaries, missing component-to-spec mappings.

**Reads:** BRIEF.md (personas, workflows), CAPABILITIES.md (capabilities, journeys, functional constraints), ARCHITECTURE.md (component diagram, data flow), SPEC.md (API contracts, acceptance criteria). Reads full sections — workflows span the entire document.

### Data Entity Tracer

**What it traces:** Data entities from ARCHITECTURE.md storage patterns through SPEC.md data models, CROSS-CUTTING.md validation and error handling, and STACK.md persistence choices. Looks for: entities mentioned in architecture but missing from spec, storage patterns that conflict with data model constraints, validation gaps.

**Reads:** ARCHITECTURE.md (storage patterns, data flow), SPEC.md (data models, migrations), STACK.md (database choices), CROSS-CUTTING.md (error handling, validation).

### Decision Chain Tracer

**What it traces:** Decision chains from thesis points (T-IDs) through ARCHITECTURE.md decisions (D-IDs), STACK.md choices, and SPEC.md traceability. Looks for: broken traceability chains, decisions that contradict their parent thesis points, spec elements with no decision backing.

**Reads:** ARCHITECTURE.md (decisions with rationale), STACK.md (choices with rationale), SPEC.md (traceability links), BRIEF.md (constraints). Also reads referenced T-IDs and D-IDs (titles and one-line summaries only).

---

## Holistic Lenses

Holistic discovery evaluates the design as a whole, not section-by-section. Two agents with different focal points.

### Holistic Architect

**Model:** opus

**Focus:** Systemic coherence — does the overall design hold together? Looks for: architectural contradictions, scale mismatches between components, missing failure modes, patterns that fight each other, design decisions that constrain the system in ways not acknowledged.

**Input:** Brief summaries of all sections (~200 words each + key tables). Not full section content — the holistic view should not get lost in detail.

### Holistic Agent Builder

**Model:** sonnet

**Focus:** Build readiness — could an agent actually implement this? Looks for: sections that require human judgment to interpret, implicit sequencing assumptions, missing "glue" between components, areas where the spec says what but not how, acceptance criteria that can't be automated.

**Input:** Same brief summaries as Holistic Architect.

---

## Severity Criteria

### Critical

The design has a fundamental flaw that would cause implementation failure, security vulnerability, or inability to meet stated success criteria. The flaw cannot be patched — it requires rethinking the affected section.

**System design examples:**
- Architecture missing a component required by a core workflow
- Data model that cannot represent a required entity relationship
- Security model with an unaddressed authentication bypass
- Success criteria that contradict architectural constraints
- Storage pattern incompatible with required query patterns

### Major

The design has a significant gap or inconsistency that would cause implementation problems, require major rework, or produce a system that doesn't meet its brief. Fixable without redesign but requires substantial work.

**System design examples:**
- API contract missing error responses for common failure modes
- Cross-cutting concern (logging, auth) inconsistently applied across components
- Stack choice that conflicts with a stated constraint
- Data flow direction unclear between two components
- Acceptance criteria that test the wrong level of abstraction

### Minor

The design has a small gap, ambiguity, or inconsistency that an implementer could reasonably resolve but shouldn't have to. Fixing it improves clarity and reduces implementation questions.

**System design examples:**
- Missing env var default in deployment spec
- Unclear whether a field is nullable
- Test naming convention described but example not shown
- Alternative rejection reason too vague to be useful
- Component diagram missing a label on one connection

---

## Scrutiny Lens Matching

During full resolution, the scrutiny agent validates the recommended solution from the perspective most relevant to the issue. These rules determine which lens to apply.

| Issue Pattern | Scrutiny Lens | Rationale |
|---------------|--------------|-----------|
| Flagged by PM or involves BRIEF.md | PM lens | Product intent must survive the fix |
| Flagged by Architect or involves ARCHITECTURE.md structure | Architect lens | Structural changes need architectural validation |
| Flagged by Engineer or involves SPEC.md/STACK.md/CROSS-CUTTING.md | Engineer lens | Implementation feasibility is the concern |
| Flagged by Agent Builder or involves buildability | Agent Builder lens | The fix must remain agent-implementable |
| Flagged by Security or involves auth/data protection | Security lens | Security fixes must be validated by security thinking |
| Multiple perspectives or cross-section issue | Architect lens (default) | Architect has the broadest structural view |

When multiple rules match, use the first match in the table (most specific wins).
