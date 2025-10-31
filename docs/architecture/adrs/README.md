# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for ParentLog.

## What is an ADR?

An Architecture Decision Record (ADR) captures an important architectural decision made along with its context and consequences.

## ADR Format

Each ADR follows this structure:

- **Title**: Short noun phrase
- **Status**: Proposed, Accepted, Deprecated, Superseded
- **Context**: What is the issue we're seeing that motivates this decision?
- **Decision**: What is the change we're proposing and/or doing?
- **Consequences**: What becomes easier or more difficult to do because of this change?

## Index of ADRs

- [ADR-001](./001-use-baileys-for-whatsapp.md) - Use Baileys for WhatsApp Integration
- [ADR-002](./002-supabase-backend.md) - Use Supabase for Backend-as-a-Service
- [ADR-003](./003-monorepo-with-pnpm.md) - Use pnpm Workspaces for Monorepo
- [ADR-004](./004-row-level-security.md) - Use Row Level Security for Data Isolation
- [ADR-005](./005-service-role-for-admin.md) - Use Service Role Client for Admin Operations
- [ADR-006](./006-railway-for-worker.md) - Use Railway.app for Stateful Worker Hosting
- [ADR-007](./007-regex-based-classification.md) - Use Regex-Based Message Classification
- [ADR-008](./008-real-time-subscriptions.md) - Use Supabase Real-time for Live Updates
- [ADR-009](./009-family-multi-tenancy.md) - Implement Family-Based Multi-Tenancy
- [ADR-010](./010-typescript-everywhere.md) - Use TypeScript for All Code

## Creating New ADRs

When making a significant architectural decision:

1. Copy the template from `000-template.md`
2. Number it sequentially (e.g., `011-new-decision.md`)
3. Fill in all sections with context and rationale
4. Add to the index above
5. Commit with the decision implementation
