# Input Matrix

Which agent sees which prior outputs. Strict — agents that don't have an input listed here MUST NOT receive it. Isolation is what makes the engine adversarial.

## Pass 1

| Agent | Inputs |
|---|---|
| Researcher | Initial question only |
| Analyst | Initial question + Researcher output |
| Reviewer | Initial question + Researcher + Analyst |
| Counter-Thinker | Initial question + Researcher + Analyst (NOT Reviewer — counter-thinker should form opposing view independently) |
| Arbiter | Initial question + Reviewer + Counter-Thinker (NOT raw Researcher / Analyst — Arbiter judges the critique, not the underlying evidence) |
| Synthesizer | Initial question + Researcher + Analyst + Reviewer + Counter-Thinker + Arbiter decision |

## Pass 2+ (continuation, user-driven)

The skill writes `passes/pass-N/refinement-prompt.md` before each pass 2+ run. Source: the Arbiter's `### What to focus on` content (under Case For Another Pass) from pass N-1, or a free-text override the user supplied during the post-pass review. The orchestrator passes that path to the agents that need it.

| Agent | Inputs |
|---|---|
| Researcher | Initial question + `passes/pass-N/refinement-prompt.md` + previous Researcher output (for continuity) |
| Analyst | Initial question + new Researcher output + refinement-prompt.md |
| Reviewer | New Analyst + refinement-prompt.md |
| Counter-Thinker | New Researcher + new Analyst + refinement-prompt.md (NOT Reviewer) |
| Arbiter | New Reviewer + new Counter-Thinker + previous Arbiter outputs for context |
| Synthesizer | All pass-N outputs (across all passes) + final pass Arbiter output. Triggered by the skill on user "stop", not by the Arbiter's lean. |

## Tool Restrictions

Per agent (encoded in agent frontmatter, not enforced here):

| Agent | Tools allowed |
|---|---|
| Researcher | Read, WebSearch, WebFetch, Write, Edit |
| Analyst | Read, Write, Edit |
| Reviewer | Read, Write, Edit |
| Counter-Thinker | Read, WebSearch, Write, Edit |
| Arbiter | Read, Write, Edit |
| Synthesizer | Read, Write, Edit |

No agent gets Bash. No agent gets Agent (the orchestrator spawns; role agents don't spawn).
