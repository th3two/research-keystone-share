# Derivation Prompts

Prompts for the interactive new-derivation workflow.

---

## Question 1: Parent domain

If pwd is a research domain, default to it (skip the question). Otherwise:

> "Which research domain is this derivation built on? (Pick from registered domains, or type the prefix.)"

List options from DOMAIN-REGISTRY.md.

---

## Question 2: Artifact type

> "What type of artifact? Available types: system-design, runbook. (Each has its own structure and review-config.)"

Read `templates/artifact-types/` for the current list. Show each type's one-line description from its `type.md`.

---

## Question 3: Name

> "What's the name? Convention: <type-slug>-<descriptive-name>. Example: sysdesign-tokenized-platform."

Validate the slug is filesystem-safe (lowercase, hyphens, no spaces).

---

## Question 4: Confirm prefix

> "Derived prefix will be `<PARENT_PREFIX><TYPE_ABBREV>` (e.g., `NCSD`). Check DOMAIN-REGISTRY.md for collisions. Confirm or override."

Show the proposed prefix. Allow user to override if they want a different shape.

---

## Question 5: Location (if pwd isn't research-keystone parent)

> "Where should the derivation be created? Default: `<keystone-parent>/<type-slug>-<name>/`. Override?"
