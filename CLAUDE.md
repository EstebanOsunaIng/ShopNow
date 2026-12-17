# CLAUDE.md

Read AGENTS.md before making changes. Also inspect the relevant documentation in docs/.

This project is a multi-tenant commercial management SaaS. Preserve its modular architecture and tenant-isolation requirements.

Before each task:
1. Inspect the repository and relevant module.
2. Identify dependencies and existing conventions.
3. State a concise plan for complex work.
4. Implement the smallest complete change.
5. Run relevant validation.

Do not rewrite unrelated modules, duplicate existing components, introduce unnecessary dependencies, or make destructive changes without approval.

Respect the current phase documented in docs/progress.md. Do not implement real integrations during a mockup-only phase.

At completion, report:
- Files created or modified.
- Behavior implemented.
- Tests, lint, typecheck and build actually executed.
- Known limitations and next steps.
