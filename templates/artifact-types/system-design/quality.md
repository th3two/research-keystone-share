# Quality Guidance — System Design

## The Standard

The quality bar: could a coding agent implement from this section without asking clarifying questions?

Specificity beats volume. "React 18 with TypeScript, Vite bundler" tells an agent what to scaffold. "Modern React project" does not. One concrete example beats three paragraphs of description.

Every section uses three-tier boundaries: what to always include, what to decide case-by-case, what to never include. This prevents both under-specification and over-specification.

Translate constraints into outcomes. "Handles 1,000 concurrent WebSocket connections" is actionable. "Scalable" is not.

Quality tests are not passive checklists. Claude evaluates the quality test when a section is marked complete. If the section fails, flag specific gaps before advancing COVERAGE.md status to `full`.

---

## Section Guidance

### BRIEF.md

**Purpose:** Define the problem, users, constraints, and success criteria. An agent reading only this file knows what to build and what constraints it cannot violate.

**Quality bar:** Every statement is specific enough to generate an acceptance test or a project constraint check.

**Minimum requirements:**
- Problem names the specific pain point, not a category ("banks can't custody tokenized deposits alongside fiat" not "banking needs modernization")
- Users described by workflow, not title ("compliance officer reviewing transaction alerts" not "compliance team")
- Hard constraints have numbers (budget, timeline, team size, throughput)
- Success criteria are system-level outcomes — they answer "did the system achieve what it exists to achieve?" from the perspective of users and the organization, not "does feature X work correctly." Each criterion traces to a parent thesis point or design decision. Feature-level acceptance criteria belong in SPEC.md.
- Success criteria are measurable — an evaluator can determine pass/fail, even if the test requires real usage data rather than a unit test
- Out-of-scope items explicitly listed (prevents agent scope creep)

**Boundaries:**
- Always: quantified constraints, measurable success criteria, explicit scope boundaries
- Ask first: whether to include competitive context, market positioning
- Never: vague aspirations ("world-class UX"), unmeasurable criteria ("users are satisfied"), feature validation disguised as success criteria (those belong in SPEC)

**Anti-patterns:** "Scalable" without numbers. Personas without workflows. Success criteria that test component internals rather than system outcomes. Success criteria requiring human judgment.

**Quality test:** Could an evaluator determine pass/fail for each success criterion given real system usage data? Do the criteria collectively answer "did the system solve the stated problem?"

---

### CAPABILITIES.md

**Purpose:** Define what the system does in user terms. An agent reading this file knows what behaviors to build before seeing how the system is structured.

**Quality bar:** Every capability is testable. Every journey names a start state, end state, and error paths. Every functional constraint is measurable.

**Minimum requirements:**
- Capabilities grouped by user type or functional domain
- Each capability has testable acceptance criteria
- Each capability traces to a BRIEF success criterion and parent T-ID/DD-ID
- 3-5 key user journeys with: trigger, actor, steps (user terms), outcome, error paths
- Journeys trace to the capabilities they exercise
- Functional constraints with measurable thresholds
- No component names, API paths, or technology choices (those belong downstream)
- Capabilities, functional constraints, and journeys use sequential integer IDs (CAP-1, CAP-2... FC-1, FC-2... J-1, J-2...) with no gaps, no sub-letters, and no non-sequential insertions

**Boundaries:**
- Always: acceptance criteria per capability, journeys with error paths, constraints with thresholds
- Ask first: detailed scenario matrices, edge case catalogs, exhaustive constraint enumeration
- Never: component names (ARCHITECTURE), API paths (SPEC), technology choices (STACK), implementation sequencing (build pipeline)

**Anti-patterns:**
- Capabilities described in component terms ("the scoring pipeline classifies events")
- Journeys without error paths
- Functional constraints without thresholds ("the system should be fast")
- Acceptance criteria that require reading ARCHITECTURE to evaluate
- Journeys that name internal components instead of user-visible actions
- Sub-letter IDs (CAP-2a, CAP-2b) or non-sequential numbering — decomposed capabilities must be renumbered into the sequence

**Quality test:** Could an architect read this file and design a component structure that delivers every listed capability? Could a PM verify every BRIEF success criterion decomposes into at least one capability?

---

### ARCHITECTURE.md

**Purpose:** Define the system's structural skeleton — components, their responsibilities and relationships, data flow directions, storage patterns, and system boundaries. An agent reading this file knows what to build, how the parts relate, and what patterns to use — but not the typed contracts or field-level schemas (those emerge per vertical slice in SPEC.md).

**Quality bar:** Every component names its responsibility and what it communicates with. Every data flow direction is explicit. Every storage concern maps to a pattern. Every boundary names a protocol.

**Two levels of architecture detail:**
- **Structural (captured here):** Component diagram, responsibilities, relationships and data flow directions, storage pattern per concern, system boundaries with protocols, deployment model. These are stable decisions that hold across vertical slices.
- **Contracts (captured in SPEC.md per slice):** Typed inputs/outputs per component, field-level data models, event taxonomies, API paths. These emerge as each vertical slice is designed and built.

**Minimum requirements:**
- Three views present: conceptual (what the system does), component (how parts interact), operational (where it runs)
- Component diagram showing all components, their relationships, and directional data flow
- Every component specifies: responsibility, what it communicates with (direction of flow), which storage pattern it uses, which design decisions constrain it
- Data flow described conceptually — what moves through the system and in what direction, without typed schemas
- Storage pattern map: each concern mapped to a pattern (relational, append-only, document, etc.) and what lives there — no field-level schemas
- System boundaries name concrete protocols (REST, gRPC, WebSocket, message queue topics)
- Key architecture decisions each have: decision, rationale, alternatives considered with one rejection reason each, parent T-ID trace
- State machines for any entity with a lifecycle (e.g., discipline versions, sessions, invitations, proposals). Each state machine rendered as a Mermaid `stateDiagram-v2` fenced code block alongside prose describing transitions, gates, and actors. State machines define what components can and cannot do — they are architectural constraints, not implementation detail.

**Boundaries:**
- Always: component relationships with data flow direction, storage pattern per concern, protocol choices, component diagram, state machines for lifecycle entities (as Mermaid `stateDiagram-v2` blocks)
- Ask first: sequence diagrams (valuable but time-intensive), performance benchmarks
- Never: implementation details (code-level patterns belong in SPEC), technology choices (those go in STACK), typed interface contracts or field-level data models (those emerge per slice in SPEC)

**Anti-patterns:** Components described only by responsibility without communication patterns. Storage concerns without pattern assignment. "Event-driven" without showing which components produce and consume events. Typed interface contracts specified before the first vertical slice is built. Entity lifecycles described only in prose without Mermaid state machine diagrams — prose is ambiguous; the diagram is the contract.

**Quality test:** Could an agent understand the system's shape — what components exist, how they relate, where data flows, and what storage/protocol patterns to use?

> **Note:** For projects using vertical slice development (DD-13), ARCHITECTURE.md captures the structural skeleton. Interface contracts and data schemas emerge per slice and are captured in SPEC.md incrementally.

---

### STACK.md

**Purpose:** Document every technology choice with version, rationale, and alternatives. An agent can generate project scaffolding and dependency files from this.

**Quality bar:** Every technology has a version. Every choice has a rejected alternative with a concrete reason. Setup commands go from clone to running locally.

**Minimum requirements:**
- Every choice names specific version or version range
- At least two alternatives per major choice, each with one concrete rejection reason
- Rationale connects to architectural constraints (D-IDs from ARCHITECTURE.md), not opinion
- Hosting specifies: provider, region, instance class/tier, key services used
- Dev environment setup: exact commands to get from clone to running locally

**Boundaries:**
- Always: versions, alternatives with rejection reasons, setup commands
- Ask first: cost estimates, vendor comparison matrices
- Never: "industry standard" as sole rationale, technology without version, hosting without specifying services

**Anti-patterns:** Technology listed without version. "We chose Postgres" without saying why not MySQL/SQLite. Hosting that says "AWS" without naming services (RDS, ECS, Lambda).

**Quality test:** Could an agent generate `package.json` / `Cargo.toml`, Dockerfile, and CI config from this file?

---

### CROSS-CUTTING.md

**Purpose:** Define conventions that span all components. An agent implementing any component knows the error format, logging pattern, auth check, and test approach without inventing conventions.

**Quality bar:** Every concern has a concrete format or pattern. No concern is described only in prose.

**Minimum requirements:**
- Error handling: error structure with fields, codes, HTTP status mappings. One example error response shown.
- Logging: what gets logged at each level (debug/info/warn/error), structured format with field names
- Security: specific threats addressed (not "follow OWASP" — name which items), auth flow, data protection approach
- Testing: runner, assertion library, file naming convention, coverage target per level (unit/integration/e2e), what counts as coverage
- CI/CD: pipeline stages, environments, promotion criteria between environments

**Boundaries:**
- Always: error response format with example, log level definitions, test file naming, CI pipeline stages
- Ask first: observability stack (APM, tracing), feature flag strategy
- Never: "structured logging" without format, "follow OWASP" without specifics, coverage targets without defining what counts

**Anti-patterns:** Describing concerns in prose without concrete formats. Security section that lists principles without naming threats. Test strategy without specifying runner or file patterns.

**Quality test:** Could an agent write the error handler, logger setup, auth middleware, and test harness from this section?

---

### SPEC.md

**Purpose:** The buildable output. API contracts, data models, deployment topology. An agent can generate route handlers, migrations, and deployment scripts from this.

**Quality bar:** Every API has typed schemas. Every data model has field constraints. Every deployment element has ports and env vars.

**Minimum requirements:**
- API contracts: method, path, request/response schemas with field types and constraints, auth requirements per endpoint. One complete example shown.
- Data models: every field with type, nullable, unique, foreign key, default value, index
- Deployment: services, ports, connections, environment variables, health check endpoints
- Migration plan: phases ordered by data dependencies, each phase specifying what changes and what must exist first
- Decision traceability: every spec element traces through D-IDs to parent T-IDs
- Component acceptance criteria: feature-level validation tests that confirm individual components work correctly. These are the detailed, machine-testable criteria that BRIEF.md's outcome-level success criteria decompose into. An agent could write automated tests from these.

**Boundaries:**
- Always: field-level schemas (not prose descriptions), env vars with types and defaults, health checks
- Ask first: OpenAPI/Swagger generation, GraphQL schema definition
- Never: behavior described in prose without schemas, data models without constraints, deployment without env vars

**Anti-patterns:** API described as "user management endpoints" without schemas. Data models listing fields without types/constraints. Deployment as a diagram without container images or port mappings. Specifying field-level schemas or endpoint contracts for all capabilities upfront in a vertical-slice project — contracts emerge per slice, not all at once.

**Quality test:** Could an agent generate OpenAPI spec, migration SQL, and Docker Compose from this document?

> **Note:** For projects using vertical slice development, SPEC.md has two phases:
> - **Pre-build (partial status):** Database table inventory with relationships, deployment topology with env vars and health checks, migration phase ordering, API boundary patterns (auth requirements per route type, response format convention), and one complete example endpoint contract. Sufficient for build pipeline.
> - **Per-slice (incremental toward full):** Each vertical slice adds its typed contracts, field-level schemas, and endpoint definitions. SPEC reaches `full` when all capability slices have been designed.
>
> The pre-build phase captures what can be derived from ARCHITECTURE and STACK without designing individual features. Per-slice details emerge during implementation design and are captured incrementally.
