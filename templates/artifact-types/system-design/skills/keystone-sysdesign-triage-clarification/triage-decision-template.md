# Triage Decision Template

Format for the "Triage Decision" section appended to BC-N files.

---

```markdown
## Triage Decision

**Classification:** <design gap | implementation detail | research question>
**Confidence:** <high | medium | low>
**Triaged by:** <user or skill>
**Triaged on:** <YYYY-MM-DD>

**Rationale:**
<2-3 sentences explaining why this classification fits the BC>

**Override (if applicable):**
<If user overrode auto-classification, record the original auto-class and why the override was correct>

## Resolution

**Action taken:**
<What was changed, where, and how>

**Files modified:**
- <path-to-section.md>: <brief description of edit>

**Cascaded actions:**
- <e.g., Filed Q-WM-9 in research-domain-world-model>
- <e.g., Suggested /ks-review-design on ARCHITECTURE>

**Cross-references:**
- <e.g., Linked to Q-WM-9 (parent domain) for follow-up>
```

---

## After resolution and commit

Update BC-N frontmatter:

```yaml
status: RESOLVED
resolved_on: <YYYY-MM-DD>
resolution_commit: <git SHA after the commit lands>
```

The git commit message should reference BC-N:

```
[<derived-prefix>] Resolve BC-N: <one-line>

<details of what changed>

Closes BC-N
```
