# Quality Guidance — Runbook

## The Standard

The quality bar: could an operator follow every procedure without asking a colleague, and could an agent convert every step into an executable script?

Steps are exact commands with expected output, not prose descriptions. Decision points are binary trees, not judgment calls. Escalation paths name roles and SLAs, not "contact the team."

Every section uses three-tier boundaries: what to always include, what to decide case-by-case, what to never include.

Quality tests are not passive checklists. Claude evaluates the quality test when a section is marked complete. If the section fails, flag specific gaps before advancing COVERAGE.md status to `full`.

---

## Section Guidance

### SCOPE.md

**Purpose:** Define what this runbook covers, who uses it, and when it applies. An operator reading only this file knows whether this runbook solves their problem and whether they're the right person to use it.

**Quality bar:** Every boundary is concrete enough to build a routing decision tree. An operator can determine in under 30 seconds whether this runbook applies.

**Minimum requirements:**
- Scope boundaries list specific systems, services, or processes covered — not categories
- Exclusions explicitly name what's out of scope and where to find the right runbook instead
- User roles described by responsibility, not job title ("person on-call for payment processing" not "SRE")
- Trigger conditions specify exact signals: alert names, metric thresholds, error messages, or user reports
- Prerequisites list required access, tools, and permissions before starting any procedure

**Boundaries:**
- Always: covered systems by name, exclusions with redirects, trigger conditions with specifics
- Ask first: system architecture context (helpful but may duplicate ARCHITECTURE.md)
- Never: vague scope ("handles production issues"), roles without responsibilities, triggers without specifics

**Anti-patterns:** "This runbook covers the payment system" without naming which services. Roles listed as "engineering team." Triggers described as "when something goes wrong."

**Quality test:** Could an agent generate a routing decision tree for "which runbook applies"?

---

### PROCEDURES.md

**Purpose:** Step-by-step operational procedures. Every step is an exact command or action with expected output. An agent could convert each procedure into an executable script.

**Quality bar:** Every step has a command (or exact UI action), expected output, and a "if this isn't what you see" branch. No step requires interpretation.

**Minimum requirements:**
- Each procedure has: trigger condition, prerequisites, numbered steps, expected outcome, rollback instructions
- Every step shows the exact command to run and the expected output (or screenshot for UI actions)
- Each step includes a verification check: what to look for to confirm the step succeeded
- Failure branches at each step: what to do if the expected output doesn't match
- Time estimates per procedure (total) and per step (for long-running steps)
- Rollback instructions are step-by-step, not "undo the changes"

**Boundaries:**
- Always: exact commands with expected output, verification checks, rollback steps, time estimates
- Ask first: automation scripts (valuable but may need separate maintenance), video walkthroughs
- Never: "check the logs" without saying which logs and what to look for, "restart the service" without the exact command, rollback as "revert changes"

**Anti-patterns:** Steps described in prose ("ensure the service is healthy"). Commands without expected output. "If something goes wrong, escalate" without specifying what "wrong" looks like. Rollback that says "undo step 3" without commands.

**Quality test:** Could an agent convert each procedure into an executable script with error handling?

---

### ESCALATION.md

**Purpose:** Define what happens when procedures fail. Every failure mode has a decision tree leading to a specific role, channel, and SLA. An agent could build an automated escalation bot from these paths.

**Quality bar:** Every escalation path is a binary decision tree. Every leaf node names a role, contact method, and response time expectation.

**Minimum requirements:**
- Every failure mode from PROCEDURES.md has a matching escalation path
- Decision trees use binary (yes/no) questions — no multi-way branches requiring judgment
- Each escalation level specifies: role (not person), contact method (Slack channel, PagerDuty service, phone), SLA
- Severity classification criteria are measurable (user count affected, revenue impact, data loss risk)
- Communication templates for each severity level: who to notify, what to say, when to update

**Boundaries:**
- Always: binary decision trees, role-based contacts (not named individuals), SLAs per level, severity criteria with numbers
- Ask first: post-incident review process, blameless retrospective templates
- Never: named individuals as contacts (people change roles), judgment-based severity ("use your best judgment"), SLAs without numbers

**Anti-patterns:** "Escalate to the team lead" without specifying how. Severity levels without measurable criteria. Decision trees with "it depends" branches. Contact lists with names instead of roles.

**Quality test:** Could an agent build an automated escalation bot from these decision trees?

---

### CHECKLISTS.md

**Purpose:** Quick-reference validation lists. Every procedure has pre-flight and post-flight checklists. An agent could automate every item as a health check.

**Quality bar:** Every checklist item is a binary pass/fail check with an exact verification command or condition. No item requires judgment.

**Minimum requirements:**
- Every procedure in PROCEDURES.md has a matching pre-flight and post-flight checklist
- Each item is a single yes/no check — not a multi-part verification
- Each item includes the exact command or query to verify it (not "confirm X is working")
- Pre-flight items verify prerequisites: access, permissions, system state, dependencies
- Post-flight items verify outcomes: service health, data integrity, user-facing behavior
- Items ordered by dependency — later items assume earlier items passed

**Boundaries:**
- Always: one check per item, verification command included, dependency ordering, matching every procedure
- Ask first: automated check scripts, monitoring dashboard links
- Never: subjective checks ("looks correct"), multi-part items, items without verification commands

**Anti-patterns:** "Verify the system is healthy" without a health check command. Checklists that don't match procedures. Items requiring human judgment ("confirm performance is acceptable"). Multi-step items disguised as single checks.

**Quality test:** Could an agent automate every checklist item as a health check script?
