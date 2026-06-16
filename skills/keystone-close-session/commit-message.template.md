# Commit Message Template

Format for session-end commits.

---

```
[research-domain-<name>] <brief summary, max 50 chars>

Changes:
- Added: <new IDs, comma-separated>
- Revised: <changed IDs>
- Superseded: <IDs moved to history>
- Resolved: <question IDs closed>

Session note: session-notes/YYYY-MM-DD-summary.md
```

For derived domains, use the derived prefix in brackets:

```
[<derived-name>] <brief summary>
```

For keystone repo itself:

```
[research-keystone] <brief summary>
```

## Rules

- Brackets contain the domain identifier (research-domain-<name> for Tier 1, derived directory name for Tier 2, research-keystone for the plugin itself).
- Brief summary is one short line under 50 chars.
- Changes block lists IDs, comma-separated. Omit any sub-section that has no entries (e.g., skip "Superseded:" if nothing was superseded).
- Session note path is mandatory.
- Co-authorship line is omitted unless the user explicitly requests it.
