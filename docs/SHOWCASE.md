# Showcase Workflow

Triggered by "build the showcase" or similar. Produces a single self-contained HTML file that teaches people how Keystone works — a training showcase generated entirely by Claude, regenerable as protocols evolve.

---

## Overview

The showcase is a slide-deck web experience: six full-viewport slides navigated by arrow keys, wheel, or touch swipe. Slides 0-3 are overview sections, slide 4 is a demo "super-slide" containing all 8 interactive steps with internal phase navigation, and slide 5 is the close. It uses the same design system as domain presentations (from `templates/presentation.template.html`) with an amber accent color and terminal window components.

**Output:** `showcase/index.html` — single self-contained HTML file.

**Audience:** Anyone learning how Keystone works. Assume no prior exposure.

---

## Regeneration Contract

`showcase/index.html` is a **generated artifact**. SHOWCASE.md is the source of truth. Two workflows are available depending on the nature of the change:

**Spec-first** (default) — for content refreshes and structural changes:
1. Update SHOWCASE.md (Section Blueprints, Demo Step Specs, Presentation Constraints, or Generation Rules).
2. Regenerate `showcase/index.html`.
3. Verify output.

**Visual-first** — for design iteration, CSS tuning, and layout changes where seeing the result matters:
1. Edit `showcase/index.html` directly until visually correct.
2. Snapshot: copy to `showcase/index.manual.html`.
3. Backport every decision into SHOWCASE.md (Presentation Constraints for CSS, Section Blueprints for structure, Generation Rules for design system changes).
4. Regenerate `showcase/index.html` from SHOWCASE.md.
5. Compare `index.manual.html` vs `index.html` side-by-side. If the regenerated version matches, delete the snapshot. If not, the spec is missing a decision — update SHOWCASE.md and regenerate again.

The snapshot (`index.manual.html`) is temporary. It exists only during refinement and must not be committed. The regenerated file is the artifact; the snapshot is the proof.

---

## Content Sources

Read these files before generating:

| File | What to extract |
|------|----------------|
| `CLAUDE.md` | Session workflow (Start/During/Close), domain file structure, ID conventions, change process, new domain setup |
| `ADVERSARIAL.md` | Agent roles, input matrix, two-loop model, execution protocol, epistemological standards |
| `SYNTHESIS.md` | Synthesis steps, lens framework, implication extraction questions, challenge round |
| `PRESENTATION.md` | Component library, generation rules, writing style |
| `DOMAIN-REGISTRY.md` | Active domains for stats |
| `templates/presentation.template.html` | CSS design system and JavaScript (copy into showcase) |

For realistic examples, reference the trajectory domain (`research-domain-trajectory/`):

| File | What to use |
|------|------------|
| `THESIS.md` | Example thesis points (T-TRJ-1 through T-TRJ-5 are strongest examples) |
| `OPEN-QUESTIONS.md` | Example session dashboard, question format |
| `CLAUDE.md` | Domain brief answers for "Create a Domain" terminal |

---

## Slide Structure

Six full-viewport slides. Navigation is discrete — arrow keys, Enter, wheel accumulator, or touch swipe. No native scrolling. Each section is absolutely positioned with crossfade + vertical slide transitions.

### Slide 0 — Hero `#hero` `data-section="0"`

- **Components:** hero-label, hero-title, hero-sub, hero-line
- **Structure:** "Research Engine" title. "Keystone Protocol" label. Subtitle is one sentence: what the system is and its key properties. No section-claim.
- **Content source:** Synthesize from the system's defining characteristics (protocol-driven, adversarial, regenerable). Do not pull from a single file.

### Slide 1 — The Problem `#the-problem` `data-section="1"`

- **Components:** section-num → section-title → section-claim → body-text (2 paragraphs) → properties (4 items) → pullquote
- **Structure:** Section-claim IS used here (it works as a punchy framing line). Properties list the 4 pain points. Pullquote is the section's strongest single sentence.
- **Content source:** Derive from CLAUDE.md Session Workflow — the pain points it solves (context loss, silent beliefs, no adversarial pressure, disposable outputs). Prose should explain why AI research without structure fails.

### Slide 2 — The Architecture `#the-architecture` `data-section="2"`

- **Components:** section-num → section-title → body-text (2 paragraphs) → card-grid (2 cards: Keystone, Domains) → body-text (1 paragraph) → file-tree → footnote
- **Structure:** No section-claim (the body text already explains the arch metaphor — a section-claim would be redundant). Two opening paragraphs explain the keystone/arch metaphor, then how it maps to the system. Card grid contrasts Keystone vs Domains. Third body paragraph introduces file structure invariance. File tree shows the domain directory layout. Footnote explains the ID system.
- **Content source:** CLAUDE.md System Overview (keystone + domain concept), Domain File Structure (for the file tree), ID Conventions (for the footnote).

### Slide 3 — From Questions to Thesis `#questions-to-thesis` `data-section="3"`

- **Components:** section-num → section-title → section-claim → progression-diagram (3-layer compact SVG with internal cycles) → body-text (1 short paragraph, ~40 words)
- **Structure:** Uses `.section--compact` class with reduced padding (`clamp(40px, 6vh, 80px)`) to fit all content on a single viewport. Section-claim IS used. Progression diagram uses compacted SVGs: desktop viewBox `0 0 880 480` (circles r=48, synthesis r=56), mobile viewBox `0 0 320 600` (circles r=38, synthesis r=48). Body paragraph shortened to ~40 words. Same inverted triangle arrangement with cycle arrows and triangle-edge connectors.
- **Content source:** The three layers map to the research progression defined in CLAUDE.md: Layer 1 Investigation (Open Questions + adversarial engine investigate mode), Layer 2 Thesis (Thesis Points + adversarial engine review mode), Layer 3 Synthesis (implication extraction per SYNTHESIS.md).
- **Layer details:**
  - Layer 1 (cyan): Investigation — open questions refined through adversarial investigation, iterating until conviction emerges
  - Layer 2 (purple): Thesis — formal beliefs stress-tested through adversarial review, refined or superseded as needed
  - Layer 3 (accent): Synthesis — cross-cutting implications extracted from the mature thesis, one-directional transformation

### Slide 4 — Demo (super-slide) `#demoSlide` `data-section="4"`

Full-viewport interactive demo. Uses a `.demo-slide` wrapper (absolutely positioned like other slides but with its own class). Contains all 8 demo steps with internal breadcrumb and phase navigation. Arrow keys advance/retreat phases within the demo. Exiting past the last phase of step 8 advances to slide 5 (Close). Retreating before step 0 phase 0 goes back to slide 3.

### Slide 5 — Close `#end` `data-section="5"`

- **Components:** hero-line → pullquote (centered) → stats-row (3 stats) → label + date footer
- **Structure:** Centered layout. Pullquote about regenerability. Stats: Protocol Files count, Research Layers (3), HTML File (1). Footer with "Keystone Research Protocol" label and generation date.
- **Content source:** DOMAIN-REGISTRY.md for protocol file count. The rest is static.

#### Demo Step 1 — Create a Domain

- **Demonstrates:** CLAUDE.md "New Domain Setup" workflow
- **Multi-phase:** Two terminal phases. Phase 1: `cd research-keystone` → Claude Code banner (establishes location context). Phase 2: `Create a new domain for AI trajectory research` → Domain Brief Q&A (3 questions + answers), file scaffold output with directory tree, and registry + commit confirmation. Use the trajectory domain as the example (prefix TRJ, topic: AI trajectory research). The terminal shows both the user's prompt and Claude's interactive responses.
- **Terminal title:** `terminal — ~/research`
- **Text panel:**
  - Description: "Three questions. One command. A fully scaffolded research environment."
  - Callouts: Domain Brief Q&A (trigger/scope/outcome establish charter), File scaffold (identical structure from templates), Seed questions (derived from brief, not generic)
- **Content source:** CLAUDE.md New Domain Setup (steps 1-9), Domain File Structure. Reference trajectory domain's CLAUDE.md for realistic Domain Brief answers.

#### Demo Step 2 — Start a Session

- **Demonstrates:** CLAUDE.md "Session Workflow / Start"
- **Multi-phase:** Two terminal phases. Phase 1: `cd research-domain-trajectory` → Claude Code banner (establishes domain context). Phase 2: `start session` → Session Dashboard with carry-forward context and open questions table (Critical + High priority groups). Use trajectory domain data for realistic question IDs and titles. End with the `/compact` suggestion and "What would you like to focus on?"
- **Terminal title:** `terminal — ~/research`
- **Text panel:**
  - Description: "Every session begins with full state recovery. The dashboard orients, the human directs."
  - Callouts: Four files read (THESIS.md, OPEN-QUESTIONS.md, DECISIONS.md, latest session note), Carry-forward (last session's unresolved work, not full recap), Structured state (protocol files, not transcript logs)
- **Content source:** CLAUDE.md Session Workflow Start (steps 1-6). Reference trajectory domain's OPEN-QUESTIONS.md and session-notes/ for realistic dashboard content.

#### Demo Step 3 — Inspect a Question

- **Demonstrates:** Individual question inspection from the structured backlog
- **Terminal script:** Simulate `show me Q-TRJ-12`. Show the question detail view: title ("Agent supply chain"), priority (High), status (Open), spawned-from reference, context paragraph explaining the supply-side gap in the Compact model, and research angle suggesting the agent ecosystem mapping approach.
- **Terminal title:** `claude — research-domain-trajectory`
- **Text panel:**
  - Description: "Each question has context, priority, and a clear research angle. Pick one and go."
  - Callouts: Structured backlog (every question has a defined shape, not freeform notes), Priority-driven (critical questions surface first), Research angle (the question itself suggests what investigation is needed)
- **Content source:** CLAUDE.md OPEN-QUESTIONS.md format. Use trajectory domain Q-TRJ-12 (agent supply chain) as the example.

#### Demo Step 4 — Adversarial Engine

- **Demonstrates:** ADVERSARIAL.md execution protocol — merged two-pass investigation with debate
- **Multi-phase:** Four terminal phases. Phase 1: `let's investigate this adversarially` → confirmation prompt, workstream 004 creation, Pass 1 agents (Researcher → Analyst → Reviewer → Counter-Thinker → Arbiter). Arbiter verdict: REFINE with specific refinement questions. Phase 2: empty command — a deliberate pause. The synthesis panel slides in showing the hypothesis and confidence breakdown while the terminal displays just an idle `> ` cursor. This is the "peek" beat: the user checks the system's synthesis before giving guidance. Phase 3: `the cost comparison is key — run pass 2` → synthesis panel hides, Pass 2 agents run with focused search on refinement questions, Arbiter CONCLUDE, Synthesizer produces hypothesis about three-tier agent supply chain stratification. Phase 4: User pushes back on the 70% open-source quality figure, system refines with task-dependency nuance, user confirms readiness to write up.
- **Terminal title:** `claude — adversarial engine`
- **Text panel:**
  - Description: "Six agents debate in isolation. Two passes. Then you weigh in."
  - Callouts: Pass 1 → verdict (agents run, Arbiter decides REFINE or CONCLUDE), Pass 2 → synthesis (refinement questions drive focused re-investigation), Your call (you debate the findings before anything becomes a thesis point)
- **Content source:** ADVERSARIAL.md agent roles, execution protocol. Use trajectory domain Q-TRJ-12 as the example question.

#### Demo Step 5 — Review Synthesis

- **Demonstrates:** Synthesis artifact review after adversarial investigation
- **Terminal script:** Simulate `show me the synthesis`. Brief terminal output showing workstream 004 status (CONCLUDED, 2 passes, 1 debate exchange), hypothesis summary, confidence breakdown (Direction HIGH, Magnitude MEDIUM, Timeline LOW), and falsifiability condition.
- **Artifact overlay:** Rendered synthesis card appears with full content: hypothesis, confidence levels (HIGH/MEDIUM/LOW tags), key supporting arguments, counter-arguments, and falsifiability conditions.
- **Terminal title:** `claude — research-domain-trajectory`
- **Text panel:**
  - Description: "The full adversarial output, rendered for review. Every claim has evidence tags and confidence levels."
  - Callouts: Hypothesis refined (the thesis evolved through debate — compare to original question), Confidence breakdown (direction vs. magnitude vs. timeline assessed separately), Falsifiable (explicit conditions that would disprove the claim)
- **Content source:** ADVERSARIAL.md synthesis output format. Use Q-TRJ-12 investigation results.

#### Demo Step 6 — Distill Thesis

- **Demonstrates:** Thesis point creation with dependency cascade
- **Terminal script:** Simulate `yes, let's generate the thesis`. Show reviewing synthesis for workstream 004, writing T-TRJ-15 with claim (three-tier agent supply chain stratification), evidence bullets, and falsifiability condition. Then show dependency cascade: Q-TRJ-12 moved to Resolved, T-TRJ-2 and T-TRJ-14 flagged for re-evaluation. Committed.
- **Terminal title:** `claude — research-domain-trajectory`
- **Text panel:**
  - Description: "Investigation crystallizes into a thesis point. Dependencies cascade — questions close, related points get flagged."
  - Callouts: One claim per point (direct assertion, no hedging), Dependency cascade (resolving a question ripples through related items), Committed (every change is versioned, never lost)
- **Content source:** CLAUDE.md Change Process (Adding an Item, thesis point writing rules, Dependencies). Use T-TRJ-15 for the agent supply chain thesis.

#### Demo Step 7 — Build a Presentation

- **Demonstrates:** PRESENTATION.md generation workflow with depth and audience choices
- **Multi-phase:** Five terminal phases. Phase 1: `build a presentation` → domain state reading (15 thesis points, 22 open questions), depth menu (Executive/Standard/Deep). Idle cursor waits. Phase 2: `standard` → audience menu (General/Investor/Builder/Domain expert). Idle cursor waits. Phase 3: `builder` → narrative pattern (Progressive build), story outline table (10 sections). Asks "Does this outline work?" Phase 4: `looks good, generate it` → generation output with section count, component summary, audience confirmation. Phase 5: empty command — deliberate pause. The presentation browser panel slides in showing a mini scrollable website preview. The viewport auto-scrolls through the presentation content for a few seconds, then pauses. Terminal shows idle cursor.
- **Terminal title:** `claude — research-domain-trajectory`
- **Text panel:**
  - Description: "Two choices: how deep and for whom. The system does the rest."
  - Callouts: Calibrated output (depth and audience shape the narrative, not just the content), Story arc (sections follow a narrative pattern, not a 1:1 thesis mapping), Single HTML file (same design system as this showcase — open and present)
- **Content source:** PRESENTATION.md Steps 1-3. Reference trajectory domain's THESIS.md for realistic thesis point counts.

#### Demo Step 8 — Extract Implications

- **Demonstrates:** SYNTHESIS.md implication extraction with lens selection
- **Multi-phase:** Three terminal phases. Phase 1: `ok let's generate the implications of the thesis` → thesis maturity check (15 points, 10 high-conviction), lens menu (General/Investor/Builder/Domain expert). Idle cursor waits. Phase 2: `builder` → "Extracting implications through Builder lens..." + separator + 4 implications output (each with source thesis points, confidence level, time horizon) + stress-test note + "Full details in the panel." + IMPLICATIONS.md created + committed. Phase 3: empty command — deliberate pause. The implications panel slides in showing IMPLICATIONS.md content. Terminal shows idle cursor.
- **Terminal title:** `claude — research-domain-trajectory`
- **Text panel:**
  - Description: 'The "so what" of your research. Each implication traces to specific thesis points and tells you what to do.'
  - Callouts: Lens-specific (implications shaped by your perspective — builder, investor, general), Action-oriented (things you can do, not things you can observe), Challenged (each implication stress-tested against inversion, crowded trade, execution risk)
- **Content source:** SYNTHESIS.md synthesis steps, implication extraction questions, challenge round. Reference trajectory domain's THESIS.md for realistic thesis point IDs.

---

## Demo Section Design

### Layout

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│    ●━━○───○─↻─○━━○───○━━○     breadcrumb bar        │
│    1  2   3  4   5  6  7  8  (top, centered)       │
│    Scaffold                                         │
│                                                     │
│  ┌────────────────────┐  ┌────────────────────┐     │
│  │ ● ● ●  terminal    │  │  01 Create a       │     │
│  │                     │  │     Domain          │     │
│  │ > Create a new...   │  │                     │     │
│  │                     │  │  Three questions.   │     │
│  │ What triggered...?  │  │  One command.       │     │
│  │ > AI is reshaping.. │  │  A fully scaffolded │     │
│  │                     │  │  research env.      │     │
│  │ ✓ Created ...       │  │                     │     │
│  │                     │  │  [key callouts]     │     │
│  └────────────────────┘  └────────────────────┘     │
│                                                     │
│         left: ~62%            right: ~38%           │
│                                                     │
└─────────────────────────────────────────────────────┘
```

- **Terminal** (left, ~62% width): macOS-styled terminal window
- **Text panel** (right, ~38% width): Section number, title, description, key callouts — synced to the active step
- **Breadcrumb** (top center): Numbered pills connected by a horizontal line

### Breadcrumb Bar

Eight numbered pills grouped into three color-coded tracks: Setup (amber, pills 1-2: Scaffold, Orient), Investigation (cyan, pills 3-6: Question, Investigate, Review, Distill), Synthesis (purple, pills 7-8: Present, Implications). Each group has a rounded border container with a tag label positioned above it.

- Each pill is wrapped with its step name label as a vertical pair (`.bc-pill-label` — flex column, centered). This keeps labels aligned directly below their pill regardless of group spacing or cycle arrows.
- Investigation group: a cycle arrow (↻) sits between pills 4 and 5 as a sibling of the pill-label wrappers, not inside one.
- Dashed connector lines (`.bc-connector`) between groups, with a `›` arrow cap.
- Active pill: filled with group color and glow shadow. Active label: group color.
- Completed pills: dim background, group color text.
- Future pills: outlined/hollow, dim text. Future labels: muted.
- Clickable — click any pill to jump to that step (instant, no animation).

### Terminal Animation (Hybrid)

When navigating to a new step:

1. **Terminal fades out** — existing content fades to 0 (150ms)
2. **Command types** — `> ` prompt appears, then command text types character-by-character (~25ms per char) with blinking cursor
3. **Response streams** — after command finishes, brief pause (300ms), then response streams character-by-character (adaptive: 8ms/char for short, 4ms/char for long responses) with cursor tracking the output position. Cursor fades out after streaming completes.
4. **Text panel crossfades** — right panel content fades out (150ms) then new content fades in simultaneously with terminal clear

**Skip behavior:** Clicking a pill directly shows the final state immediately — no typing animation.

---

## Generation Rules

### Design System

Copy the full CSS and JavaScript from `templates/presentation.template.html` into the showcase HTML. This includes:
- Variables, reset, typography
- Layout (section as slides, container)
- Slide reveal system
- Hero section styles
- All components (pullquote, card-grid, properties, stats-row, layers-stack, file-tree, progression-diagram)
- Slide navigation (arrow keys, wheel, touch swipe)
- Slide number indicator
- Demo zone CSS (super-slide container, breadcrumb, split layout, terminal animation, text panel)
- Responsive breakpoints

### Accent Color Override

The showcase uses amber instead of the default cyan accent:

```css
:root {
  --accent:      #f59e0b;
  --accent-dim:  rgba(245, 158, 11, 0.15);
  --accent-glow: rgba(245, 158, 11, 0.25);
}
```

### Demo Zone CSS

The demo zone requires additional CSS beyond the base presentation template:

- `.demo-slide` — absolutely positioned full-viewport slide (`position: absolute; inset: 0; height: 100vh`) with same transition classes as `.section` slides. Contains all 8 demo steps with internal phase navigation via the unified keyboard/wheel/touch handlers.
- `.demo-breadcrumb` — horizontal layout of grouped pill tracks. Each group (`.bc-group-container`) holds `.bc-pill-label` wrappers (pill + name as a vertical pair) with `align-items: flex-start` so labels sit below pills inside the group border. Connectors between groups use fixed `margin-top: 8px` to align with pill centers. Mobile: pill-label gap shrinks to 4px, connector margin-top to 1px.
- `.demo-split` — CSS grid (`62fr 38fr`) for terminal and text panel
- `.demo-terminal` — macOS-styled terminal with character-by-character streaming and persistent cursor. `.demo-cursor` blinks throughout command typing and response streaming, then fades out (`.demo-cursor.fading` — `animation: none; opacity: 0; transition: opacity 0.3s ease`). `.demo-stream-output` wraps streamed content (`white-space: pre-wrap`). `.demo-phase-sep` marks phase separators. `.demo-terminal-body` uses fixed `height: calc(100vh - 280px)` (not min-height/max-height) to prevent layout shift between steps. Mobile: `height: 45vh`
- `.demo-text-panel` — step number, title, description, callout bullets
- Responsive: on mobile (`max-width: 768px`), grid collapses to single column

### Demo JavaScript

The demo zone JavaScript manages:

1. **Step data** — array of 8 objects. Each has `label`, `terminalTitle`, text panel fields (`textNum`, `textTitle`, `textDesc`, `callouts`). Steps 1, 2, 4, 5, 7, and 8 use a `phases` array where each phase is `{prompt, command, response}`. Remaining steps are flat with top-level `command`/`response` (single-phase). `getPhaseData()` normalizes access. An `ARTIFACT_CONTENT` map (keyed by step index) is currently empty; infrastructure retained for future use. Step 7 uses a dedicated browser panel, Step 8 uses a dedicated implications panel.
2. **Slot-based phase mapping** — each phase is a slot. Total slots = sum of phase counts across all steps (currently 21: 3+2+1+4+2+1+5+3). `slotToStepPhase()` maps a slot index to `{stepIndex, phaseIndex}`. Reverse: `stepPhaseToSlot()`. The slide controller uses these to advance/retreat phases within the demo super-slide.
3. **Navigation entry point** — `goToStepPhase(stepIndex, phaseIndex, animated)`. Determines which transition to use based on whether the step changed, the phase advanced, or the phase retreated. Also manages panel logic: synthesis panel (step 3 phase 1), presentation panel (step 6 phase 4), implications panel (step 7 phase 2) — all mutually exclusive. Falls through to artifact overlay for any other steps in `ARTIFACT_CONTENT` (currently empty).
4. **Transitions:**
   - `animateFullStepTransition` — step changed: fade out all content (150ms) → clear → type command → stream response char-by-char with cursor. For multi-phase steps landing on phase > 0, chains `animateRemainingPhases` to sequentially animate subsequent phases.
   - `animatePhaseAdvance` — same step, phase incremented: append separator to previous phase container → create new phase container → type command → stream response.
   - `animatePhaseRetreat` — same step, phase decremented: fade out phase containers beyond target (`.fading` class, 150ms) → remove them → clean trailing separator.
   - `showStepInstant` — pill clicks and skip: shows all phases up to target immediately with no animation.
5. **Character streaming** — `streamResponse()` parses response HTML into tokens (tags, entities, plain chars), then reveals one visible character at a time while a blinking `.demo-cursor` tracks the output position. Speed is adaptive: short responses (≤400 visible chars) stream at 8ms/char with 20ms newline pauses; long responses (>400 chars) stream at 4ms/char with 10ms newline pauses. Tags are invisible tokens emitted instantly without breaking markup. `typeCommandThenReveal()` types the command char-by-char (25ms per char) with cursor, pauses 300ms, then calls `streamResponse()`. Cursor persists throughout and fades out (0.3s) after streaming completes.
6. **Pill clicks** — jump to last phase of target step (instant, no animation). Step color map: pills 1-2 → amber, pills 3-6 → cyan, pills 7-8 → purple.
7. **Slide controller** — `SLIDES` array of 6 entries (5 sections + 1 demo super-slide). `goToSlide(index, direction)` handles crossfade + vertical slide transitions. `navigateSlide(direction)` is demo-aware: when on the demo slide, it advances/retreats phases first, only crossing slide boundaries when hitting the first or last slot. Wheel uses a delta accumulator (threshold: 120px, cooldown: 600ms). Touch swipe triggers on >50px vertical delta. Keyboard: arrows, space, enter, home, end.
8. **Slide number indicator** — fixed-position morphing number (`05.N` for demo steps, `01`-`06` for overview/close slides). Updates via `updateSlideNumber()` called from `updateBreadcrumb()`.
9. **Initial state** — blank terminal (`demoPhase = -1`), text panel pre-populated for step 0. First entry into the demo slide triggers `goToStepPhase(0, 0, true)`.

### Content Rules

1. **Overview slides** (0-3) use standard presentation components with reveal animations triggered on slide activation
2. **Demo slide** (4) is the super-slide — no reveal animations, driven by phase navigation within the slide controller
3. **Assign `data-section` attributes** to all slides: Hero (0), Problem (1), Architecture (2), Questions-to-Thesis (3), Demo (4), Close (5)
4. **Terminal scripts** are stored as JavaScript data (HTML strings with span classes for syntax highlighting)
5. **Text panel content** is built dynamically by the step transition function

### Presentation Constraints

Rules that persist across regeneration. Each states what to do and why.

**No redundant section-claims.** If the body text following a section title already explains the concept, do not add a `section-claim` subtitle that restates it. Intent: section-claims are for sections where a punchy one-liner adds something the body text doesn't cover. Redundant claims dilute impact.

**File tree whitespace.** The `.file-tree` component CSS must include `white-space: pre` to preserve tree indentation and box-drawing characters (`├──`, `│`, `└──`). Intent: without this, browsers collapse newlines and the tree renders as a wall of text.

**Character-by-character streaming.** Terminal response output uses `streamResponse()` — an HTML-aware character streamer that reveals one visible character at a time with a persistent blinking cursor tracking the output position. Speed is adaptive: 8ms/char for short responses (≤400 visible chars), 4ms/char for long ones (>400), with proportional newline pauses (20ms/10ms). The parser tokenizes HTML tags and entities so markup is never broken mid-tag. The cursor fades out (0.3s) after streaming completes. Intent: character-by-character output with a trailing cursor creates authentic terminal feel; line-by-line block reveals looked like a slideshow.

**Phase container fading.** New `.demo-phase-container.fading` class (`opacity: 0; transition: opacity 0.15s ease`) enables phase retreat animation — when scrolling back within a multi-phase step, later phases fade out before removal. Intent: clean visual transition rather than instant disappearance.

**Pill-label pairing.** Each breadcrumb pill is wrapped with its step name in a `.bc-pill-label` flex column (centered, 8px gap). Labels live inside the group container, not in a separate row below. The group container uses `align-items: flex-start` and `padding-bottom: 10px`. The cycle arrow uses `line-height: 30px` (24px mobile) to align with the pill row. Connectors use `margin-top: 8px` (1px mobile) instead of `align-self: center`. Intent: a separate `.bc-step-names` row couldn't align with pills because groups have different internal spacing (padding, gaps, cycle arrows). Pairing each pill with its label as a single unit guarantees alignment regardless of group layout.

**Artifact overlay.** A centered overlay card (`.artifact-overlay` + `.artifact-card`) infrastructure retained for future use. No steps currently use it — Step 5 (Review) uses the synthesis panel, Step 7 (Present) uses a browser panel, Step 8 (Implications) uses the implications panel. The overlay uses `position: absolute` within the demo slide, with opacity transition (0.35s) and scale transform for entrance. Overlay content is stored in an `ARTIFACT_CONTENT` map keyed by step index (currently empty). The overlay auto-shows when navigating to an overlay step and auto-hides when navigating away. Mobile: card padding shrinks, max-height reduces to 60vh. Intent: retained infrastructure for future steps that need a rendered overlay card.

**Synthesis panel pause-peek-resume.** Demo Step 4 (Adversarial Engine) uses a 3-beat flow: Pass 1 streams and ends with an idle cursor (no panel), an empty phase inserts a pause where the synthesis panel slides in (`.synthesis-panel.visible`, terminal and text panel blur via `.synth-active`), then the next phase hides the panel and resumes with Pass 2. The empty phase uses `command: ''` and `response: ''` — existing panel-only phase handling renders just a blinking cursor with no typing animation. The synthesis panel trigger in `goToStepPhase` targets `stepIndex === 3 && phaseIndex === 1`. Intent: the pause lets the viewer absorb Pass 1 output, peek at the system's synthesis for context, then resume with informed guidance — mirroring the actual research flow where the human checks synthesis before directing the next pass.

**Presentation browser preview panel.** Demo Step 7 (Build a Presentation) uses a browser-chrome slide-in panel (`.presentation-panel`) following the same pattern as the synthesis panel. The panel slides in from the right during the empty Phase 5 (`stepIndex === 6 && phaseIndex === 4`). Browser chrome: traffic-light dots + URL bar showing the file path. Viewport contains a mini presentation (static HTML resembling the design system output). Auto-scroll: after the slide-in transition completes (~600ms delay), the viewport content scrolls upward at ~30px/s for 3-4 seconds via requestAnimationFrame, then stops at a section boundary. Blur: `.pres-active` on `.demo-split` applies the same blur/opacity treatment as `.synth-active`. Callout: amber-bordered speech bubble (matching showcase accent). Mobile: bottom-sheet, same as synthesis panel. Intent: showing a real browser with scrolling content demonstrates the system produces an actual navigable website, not a static card — the auto-scroll draws the eye and reinforces that it's a full document.

**Implications panel.** Demo Step 8 (Extract Implications) uses an IDE-chrome slide-in panel (`.implications-panel`) following the same pattern as the synthesis and presentation panels. The panel slides in from the right during the empty Phase 3 (`stepIndex === 7 && phaseIndex === 2`). IDE chrome reuses `.synthesis-ide` and children (titlebar, dots, filename, body) — no duplicated CSS. Filename shows `IMPLICATIONS.md`. Content: 4 implication cards with confidence-colored backgrounds (green for HIGH, yellow for MEDIUM), source references, time horizons, and a stress-test summary. Callout: green-bordered speech bubble (`.impl-callout`, using `var(--green)` border and green shadow). Blur: `.impl-active` on `.demo-split` applies the same blur/opacity treatment as `.synth-active` and `.pres-active`. All three panels are mutually exclusive in `goToStepPhase`. Mobile: bottom-sheet (same as synthesis/presentation panels), callout hidden. Intent: showing the rendered IMPLICATIONS.md file demonstrates that implications are real artifacts — traced to thesis points, confidence-tagged, and actionable — not just terminal output.

**Progression diagram layout (compact).** Section 3 uses `.section--compact` and an inline SVG progression diagram (`.progression-diagram`). Desktop: inverted triangle arrangement (viewBox `0 0 880 480`) — Investigation (top-left) and Thesis (top-right) form the upper edge, Synthesis (bottom-center) forms the apex. Containers use `h=200` with circles `r=48` and synthesis circle `r=56`. Mobile: vertical stack (viewBox `0 0 320 600`) with circles `r=38` and synthesis `r=48`. Swapped via CSS `display: none`/`display: block` at 768px. Same inverted triangle arrangement, cycle arrows, and triangle-edge connectors as before, scaled proportionally. Intent: compact sizing ensures the diagram + shortened body text fits on a single 900px viewport slide without overflow.

**Slide-deck navigation.** The showcase uses discrete slide-based navigation, not scrolling. `body { overflow: hidden; height: 100vh; }`. Each `.section` and the `.demo-slide` are absolutely positioned full-viewport elements. Navigation uses a unified handler: arrow keys, space, enter advance; wheel uses a delta accumulator (threshold 120px, cooldown 600ms); touch swipe triggers on >50px vertical delta. The demo super-slide intercepts navigation to advance/retreat internal phases first. A morphing slide number indicator (`.slide-number`, fixed bottom-right, 120px font at 8% opacity) shows `01`-`06` for overview slides and `05.N` for demo steps. No `#progress` bar, no scroll-hint, no presentation mode toggle, no dividers between sections. Intent: slide-deck navigation gives discrete, controlled progression and eliminates scroll-driven jank from the demo zone.

### Writing Style

- Confident, precise, present tense.
- Short sentences mixed with longer explanatory ones.
- No hedging language.
- Explain Keystone as a practitioner would to a new user — direct, concrete, not salesy.
- Terminal scripts show realistic Claude Code interactions, not idealized demos.
- **Terminal content line width.** DEMO_STEPS terminal content (response strings) should use ~85-90 character lines. The terminal is wide enough for ~96 chars at 13px monospace; premature wrapping at 55-65 chars looks artificially narrow. Prose, table descriptions, and Q&A answers should flow to the natural terminal width. Structurally formatted content (file trees, outline tables) is exempt.

### Metadata Comment

The HTML `<head>` must include:

```html
<!--
  Keystone Research — Showcase
  Type:       showcase
  Generated:  YYYY-MM-DD
  Protocol:   SHOWCASE.md
  Sources:    CLAUDE.md, ADVERSARIAL.md, SYNTHESIS.md, PRESENTATION.md
  Phase:      2 (interactive demo)
-->
```

---

## Updating the Showcase

The showcase may become stale when protocols are revised. Do not auto-update. When asked to update:

0. **Choose workflow.** For protocol-driven content refreshes, use spec-first. For design or layout changes where visual feedback matters, use visual-first (see Regeneration Contract).
1. Check the metadata comment for the generation date and sources.
2. Compare protocol files against their state at generation time (use git diff or file modification dates).
3. Identify which sections are affected by protocol changes.
4. Propose updates to the user, categorized:
   - **Content refresh** — prose or demo scripts need to reflect protocol changes. No SHOWCASE.md edit needed; regenerate from existing specs.
   - **Structural change** — a section needs different components, a new section is needed, or a demo step needs restructuring. Update the relevant Section Blueprint or Demo Step Spec first.
   - **Presentation fix** — a CSS rule, ordering convention, or cross-cutting pattern needs to change. Add or update a Presentation Constraint.
5. After any SHOWCASE.md updates, regenerate affected sections. Apply all Presentation Constraints during regeneration. Preserve unchanged sections.
6. **Cleanup.** Delete any `index.manual.html` snapshot once the regenerated output is accepted.
