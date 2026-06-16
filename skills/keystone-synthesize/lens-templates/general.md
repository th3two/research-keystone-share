# General Lens

Framing: "What domain-agnostic implications does this thesis carry?"

## Prompts

For each thesis point or thesis cluster, ask:

- What does this imply about the broader system this thesis sits within?
- What second-order effects follow from this thesis being true?
- What other beliefs or behaviors should change in light of this?
- What predictions does this thesis make that are testable?
- What does this thesis make MORE likely / LESS likely about the future?

## Example Implication Shapes

**Second-order effect:** If thesis X is true, then Y follows because Z.

**Belief revision:** Belief A should be revised because the thesis contradicts A's foundation.

**Behavior change:** Behavior B is now suboptimal because the thesis establishes a better alternative.

**Prediction:** The thesis predicts that observable C will occur within timeframe D.

**Likelihood shift:** The thesis makes outcome E more likely / less likely than previously thought.

## Output Format

Each implication maps to `docs/mutations/implication.md` schema. The General lens implications should explicitly state:
- The second-order claim or predicted effect
- The thesis IDs grounding it
- Confidence (HIGH / MEDIUM / LOW)
- What would invalidate the implication

## Use This Lens When

- Multiple specific lenses (Builder / Investor / Career) all partially apply but none fits cleanly
- The thesis is foundational enough that downstream effects are systemic
- The audience for the implications is broad / not yet defined
