# Domain Brief Template

The four questions to ask when scaffolding a new research domain.

---

## Question 1: What triggered this domain?

Why research this *now*? What event, observation, or decision created the need?

**How to use the answer:**
- Becomes the opening paragraph of CLAUDE.md scope section
- Informs the seed questions (the trigger usually implies the first question to investigate)

---

## Question 2: What's the scope boundary?

What's in and explicitly out? Be specific about what this domain does NOT cover.

**How to use the answer:**
- Becomes the scope statement in CLAUDE.md
- Derives 2-4 initial categories for THESIS.md frontmatter
- Helps avoid scope creep — explicit out-of-scope items go in CLAUDE.md "Not in scope" section

---

## Question 3: What's the intended outcome?

Business, investment thesis, technical decision, operational decision, etc.?

**How to use the answer:**
- Becomes the "Outcome" line in CLAUDE.md
- Shapes the synthesis lens the user is most likely to want (Builder / Investor / Career / General)
- Used by `/ks-help` to suggest relevant skills

---

## Question 4: Any known constraints or dependencies?

Regulations, timelines, other domains, technical constraints, organizational constraints?

**How to use the answer:**
- Constraints listed in CLAUDE.md "Constraints" section
- Domain dependencies recorded in CROSS-REFERENCES.md
- Time pressures may inform initial Q- priorities

---

## Seed Question Generation

From the brief answers, generate 3-5 initial open questions. Examples of what to look for:

- The trigger usually implies one or two foundational questions ("What evidence supports the trigger condition?")
- The scope boundary often implies investigation questions about the boundary itself
- The intended outcome often implies measurement questions ("How will we know if X is the right answer?")
- Constraints often imply feasibility questions

Each seed question gets a Q-`<PREFIX>`-N ID, a priority (Critical / High / Medium / Low — initial seed questions usually start at High or Critical), and a brief context paragraph.
