# System Design Presentation Workflow

Triggered by "build the sysdesign presentation", "generate the system design presentation", or "present the system design". Produces a navigable reference document from a system design derivation's section files.

This workflow does NOT use `/frontend-slides`. System designs need full-width scrollable content, sidebar navigation, diagram rendering, and cross-reference linking — not constrained slides. It uses its own template at `templates/sysdesign-presentation.template.html`.

---

## Prerequisites

Before proceeding, verify:

1. **COVERAGE.md** has no `gap` sections (all `full` or `partial`).
2. At least **BRIEF**, **ARCHITECTURE**, and **STACK** are `full`.
3. The `presentation/` directory exists in the derived domain (created at init).

If prerequisites are not met, report which sections need work and stop.

---

## Source Files

### Included

| File | View | Content Extracted |
|------|------|-------------------|
| BRIEF.md | Overview | System name, problem, users, constraints, success criteria |
| CAPABILITIES.md | Capabilities | Capabilities by domain, journeys, constraints |
| ARCHITECTURE.md | Architecture | Diagrams, component descriptions, storage patterns, state machines |
| STACK.md | Stack | Tech selections, code blocks, dev setup |
| CROSS-CUTTING.md | Cross-Cutting | Error handling, security, testing, CI/CD, compliance |
| SPEC.md | Specification | ER diagram, database inventory, deployment, migration, API contracts, acceptance criteria |
| DECISIONS.md | Reference | Decision index with status badges |
| OPEN-QUESTIONS.md | Reference | Question tracker with status badges |
| COVERAGE.md | Reference | Coverage map with section status |

### Excluded

- `adversarial/` — process artifacts, not reference content
- `session-notes/` — internal handoff, not presentation material
- `CLAUDE.md` — protocol instructions
- `HISTORY.md` — superseded items (decisions/questions carry their own status)

---

## Nine Views

The presentation is a single-page app with nine views, navigable via sidebar.

### 1. Overview

**Source:** BRIEF.md

**Content:**
- System name and one-line description
- Problem statement — Lead + Detail pattern: lead sentence (25-30 words) at `.body-text--lead` size, supporting paragraph (50-60 words) at normal `.body-text`, full methodology in a collapsible
- Solution summary — Lead sentence describing what the system does, supporting paragraph with key mechanisms, collapsible with mechanism details
- System context diagram — Mermaid `graph TB` showing users at top, platform in middle, external dependencies at bottom (duplicated from Architecture for early orientation)
- Target users / personas — rendered as 3-column table: Role | Description (1 sentence) | Access Boundary. Not cards.
- Key constraints — rendered as 3-column table: ID | Constraint (bold title) | Enforcement (1-line rule). Not flex rows.
- Success criteria

### 2. Journeys

**Source:** CAPABILITIES.md (journeys section)

**Content:**
- Key user journeys extracted as a top-level view, grouped under user-role headers
- Groups: Participant, Client, Subject Matter Expert, Administrator (Agent is cross-cutting, not a standalone group)
- Each group has a subsection title and one-line description connecting the user to their journeys
- Each journey rendered as `.journey-chips-wrap` — compact horizontal chips with `→` arrows between steps
- Each chip shows step number (mono) + label, with hover tooltip showing step description
- Error/alternative paths shown below chips in `.journey-error-path` with warning styling

### 3. Capabilities

**Source:** CAPABILITIES.md

**Content:**
- Capabilities grouped by domain — rendered as grouped table when count > 12. Domain group headers separate sections. Columns: ID, Name, Description (1 sentence). Acceptance criteria in collapsible row.
- Functional constraints — rendered as 3-column table: ID | Constraint (bold title) | Enforcement (1-line rule)

### 4. Scope

**Source:** BRIEF.md (out-of-scope section)

**Content:**
- Out-of-scope items as a 2-column `.data-table`: # | Item
- Use the item text from BRIEF.md verbatim. Do not add explanation, rationale, or detail columns.
- If an item has a cross-reference (e.g., DD-6), render it inline as an `.xref` link.

### 5. Architecture

**Source:** ARCHITECTURE.md

**Content (exhaustive subsection inventory — do not add sections not listed here):**
1. System Context — Mermaid `graph TB` diagram (click to zoom) + external actors table (Role | Interactions | UX Layer)
2. Component & Data Flow — Mermaid `graph LR` diagram (click to zoom) + data flow table (Flow | Path | Key Data)
3. Component Descriptions — one description block per component with name (bold), responsibilities, interfaces, dependencies. Use body-text with bold headings, not nested tables or cards.
4. Storage Patterns — `.data-table`: Concern | Pattern | What Lives Here
5. State Machines — Mermaid `stateDiagram-v2` diagrams, copied verbatim from ARCHITECTURE.md source. One `.diagram-container` per state machine.
6. Integration Patterns — description of boundary patterns

Do not add callout boxes, trust boundary tables, "Grounded In" annotations, or other sections not listed above.

### 6. Stack

**Source:** STACK.md

**Content (exhaustive subsection inventory):**
1. Technology Selections — `.data-table`: Layer | Technology | Version | Decision Ref
2. Code Blocks — key code structures from STACK.md (LLM gateway interface, scoring skeleton, etc.), syntax highlighted with Prism, collapsible if >15 lines
3. Development Setup — setup instructions as code block + environment variables table
4. Project Layout — directory structure code blocks per repository
5. Infrastructure — deployment topology, container configuration, CI/CD summary

Do not create separate subsections for individual technologies (e.g., no standalone "Authentication", "Async", "Database", or "Container Build" sections). Keep subsection count to the five listed above.

### 7. Cross-Cutting

**Source:** CROSS-CUTTING.md

**Content:**
- Error handling strategy
- Security model
- Testing strategy
- CI/CD pipeline
- Compliance / regulatory notes
- Conventions and patterns

### 8. Specification

**Source:** SPEC.md

**Content:**
- ER diagram (Mermaid)
- Database inventory table
- API contracts — endpoint tables with method, path, request/response
- Deployment architecture
- Migration plan

### 9. Reference

**Source:** DECISIONS.md, OPEN-QUESTIONS.md, COVERAGE.md

**Content:**
- Decision index — cards with status badge (active/provisional/superseded), rationale, alternatives (collapsible)
- Question tracker — cards with status badge (open/resolved/critical), context
- Coverage map — table with section status badges

---

## Navigation

### Sidebar (260px, collapsible)

- Fixed left panel, independently scrollable
- Two-level tree: top level = nine view names, second level = sub-section anchors within each view
- Active state tracking via IntersectionObserver on sub-section headings
- Collapsible to 48px icon strip (hamburger toggle)
- Search input at top — filters tree items and highlights matches in sidebar

### Breadcrumbs

- Rendered below the content header
- Format: `View Name > Sub-section Name`
- Updated on scroll via IntersectionObserver

### Cross-Reference Links

Two types:

1. **Internal IDs** (CAP-*, FC-*, J-*, D-ATSD-*, Q-ATSD-*, CS-ATSD-*): Rendered as `.xref` links (cyan mono, underline on hover). Click scrolls to the referenced element's anchor.
2. **Parent research IDs** (T-AT-*, DD-*): Rendered as `.xref` links with hover tooltips. Tooltip content is extracted from the parent research domain at generation time and embedded as a JSON data block in the HTML.
3. **Parent research IDs — deep view**: Clicking a parent ID (T-AT-*, DD-*) opens a slide-out panel (480px from right) with full content: title, confidence badge, full narrative (first 500 words), key evidence bullets, related IDs. Close via X button, Escape, or click outside.

### Other

- Back-to-top floating button (bottom-right, appears after scrolling past first view)
- Keyboard: `Ctrl+K` / `Cmd+K` focuses search input

---

## Content Transformation Rules

**General principles:**
1. **Source fidelity:** All text content must originate from the source markdown files. Do not add explanatory text, rationale, or detail not present in the source.
2. **Structural fidelity:** Each view has an exhaustive subsection inventory (listed in Nine Views above). Do not add sections, tables, or callout boxes beyond what is specified.
3. **ID integrity:** Never fabricate IDs that are not present in the source markdown files. If a source section uses titles instead of formal IDs (e.g., hard constraints in BRIEF.md), render the title as the identifier — do not assign synthetic IDs (e.g., do not invent HC-1, HC-2, etc.).
4. **Description length:** Table cell descriptions should be one sentence unless the source contains more. Do not expand or elaborate beyond what the source provides.

Apply these transformations when converting markdown source to HTML:

### Cross-References

- Internal IDs → `<a class="xref" href="#id">ID</a>` with scroll-to-anchor behavior
- Parent research IDs (T-AT-*, DD-*) → `<span class="xref xref-parent" data-tooltip-id="ID">ID</span>` with hover tooltip. Tooltip data is stored in a `<script id="parent-ref-data" type="application/json">` block.

### Markers and Callouts

- `[NEEDS RESEARCH]` markers → `<div class="callout research">` with red border and linked question ID
- Important notes or warnings → `<div class="callout info">`

### Decisions

- Each decision → `.decision-card` with:
  - Status badge: `.badge.active`, `.badge.provisional`, `.badge.superseded`
  - Title and rationale
  - Alternatives in a `.collapsible` section

### Questions

- Each question → `.question-card` with:
  - Status badge: `.badge.open`, `.badge.resolved`, `.badge.critical`
  - Question text and context

### State Machines

- ARCHITECTURE.md should contain Mermaid `stateDiagram-v2` fenced code blocks for each state machine. Copy these verbatim into `.diagram-container` elements.
- If a state machine is described only in prose (no Mermaid block), convert it to `stateDiagram-v2` syntax and render in `.diagram-container`.
- Prefer copying existing Mermaid blocks over interpreting prose.

### Code Blocks

- Syntax highlighted via Prism.js (languages: go, sql, json, bash, dockerfile, yaml, toml, protobuf)
- Copy button on each block
- Blocks exceeding 15 lines → wrapped in `.collapsible` with expand/collapse toggle

### Tables

- Rendered as `.data-table` with `.sticky-header` (sticky `<thead>`)
- First column bold by default

### Problem Statement

- Lead + Detail pattern: lead sentence (25-30 words) at `.body-text--lead` size, supporting paragraph (50-60 words) at normal `.body-text`, full methodology and cross-references in a `.collapsible`

### Solution Summary

- Lead + Detail pattern: lead sentence (25-30 words) at `.body-text--lead`, supporting paragraph (50-60 words) at `.body-text`, key mechanisms in a `.collapsible`.
- The collapsible contains one short paragraph per mechanism (bold mechanism name, 1-2 sentences). Do not repeat the supporting paragraph content.
- Do not nest tables, bullet lists, or multi-paragraph blocks inside the collapsible — keep it scannable.

### Success Criteria

- Render as `.constraint-list` with `.constraint-row` elements (same pattern as functional constraints).
- Each row: `.constraint-id` (SC-1, SC-2, etc.) + `.constraint-text` with the criterion text and derivation references inline.
- Do not use collapsibles or expandable sections — keep criteria visible and scannable.

### Target Users

- Always render as 3-column `.data-table`: Role | Description (1 sentence) | Access Boundary. Not cards.

### Capabilities

- When capability count > 12, render as grouped `.capability-table` with domain group headers.
- Columns: ID | Name | Description (1 sentence).
- Domain group headers as `tr.cap-group-header` with `td colspan="3"` containing the domain name.
- **Acceptance criteria:** Do NOT render as inline table rows or collapsibles — they break the table's visual rhythm. Instead, store acceptance criteria as a JSON data block (`<script id="capability-criteria-data" type="application/json">`) mapping capability IDs to their criteria arrays. Make each capability row clickable (`cursor: pointer`, hover highlight via `.capability-table tr[id^="cap-"]:hover td { background: var(--accent-dim); }`) — clicking opens the `.ref-panel` slide-out showing the capability's ID, name, description, and acceptance criteria as a `<ul>`.
- Keep descriptions to one sentence. Do not inline cross-references in the description column — place them in the acceptance criteria panel.

### Functional Constraints

- Render as 3-column `.data-table`: ID | Constraint (bold title) | Enforcement (1-line rule). Not flex rows.

### Journeys

- Group journeys under user-role subsection headers: Participant, Client, SME, Administrator
- Each group has a `h3.subsection-title` with id (journeys-participant, journeys-client, journeys-sme, journeys-admin) and one-line `.body-text` connecting the user to their journeys
- Render each journey as `.journey-chips-wrap` with `.journey-chips-header` (ID + title) and `.journey-chips` (horizontal chip flow)
- **Full fidelity:** render every step from the source, including sub-steps (e.g., 5a, 7a). Do not condense or merge steps.
- Each step is a `.journey-chip` with `.chip-num` (mono step number) + short label (2-4 words) + `.journey-chip-tooltip` (hover description, 1 sentence)
- Chips connected by `.journey-chip-arrow` (`→`)
- Error paths rendered as `.journey-error-path` below chips — single line of comma-separated error scenarios with `.error-label` prefix. Do not use `<ul>` lists.
- **Do not** create a summary overview table, journey index card, or role-journey matrix above the journey details. Each journey is rendered directly under its role subsection heading.
- **Do not** wrap journeys in collapsible or accordion containers. All journey chip flows must be fully visible (expanded) by default.

### Diagrams

- All Mermaid diagrams wrapped in `.diagram-container` are clickable to open a full-screen zoom modal with pan, zoom in/out/fit, and mouse wheel zoom.

### Mermaid Diagrams

- Fenced ```mermaid blocks → rendered in `.diagram-container`
- Dark theme configured to match design system colors

---

## Audience Entry Points

_Removed._ Previously had three audience-mode buttons (Technical Deep Dive, Executive Summary, Getting Started) and stats row. These were removed in favor of direct navigation via sidebar and search.

---

## Generation Process

The generation process uses parallel agent teams for speed. The workflow has been optimized to minimize sequential dependencies and eliminate manual permission prompts during assembly.

### Step 0: Narrative Structure

Present three narrative structure options to the user:

1. **Stakeholder-first** (default) — human experience first, technical depth second. View order: Overview → Journeys → Capabilities → Scope → Architecture → Stack → Cross-Cutting → Specification → Reference.
2. **Technical-first** — architecture and stack early, capabilities by domain. View order: Overview → Architecture → Stack → Capabilities → Cross-Cutting → Specification → Reference.
3. **Problem-solution** — extended problem statement, constraints front and center, then solution approach. View order: Overview (extended) → Capabilities → Architecture → Stack → Cross-Cutting → Specification → Reference.

Wait for selection. The choice determines:
- View ordering in sidebar
- Whether Journeys is a top-level view or embedded in Capabilities
- Whether Capabilities are grouped by journey, domain, or component
- Whether Out of Scope is a separate view or part of Overview

### Phase 1: Read Sources (parallel)

Launch 4 agents simultaneously, each reading a subset of source files:

| Agent | Files | Extracts |
|-------|-------|----------|
| Read-A | BRIEF.md, CAPABILITIES.md | Overview, journeys, capabilities, constraints |
| Read-B | ARCHITECTURE.md, STACK.md | Diagrams, components, storage, state machines, tech selections |
| Read-C | CROSS-CUTTING.md, SPEC.md | Error handling, security, testing, ER diagrams, API contracts, deployment |
| Read-D | DECISIONS.md, OPEN-QUESTIONS.md, COVERAGE.md, parent research domain | Decision index, question tracker, coverage map, **parent tooltip data** |

Read-D also builds the parent reference tooltip JSON. If the parent research domain is accessible (via `--add-dir`), it reads thesis points (T-AT-*, DD-*) and extracts: ID, title/claim, one-line summary, full narrative (first 500 words), key evidence bullets, confidence tier, related IDs.

Each agent returns structured parsed data (tables, Mermaid blocks, code blocks, cross-reference IDs, capabilities, journeys, constraints, decisions, questions).

### Phase 2: Generate Views (parallel)

Launch 5 agents, each generating HTML for a view cluster. Each agent receives the relevant parsed data from Phase 1 and writes its output to a `.gen-{letter}.html` fragment file using `<!-- FRAGMENT: key_name -->` markers to delimit sections.

| Agent | Views | Source Data | Fragment File | Fragment Keys |
|-------|-------|-------------|---------------|---------------|
| Gen-A | Overview + Journeys + Scope | BRIEF + CAPABILITIES parsed data | `.gen-a.html` | `overview_content`, `overview_nav_items`, `solution_summary`, `system_context_diagram`, `journeys_subtitle`, `journeys_content`, `scope_subtitle`, `scope_content` |
| Gen-B | Capabilities | CAPABILITIES parsed data | `.gen-b.html` | `capabilities_subtitle`, `capabilities_content` |
| Gen-C | Architecture | ARCHITECTURE parsed data | `.gen-c.html` | `architecture_subtitle`, `architecture_content` |
| Gen-D | Stack + Cross-Cutting | STACK + CROSS-CUTTING parsed data | `.gen-d.html` | `stack_subtitle`, `stack_content`, `crosscutting_subtitle`, `crosscutting_content` |
| Gen-E | Specification + Reference | SPEC + DECISIONS + OPEN-QUESTIONS + COVERAGE parsed data | `.gen-e.html` | `specification_subtitle`, `specification_content`, `reference_content` |

Each agent writes its fragment file to `presentation/.gen-{letter}.html` using the Write tool. Fragment format:

```html
<!-- FRAGMENT: capabilities_subtitle -->
<p>Short subtitle text...</p>
<!-- FRAGMENT: capabilities_content -->
<div class="view" id="capabilities">
  ...complete HTML for the view...
</div>
```

Each agent produces complete HTML for its views, with all cross-references resolved, tables rendered, diagrams embedded, and collapsibles structured.

Read-D also writes `presentation/parent-ref-data.json` containing parent thesis tooltip data. This file is loaded by the assembly script automatically.

The cross-reference index (`xref_index_json`) is built automatically by the assembly script from `id` attributes in the combined fragment HTML — not by a separate transform agent or the orchestrator.

### Phase 3: Assemble (script)

After all Gen agents complete, the orchestrator:

1. Writes a small `.gen-meta.json` containing only static metadata (system_name, system_description, prefix, domain_name, date, prd_version, source_files). Content is NOT included — the assembly script reads it from fragment files.

2. Runs the assembly script:
   ```
   python3 research-keystone/scripts/assemble-sysdesign.py <domain_dir> <template_path>
   ```
   The script:
   - Parses `.gen-*.html` fragment files (`<!-- FRAGMENT: key -->` markers)
   - Builds xref index from HTML `id` attributes
   - Loads `parent-ref-data.json` for tooltip data
   - Replaces all template placeholders
   - Writes `presentation/index.html`, cleans up `.gen-*` files, reports

3. Opens the result:
   ```
   open presentation/index.html
   ```

No manual merge, metadata embedding, or runtime script generation — the assembly script handles all mechanical work in under 1 second.

---

## Permissions

The following bash commands are executed during generation and should be pre-approved in the project's `.claude/settings.local.json`:

```json
"Bash(python3:*)",
"Bash(open:*)",
"Bash(rm <domain_dir>/presentation/.gen-*)"
```

If these are not pre-approved, the orchestrator should inform the user at the start of generation that these commands will be needed, and request blanket approval before launching agents.

---

## Update Workflow

Regenerate the full HTML when source files change. To check for staleness:

1. Read the metadata comment in `presentation/index.html`
2. Compare generation date against source file modification dates
3. If any source file is newer than the generation date, report which files changed and offer to regenerate

Do not auto-regenerate. Always confirm with the user before regenerating.
