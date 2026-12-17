# AGENTS.md — Project Engineering Rules

## Product
Multi-tenant commercial management SaaS, initially focused on clothing stores.

## Architecture
- Use modular feature-based architecture.
- Separate presentation, application logic, services, domain types and data access.
- Keep modules independent and components focused.
- Reuse shared UI components and design tokens.
- Avoid duplicated business rules and oversized files.

## Stack
Next.js App Router, React, TypeScript strict, Tailwind CSS, shadcn/ui, Supabase when backend phase is authorized.

## Data and tenancy
- Every commercial record belongs to a store/tenant.
- Never rely on frontend filtering for tenant security.
- Enforce tenant isolation in backend and PostgreSQL RLS.
- Never expose privileged secrets to the client.
- Validate all critical operations server-side.

## Quality
- No `any` unless explicitly justified.
- No disabling TypeScript or lint to hide errors.
- Inspect before editing.
- Fix root causes, not symptoms.
- Run relevant tests, lint, typecheck and build.
- Document meaningful architectural decisions.

## Change management
- Keep changes scoped.
- Preserve existing behavior.
- Ask before destructive changes or production migrations.
- Report files changed, checks executed and known limitations.

## Current phase
The active phase must be explicitly stated in the project progress document. During mockup phase, use mock data only and do not connect production services.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
