# Builder Lens

Framing: "What should I BUILD given this thesis?"

## Prompts

For each thesis point or thesis cluster, ask:

- What does this imply about WHAT to build?
- What does this imply about HOW to build it (architecture, tradeoffs)?
- What does this imply about what NOT to build (anti-patterns, dead ends)?
- What does this imply about WHEN to build (sequencing, dependencies)?
- What does this imply about WHO can build it (skills, team composition)?

## Example Implication Shapes

**Build:** Build X because the thesis establishes Y, which means the lack of X is a critical gap.

**Don't build:** Avoid Z because the thesis establishes that the underlying assumption Z relies on is false.

**Build with constraint:** Build X but only if/when Y, because the thesis shows Y is the precondition for X to work.

**Sequence:** Build X before Y, because the thesis shows X is foundational and Y depends on it.

## Output Format

Each implication maps to `docs/mutations/implication.md` schema. The Builder lens implications should explicitly state:
- What to build (or not build)
- The thesis IDs this is grounded in
- The constraint or precondition (if any)
- What success looks like
