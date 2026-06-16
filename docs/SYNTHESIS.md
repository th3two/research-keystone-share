# Synthesis Workflow

Triggered by "synthesize" or similar. Moves from descriptive thesis ("what is true") to prescriptive implications ("what to do about it"). The thesis describes the world. The synthesis tells the builder where to stand in it.

**Prerequisite:** At least 3 active thesis points in the domain.

**Additional input:** If a `DESIGN-DECISIONS.md` file exists in the domain, read it alongside the thesis. Design decisions are user-imposed constraints (operational, architectural, or strategic) that are not empirical claims but shape which implications are extracted and how they are framed. Treat them as fixed constraints during synthesis — do not challenge them as you would thesis points.

---

## Step 1: Thesis Compression

Read all active thesis points and any design decisions. Produce a **dependency graph** showing the causal chain (which points depend on which). Identify the **load-bearing claims** — the 2-3 assertions that, if wrong, collapse the most downstream conclusions. Present to user for validation before proceeding.

---

## Step 2: Lens Confirmation

Confirm the action surface with the user. The lens shapes which implications are extracted and how they are framed.

| Lens | Emphasis |
|------|----------|
| Builder / Operator | What to build, how to position, which infrastructure gaps to fill, what operating model to adopt |
| Investor / Allocator | Where to put capital — sectors, asset classes, timing, concentration risk |
| Career / Personal | How to position skills, career trajectory, and personal development relative to structural shifts |
| General | Balanced across all action surfaces |

The lens applies to all subsequent steps. A single domain can have multiple IMPLICATIONS.md files if synthesized through different lenses — append the lens to the filename (e.g., `IMPLICATIONS-investor.md`). The default `IMPLICATIONS.md` uses whatever lens was chosen.

---

## Step 3: Implication Extraction

For each thesis point — and especially for *combinations* of thesis points that interact — ask:

1. **If this is true, what should you do differently starting today?** (direct implications)
2. **What is now a bad bet that most people still think is a good bet?** (contrarian implications)
3. **What becomes urgently valuable that nobody is building yet?** (opportunity gaps)
4. **What existing asset, skill, or position appreciates or depreciates?** (portfolio implications)
5. **What decision has a closing window?** (time-sensitive implications)

Then apply **lens-specific supplementary questions** to sharpen extraction:

| Lens | Supplementary questions |
|------|------------------------|
| Builder / Operator | What's the build order — what must exist before other things can be built? Is this one system or many? What's the minimum viable first build? What's a research prerequisite vs. an engineering task? |
| Investor / Allocator | Where does capital concentrate — one bet or a portfolio? What's the funding sequence? Where's the moat — what's hard to replicate once built? What timing advantage exists? |
| Career / Personal | What skill appreciates fastest relative to current supply? What credential or position becomes worthless? Where does early positioning compound? What's the switching cost of waiting? |
| General | Which implications cluster by action type (build, avoid, position, research)? What depends on what? Where do the lenses disagree — what's good for a builder but bad for an investor, or vice versa? |

The universal questions find the implications. The lens-specific questions shape them into actionable structure.

Each implication gets:

| Field | Description |
|-------|-------------|
| **ID** | `I-{PREFIX}-{N}` — sequential within domain |
| **Title** | Short imperative phrase |
| **Claim** | One assertive sentence stating the implication |
| **Derived from** | Which T- and Q- IDs support this |
| **Confidence** | `high` / `medium` / `low` — inherited from source thesis points, degraded by inference distance |
| **Time horizon** | `immediate` (<6 months) / `near-term` (6 months – 2 years) / `structural` (2+ years) |
| **Action surface** | What concrete move this implies — build X, avoid Y, position for Z |

**Extraction rules:**
- One implication per entry. If it contains two independent actions, split it.
- Language is direct and imperative — "Build X" not "One might consider building X."
- The claim must be specific enough that a builder could act on it this week, or it must state explicitly what prerequisite is missing.
- Combinations matter more than individual points. The most valuable implications arise from intersecting two or more thesis points that produce a non-obvious conclusion.

---

## Step 4: Challenge Round

Before finalizing, stress-test each implication against three tests:

| Test | Question | Failure mode |
|------|----------|--------------|
| **Inversion** | If the supporting thesis point is wrong, does this implication reverse or just weaken? | Implication is fragile — depends on a single unvalidated claim |
| **Crowded trade** | Is this obvious enough that everyone will act on it, eliminating the advantage? | Implication is correct but not actionable — no edge |
| **Execution** | Can you actually act on this with your current resources and position? | Implication is true but abstract — needs decomposition into concrete steps |

Flag implications that fail any test. Do not remove them — mark them with the failure mode in the Challenge Log. An implication that fails the inversion test but is high-value becomes a research priority (what would confirm or deny the supporting thesis?).

---

## Step 5: Prioritization

Rank implications by: **confidence x urgency x actionability**.

- **Confidence:** How strong is the chain from thesis to implication?
- **Urgency:** Is the window closing? Does delay reduce the value?
- **Actionability:** Can you start this week, or does it require prerequisites?

Present as a prioritized table. The top 3-5 implications become the "so what" of the domain — the minimum viable synthesis.

---

## Step 5b: Scope Signal for Derivation

After prioritization, determine whether the implications point toward derivation — system design, detailed specifications, or other downstream work that requires moving from "what to do" to "how to do it."

Ask:

1. **Do the implications cluster around one buildable system or multiple?** Group implications by what they'd require you to build. If most point to a single system with subsystems, that's one derivation scope. If they split into independent systems, that's multiple.
2. **What research prerequisites must resolve before system design can start?** Some implications are actionable now; others depend on empirical answers that don't exist yet. Separate them. Research prerequisites become scoping constraints, not derivation inputs.
3. **What's the minimum viable scope for the first derivation?** Not the full system — the smallest build that answers the most open questions. Often this is a pilot or proof-of-concept that validates the load-bearing claims.

Output: a brief scope statement (3-5 sentences) at the end of IMPLICATIONS.md or as a note to the user. This bridges synthesis to derivation without requiring a separate workflow. The derivation workflow picks up from here.

---

## Step 6: Output

Write `IMPLICATIONS.md` (or `IMPLICATIONS-{lens}.md` for non-default lenses) in the domain directory.

Structure:

```markdown
---
domain: {{domain_name}}
last_updated: YYYY-MM-DD
implication_count: N
derived_from: [thesis_point_IDs]
lens: builder | investor | career | general
---

# {{Domain}} — Implications

[One paragraph: what the thesis says, compressed. What the synthesis asks: given this world, where do you stand?]

## Load-Bearing Claims

[The 2-3 thesis points that, if wrong, collapse the most implications. Stated plainly so the reader knows what bets they are making.]

## Summary

[Top 3-5 implications, one sentence each, ranked by priority.]

## Full Implications

### I-{PREFIX}-1: [Title]

**Claim:** [One sentence]
**Derived from:** [T-XXX-N, T-XXX-N]
**Confidence:** [high / medium / low]
**Time horizon:** [immediate / near-term / structural]
**Action surface:** [Concrete move]

[2-3 sentences of reasoning — why this follows from the thesis, what makes it non-obvious, and what the first step is.]

---

[Repeat for all implications]

## Challenge Log

[Implications that failed stress tests, with the failure mode and what would resolve it.]

## Open Threads

[Implications that need more thesis development before they become actionable. Link to relevant Q- IDs.]
```

---

## Updating Implications

When thesis points are revised, implications may be stale. Do not auto-update. When asked to update:

1. Check which T- IDs each implication derives from.
2. Identify which source thesis points changed.
3. Re-run the challenge round on affected implications.
4. Propose changes to the user before modifying.

---

## Session Integration

- `IMPLICATIONS.md` is **not** read during session start (too much context). It is read only when the synthesis workflow is triggered or when the user explicitly requests it.
- When a thesis point that supports an implication is revised, flag the implication as potentially stale in the session close workflow.
- Implications do not get their own IDs in HISTORY.md — they are derived artifacts, not primary research. If an implication is invalidated, remove it from IMPLICATIONS.md and note the reason in the Challenge Log.
