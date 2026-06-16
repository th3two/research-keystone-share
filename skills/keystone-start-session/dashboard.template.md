# Dashboard Template

Reference structure for the Session Dashboard output. Skill produces this conversationally, not as a file.

---

## {domain_name} Session Dashboard

{carry_forward_section_if_not_first_session}

{open_questions_table_grouped_by_priority}

{sysdesign_extras_if_applicable}

_Tip: type `/compact` to reduce context before starting._

---

## Carry Forward Section Format

### Carry Forward

{from_last_session_note_unresolved_section}

**Next session recommendation:** {from_last_session_note_next_section}

---

## Open Questions Table Format

### Open Questions

**Critical**

| ID | Title | Description |
|----|-------|-------------|
| Q-{PREFIX}-{N} | {title} | {one_line_summary} |

**High**

| ID | Title | Description |
|----|-------|-------------|
| Q-{PREFIX}-{N} | {title} | {one_line_summary} |

(Repeat for Medium and Low priorities only if non-empty.)

---

## Sysdesign Extras Format

### Sysdesign Status
- Open build clarifications: {bc_count}
- Coverage status: {fresh | stale (parent revised <date>)}
- Sections with content: {n}/{total}
