# Refinement Prompts

Templates for the Arbiter's REFINE decision. Arbiter writes one of these to instruct the next pass.

## REFINE Decision Format

```
DECISION: REFINE
RATIONALE: <why pass N is insufficient>
REFINEMENT_PROMPT: <specific instruction for the next pass>
TARGETED_AGENTS: <which agents the refinement most affects — informs which agent's input matrix gets the prompt>
```

## Common Refinement Patterns

### Insufficient evidence

```
The Researcher provided <N> sources but none address <specific aspect>. The next pass should focus
research on <aspect> with priority on <type of evidence — primary sources, recent data, expert testimony, etc.>.
```

### Weak counter-argument

```
The Counter-Thinker's challenge is too narrow / too easily dismissed by the Analyst's framework.
The next pass should explore <specific alternative perspective> or <specific failure mode>.
```

### Analytical gap

```
The Analyst structured the argument well but missed <specific consideration>. The next pass should
explicitly address <consideration> in the framework.
```

### Reviewer concern unaddressed

```
The Reviewer flagged <issue> but the Counter-Thinker did not engage with it. The next pass should
treat <issue> as a primary concern.
```

## ESCALATE Decision Format

```
DECISION: ESCALATE
RATIONALE: <why this question can't be resolved by the engine>
RECOMMENDED_HUMAN_ACTION: <what a human should do — split the question, gather missing data, abandon, etc.>
PARTIAL_FINDINGS: <what HAS been established, even if the central question is unresolved>
```

## CONCLUDE Decision Format

```
DECISION: CONCLUDE
CONFIDENCE: <HIGH | MEDIUM | LOW>
RATIONALE: <why the synthesis is sufficient>
CAVEATS: <what's still uncertain, what would change the conclusion>
```

The Synthesizer reads the CONCLUDE decision and produces the final findings document.
