# Presentation Workflow

Triggered by "build a presentation", "present this thesis", or similar. Produces a slide-deck web narrative from any domain's thesis.

## Prerequisites

This workflow depends on the `/frontend-slides` skill for rendering. Before proceeding, check that the skill is installed:

1. **Check:** Look for the skill directory at `~/.claude/skills/frontend-slides/SKILL.md`.
2. **If missing:** Inform the user:

   > The `/frontend-slides` skill is required but not installed. Install it by running:
   > ```
   > git clone https://github.com/zarazhangrui/frontend-slides.git ~/.claude/skills/frontend-slides
   > ```
   > Then restart this workflow.

3. **If present:** Proceed to Step 1.

---

## Step 1: Story Proposal

Read the domain's THESIS.md, OPEN-QUESTIONS.md, DECISIONS.md, and the most recent session note. Note the `categories` in the THESIS.md frontmatter — they indicate thematic clusters and suggest natural groupings for the outline, but do not dictate narrative structure. Produce a **narrative outline** using `templates/presentation-outline.template.md`. This is not a 1:1 mapping of thesis points — it is a restructured story arc optimized for an audience.

**Identify the narrative pattern:**

| Pattern | Shape | When to use |
|---------|-------|-------------|
| Progressive build | Each section depends on the previous — a chain of logic | Thesis points have strong dependency chains (A → B → C) |
| Progressive build (educational) | Each section teaches one concept and sets up the next — assumes no prior knowledge | Educational framing selected in Step 2 |
| Hub and spoke | Central claim with independent supporting points | One dominant thesis with several independent implications |
| Tension and resolution | Problem → failed models → breakthrough insight | Thesis emerged from overturning a prior assumption |

**For each section, define:**
- Section number and title
- Type: `framing` · `framework` · `evidence` · `tension` · `resolution` · `open-question`
- Sources: which T-, Q-, or D- IDs it draws from
- Claim: the single core assertion (one sentence)
- Pull quote: the strongest single sentence — what the audience remembers
- Content notes: what to include at the chosen depth level
- Transition: the logical bridge to the next section

**Review checklist (present to user):**
- Does the arc tell a story, not just list thesis points?
- Are the pull quotes sharp — would someone remember them?
- Does each transition create a logical bridge?
- Do thesis points from the same category appear in related sections (unless the narrative intentionally separates them)?
- Are the open questions honest about what's unresolved?

Present the outline. Wait for user refinement. Iterate until approved. Do not proceed to generation without explicit approval.

---

## Step 2: Audience Calibration

Three axes. Confirm all with the user.

**Depth — how much content:**

| Level | Sections | Content per section | Read time |
|-------|----------|-------------------|-----------|
| Executive | 5–7 | Claim + one supporting sentence. No evidence blocks. No open questions. | ~3 min |
| Standard | 8–12 | Claim + key argument + one visual/diagram. Select open questions. | ~8 min |
| Deep | 12–20+ | Full argument, evidence, frameworks, diagrams, tensions, open questions. | ~15 min |

**Framing — whose lens:**

| Framing | Emphasis shift |
|---------|---------------|
| General | Balanced across all sections. Default. |
| Educational | Teach from scratch. Assume no prior knowledge. See Educational Content Rules below. |
| Investor | Weight toward defensibility, value concentration, market sizing, risk. |
| Builder / Operator | Weight toward practical implications, infrastructure gaps, mode-of-entry, actionable structure. |
| Domain expert | Assume familiarity with basics. Weight toward novel claims, frameworks, and tensions. |

Framing shifts emphasis within the approved outline — it does not change the section order or add new sections. Exception: Educational framing may add foundation slides before the core content (see Educational Content Rules).

---

## Educational Content Rules

When Educational framing is selected, these rules override the default writing style. The goal is to teach someone who has never encountered the domain before. Every section must stand alone as a self-contained explanation.

### Structure Rules

1. **Lead with the familiar.** Before introducing any new concept, establish what the audience already knows. Start with everyday experience and build toward the domain-specific claim.
2. **One concept per slide.** Each slide teaches exactly one idea. If a slide requires understanding two new concepts, split it.
3. **Foundation before evidence.** The first third of the presentation establishes foundational understanding. No evidence slides, framework slides, or data tables until the audience can follow them. The typical educational arc:
   - What is the thing we are talking about? (grounded in what the audience already knows)
   - What changes about it? (what is new or different)
   - What it is not (pre-empt misconceptions)
   - How it compares to the nearest alternative the audience may confuse it with
   - Then: evidence, frameworks, tensions, opportunities, unknowns
4. **"What It Is Not" slide.** Always include a slide that explicitly addresses the most common misconceptions. People learn faster when wrong mental models are named and corrected.
5. **Explain before you name.** Describe the concept in plain language first, then introduce the term. Example: "Both sides of a trade — the asset and the payment — settle in the same instant. This is called delivery versus payment." Not: "Delivery versus payment (DvP) enables atomic settlement."

### Language Rules

6. **No unexplained abbreviations.** Every abbreviation must be spelled out and explained on first use. Not just spelled out — explained. "The Federal Deposit Insurance Corporation (FDIC) — the US government agency that guarantees bank deposits up to $250,000" not just "the Federal Deposit Insurance Corporation (FDIC)."
7. **No jargon without context.** Every domain term must be introduced with a plain-language explanation. If a term appears in a visual component (card, table row, stat label), the body text on that slide or a preceding slide must have explained it.
8. **Explain transaction types.** When listing transaction types (e.g., in a data table), add a brief plain-language description. "Intraday repo — banks lending securities to each other for hours, not days" not just "Intraday repo."
9. **Use concrete examples.** Abstract claims need grounding. "In 2023, Silicon Valley Bank lost $42 billion in deposits in a single day" not "bank runs can be severe." Name real institutions, real numbers, real events.
10. **Body text word budget is relaxed.** Educational slides may use up to 3 body-text paragraphs per slide (vs 1–2 for other framings) to provide the explanation space needed. Each paragraph still caps at 50 words. If more space is needed, split the slide.

### Outline Adjustments

When building the outline for Educational framing:

- Add a "How [Domain] Works Today" slide as slide 1. This grounds the audience in the status quo before introducing anything new.
- Add a "What Changes" slide after the definition. This separates "what it is" from "why it matters."
- Add a "What It Is Not" slide before any comparison with related instruments.
- Explain the comparison instrument (e.g., stablecoins) in enough detail that the audience understands both sides before seeing the contrast.
- In framework and data slides, explain what each row/card means — do not assume the audience knows transaction types, regulatory frameworks, or economic models.

---

## Step 3: Generate via /frontend-slides

Invoke the `/frontend-slides` skill with the approved outline and calibration. The skill handles visual design, style selection, animations, and HTML generation.

**What to pass to the skill:**

1. **All section content.** For each section in the approved outline: title, claim, pull quote, body text, visual component descriptions (card grids, stats, stacks, tables, etc.), and which thesis point IDs it draws from (for HTML comments only).
2. **Metadata comment.** Include in the prompt: domain name, prefix, generation date, depth level, content slip setting, and source thesis point IDs.
3. **Content rules.** Include in the prompt: the banned content list, confidence display rules, and word budgets from this file.
4. **Educational rules.** If Educational framing was selected, include the Educational Content Rules in the prompt.
5. **Inline editing preference.** Ask the user whether they want in-browser text editing.
6. **Output path.** `research-domain-<name>/presentation/index.html`.

The `/frontend-slides` skill will handle style discovery (mood → previews → selection) and HTML generation. Do not override its design choices — the skill owns visual presentation.

7. **Screen utilization overrides.** After the skill includes `viewport-base.css` in the `<style>` block, append the full contents of `research-keystone/templates/presentation-overrides.css` immediately after it. This scales up fonts, spacing, and containers by ~25% for better screen utilization. The overrides cascade on top of the skill's base styles without modifying them.

**Content transformation rules still apply when preparing section content for the skill:**

1. **Extract the claim.** One sentence, 25 words max. This becomes the section claim.
2. **Kill the history.** Delete everything about how the claim evolved — prior versions, adversarial findings, revision notes.
3. **Select evidence, not arguments.** Pick 2–4 data points that support the claim. Map them to visual components (stats, cards, layers).
4. **Write the argument fresh.** Do not compress, summarize, or adapt the thesis narrative. Write new prose for the audience.
5. **Embed confidence.** Apply the Confidence Display table. HIGH claims get pull quotes. MEDIUM claims get scoped body text. LOW/CONTESTED claims get question cards.
6. **Cut qualifications.** One qualification sentence per section maximum. Omit research-internal nuances the audience cannot act on.

**Per-section content check.** Before writing each section's content for the skill, run this checklist:
- Any sentence referencing thesis evolution? → delete
- Any visible T-/Q-/WS- ID? → remove from display text (keep in HTML comments only)
- Any raw confidence tier label? → replace with descriptive language per Confidence Display table
- Any paragraph over its word budget? → cut or restructure
- Any banned content phrase? → rewrite from the claim
- Would a reader with zero research context understand this section? → if not, rewrite
- (Educational only) Any unexplained abbreviation or jargon? → spell out and explain
- (Educational only) Any concept used before it was introduced? → reorder or add explanation

---

## Content Rules Reference

**Writing style for presentation content:**
- Confident, precise, present tense. 25-word sentence cap (matching keystone Voice & Tone).
- No hedging language ("might", "could potentially", "it seems").
- No meta-commentary about the research process. State the claim, not how it was derived.
- Pull quotes are the sharpest possible formulation — edit ruthlessly.
- Write fresh prose from the claim. Do not compress, paraphrase, or adapt thesis file text. The presentation argument is written from scratch.
- One qualification per section maximum. If a claim needs more hedging, it belongs in the thesis, not the presentation.

**Banned content — never appears in presentation output:**

| Category | Examples | Fix |
|----------|----------|-----|
| Process narrative | "adversarial review found", "two passes concluded", "original thesis claimed", "revised after", "falsified" | Delete. State the current claim only. |
| Internal IDs as display text | T-TRJ-1, Q-TRJ-30, WS-006 | Remove from visible content. IDs belong only in HTML comments or metadata. |
| Raw confidence tiers | LOW, MEDIUM-LOW, LOW-CONTESTED, MEDIUM, HIGH | Replace with descriptive language per Confidence Display table below. |
| Research-internal framing | "strong-form claim", "weak-form revision", "falsification window", "prosthetic instability" | Rewrite in plain audience language. |
| Intra-thesis self-correction | "we originally thought X, but now believe Y" | Delete history. State Y directly. |
| Hedge statuses | "substantially addressed", "partially resolved" | State what is known. Frame unknowns as open questions. |

**Confidence display rules:**

| Thesis confidence | Presentation language | Visual treatment |
|-------------------|-----------------------|------------------|
| HIGH | State directly, no qualifier | Use as a claim or pull quote without hedging |
| MEDIUM | Scope the claim ("current evidence shows", "across documented cases") | Acceptable for claims and cards |
| LOW-MEDIUM | Flag conditionality ("if X holds, then Y") | Use in body text, not pull quotes |
| LOW / CONTESTED | Frame as open ("the hypothesis is X; counter-evidence suggests Y") | Present as a question card or tension, not as a claim |

For visual components (stack badges, layer labels, phase labels), use descriptive labels ("Documented and operating now", "Emerging pattern", "Open hypothesis") — never raw tier names.

**Word budgets per component:**

| Component | Budget | Used in layouts | Educational override |
|-----------|--------|-----------------|---------------------|
| Hero subtitle | 15 words | hero | 20 words |
| Section claim | 25 words | all except continuation | 30 words |
| Body text paragraph | 50 words | claim-narrative, continuation | 50 words (up to 3 per slide) |
| Pull quote | 20 words | claim-only, claim-narrative | 20 words |
| Card description | 30 words | claim-evidence, data-slide | 40 words |
| Layer / phase description | 25–40 words | claim-evidence | 40 words |
| Question context | 30 words | question-slide | 40 words |
| Stat label | 10 words | claim-evidence | 15 words |

Exceeding a budget by 1–2 words is acceptable if cutting would damage clarity. Exceeding by more than 5 words means the text needs restructuring.

---

## Updating a Presentation

When thesis points are revised, the presentation is stale. Do not auto-update. When asked to update:
1. Check the metadata comment for which T- IDs were included.
2. Diff against current THESIS.md — identify what changed.
3. Propose outline changes to the user.
4. Regenerate affected sections only, preserving the rest.
