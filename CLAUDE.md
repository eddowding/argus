# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Project Overview

**Argus** is a WhatsApp-based team story collection platform that captures team experiences, project updates, and knowledge through text messages. Built as a pnpm monorepo with Next.js 15 (web) + Node.js worker (WhatsApp integration via Baileys) + Supabase (PostgreSQL with RLS).

**Primary Directory**: `argus/` - All development happens here.

---

## Quick Start Commands

### Development (from `argus/`)
```bash
pnpm install          # Install all dependencies
pnpm start            # Start web + worker with env validation
pnpm dev              # Dev mode with hot reload
pnpm build            # Production build
pnpm test             # Run Vitest tests
pnpm typecheck        # TypeScript checking
```

### Individual Services
```bash
# Web app only
cd apps/web
pnpm dev              # Next.js with Turbopack (port 3000)
pnpm build            # Production build
pnpm test:watch       # Vitest watch mode
pnpm test:ui          # Vitest UI

# Worker only
cd apps/worker
pnpm dev              # Watch mode with tsx (port 3003)
pnpm build            # Bundle with tsup
pnpm start            # Production server
```

### Database Operations
**Use Supabase MCP tool for ALL database work:**
- Running migrations from `APPLY_TO_SUPABASE.sql`
- Executing queries
- Managing schema
- Viewing RLS policies

**Never use local Supabase** - all databases are remote.

---

## Architecture (The Big Picture)

### Monorepo Structure
```
argus/
├── apps/
│   ├── web/           # Next.js 15 frontend (Vercel)
│   │   ├── app/       # Pages & API routes (52+ endpoints)
│   │   ├── lib/       # Supabase clients, utilities
│   │   └── components/
│   │
│   └── worker/        # Node.js WhatsApp worker (Railway)
│       ├── src/index.ts           # HTTP server + lifecycle
│       └── src/lib/
│           ├── shared-whatsapp-connection.ts  # Core logic
│           ├── gemini-analysis.ts             # AI tagging
│           ├── question-pipeline.ts           # Q&A system
│           └── embedding-service.ts           # Vector search
│
├── packages/
│   └── database/
│       └── APPLY_TO_SUPABASE.sql  # Database schema
│
└── docs/             # Architecture, ADRs, troubleshooting
```

### WhatsApp Integration (Baileys)

**Shared Connection Model (Production):**
- ONE WhatsApp number serves ALL teams
- Singleton: `SharedWhatsAppConnection.getInstance()`
- Session persists in Supabase `system_config` table (survives Railway deployments)
- Auto-reconnect after Railway restarts via graceful shutdown pattern:
  ```typescript
  // On SIGTERM: Save state → Disconnect → Save auth
  // On startup: Check flag → Auto-reconnect if needed
  ```

**Message Flow:**
```
WhatsApp → Baileys → Worker → Processing Pipeline:
  1. Phone normalization (E.164)
  2. Media handling (download → Supabase Storage → AI description)
  3. Message storage (Supabase messages table)
  4. AI analysis (Gemini: tags, sentiment, classification)
  5. Question detection & answering (RAG with vector search)
  6. Embedding generation (768D vector for semantic search)
  7. Team context update (hourly background job)
```

**Key Files:**
- `apps/worker/src/lib/shared-whatsapp-connection.ts` - Core connection logic
- `apps/worker/src/lib/system-auth-state.ts` - Session persistence
- `apps/worker/src/index.ts` - HTTP server with 20+ endpoints

### Web-Worker Communication

**HTTP REST API** (not WebSockets):
- Worker runs HTTP server on port 3003
- Web calls worker via `lib/worker-client.ts`
- Authentication: `x-api-key` header with `WORKER_API_KEY`
- CORS configured for Vercel preview deployments

**Critical Endpoints:**
- `GET /health` - Health check (public)
- `GET /shared/qr` - WhatsApp QR code
- `POST /send-message` - Send WhatsApp messages
- `POST /api/process-question` - Question answering
- `POST /send-invitation` - Email invitations
- `POST /update-contexts` - Manual team context generation

### Database Architecture (Supabase + RLS)

**CRITICAL: Two Client Pattern**

1. **User-Authenticated Client**
   ```typescript
   // apps/web/lib/supabase/server.ts
   createServerClient(URL, ANON_KEY, { cookies })
   ```
   - Uses Supabase Auth JWT
   - **Respects RLS policies**
   - Use for: User-facing queries, user operations

2. **Service Role Client**
   ```typescript
   // MUST use raw createClient, NOT createServerClient
   import { createClient } from '@supabase/supabase-js'
   createClient(URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } })
   ```
   - **BYPASSES ALL RLS policies**
   - Use for: Admin operations, invitations, cross-team queries, worker operations
   - Located: All invitation APIs, team management, worker message ingestion

**Common RLS Debugging:**
- Empty results despite data existing? → Use service role client
- Invitations not showing? → Check which client is being used
- Service role not bypassing RLS? → Verify using raw `createClient`, not `createServerClient`

**Schema Overview:**
```
team_accounts (root entity)
  ├─> project_profiles (team projects/initiatives)
  ├─> team_members (roles: admin, contributor)
  ├─> messages
  │     ├─> message_analysis (AI tags & sentiment)
  │     ├─> message_media (attachments)
  │     └─> embeddings (pgvector for semantic search)
  └─> team_invitations

system_config (feature flags, connection state)
message_tags (canonical taxonomy - 8 categories)
verification_codes, password_reset_tokens
```

### Team Multi-Tenancy

**How it Works:**
1. User signs up → Creates profile (no team yet)
2. First login → Auto-creates team account + makes user admin
3. Admin invites → Phone-first (email optional) via magic link
4. Invitee accepts → Joins team_members with role
5. All data isolated by `team_account_id` via RLS

**Roles:**
- `admin` - Full control, can invite, manage members
- `contributor` - Can view/add messages, limited access

**Data Isolation:**
- RLS policies filter ALL queries by `team_account_id`
- Users only see their team's data
- Service role client bypasses for admin/system operations

### AI Services (Gemini)

**Three Components:**

1. **Message Analysis** (`gemini-analysis.ts`)
   - Model: `gemini-2.0-flash-exp`
   - Tags: 8 categories (project_milestone, team_dynamics, technical_discussion, etc.)
   - Sentiment: positive, negative, neutral, concerned, excited, mixed
   - Dynamic tags: AI can create new tags within categories

2. **Question Answering** (`question-pipeline.ts`)
   - Detects questions in messages
   - RAG: Vector search team messages + team context document
   - Generates contextual answers with citations
   - Stores answers as AI messages

3. **Embedding Service** (`embedding-service.ts`)
   - Model: `text-embedding-004` (768 dimensions)
   - Enables semantic search across messages
   - Stored in messages table with pgvector

4. **Team Context Generator** (`team-context-generator.ts`)
   - Hourly summarization of team activity
   - Holistic JSONB document capturing patterns, focus areas
   - Stored in `team_accounts.team_context`
   - Version history in `team_context_snapshots`

---

## Critical Development Patterns

### 1. Phone Numbers - E.164 Standard (CRITICAL!)

**ALL phone numbers MUST be in E.164 format:**
- Format: `+[country][number]` (e.g., `+447940112690`)
- NO spaces, hyphens, parentheses, or formatting
- Never store local formats like `07940112690`

**Why it matters:**
- Database JOINs fail if formats don't match
- Message attribution breaks (can't link sender to user)
- Used in: `profiles.whatsapp_phone`, `messages.sender_phone`, `messages.recipient_phone`

**Implementation:**
- Utility: `apps/worker/src/lib/phone-validator.ts`
- Functions: `validateAndNormalizePhone()`, `extractPhoneFromJid()`, `isValidE164()`
- Always normalize BEFORE database insert

### 2. RLS Debugging Checklist

When queries return empty results:
1. Check which client is being used (service role vs user)
2. Query table directly via SQL to confirm data exists
3. Review RLS policies in Supabase dashboard
4. Add logging to see actual query results
5. Verify `SUPABASE_SERVICE_ROLE_KEY` is set correctly

**Quick Fix:** For invitation/admin operations, always use service role client.

### 3. WhatsApp Connection Stability

**Graceful Shutdown Pattern:**
```typescript
// Worker lifecycle (apps/worker/src/index.ts)
process.on('SIGTERM', async () => {
  if (connection.status === 'connected') {
    await saveFlag('shared_connection_was_active', 'true')
  }
  await connection.disconnect() // Saves auth state to DB
  process.exit(0)
})

// On startup
if (await getFlag('shared_connection_was_active')) {
  await connection.connect() // Auto-reconnect
  await saveFlag('shared_connection_was_active', 'false')
}
```

**This enables zero-downtime Railway deployments.**

### 4. Testing Strategy

**Vitest Setup:**
- Web: `apps/web/__tests__/` + `lib/**/*.test.ts`
- Worker: `apps/worker/src/lib/**/*.test.ts`

**Key Test Files:**
- `lib/phone-validator.test.ts` - E.164 normalization
- `lib/database-auth-state.test.ts` - Session persistence
- `lib/auth.test.ts` - Authentication logic
- `__tests__/smoke.test.ts` - Basic rendering

**Commands:**
```bash
pnpm test              # Run once
pnpm test:watch        # Watch mode
pnpm test:ui           # Vitest UI
pnpm test:coverage     # Coverage report
```

---

## Environment Variables

### Web App (`apps/web/.env.local`)
```bash
# Supabase (public - safe for browser)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>

# Server-only (NEVER expose to browser)
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>

# Worker communication
WORKER_URL=https://argus-worker-production.up.railway.app
WORKER_API_KEY=<shared_secret>

# App URL (for email links)
NEXT_PUBLIC_APP_URL=https://your-argus-app.vercel.app

# Email service
RESEND_API_KEY=<resend_key>
```

### Worker (`apps/worker/.env`)
```bash
# Supabase (service role only - bypasses RLS)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>

# AI services
GOOGLE_AI_API_KEY=<gemini_key>

# Worker config
WORKER_PORT=3003
NODE_ENV=production
WORKER_API_KEY=<shared_secret>

# Email
RESEND_API_KEY=<resend_key>
```

---

## Deployment Architecture

**Web Frontend (Vercel):**
- Platform: Vercel serverless
- Framework: Next.js 15 with Turbopack
- Deployment: Auto on git push to main
- Environment: Edge functions + Node.js API routes

**Worker (Railway):**
- Platform: Railway containerized
- Runtime: Node.js 20+
- Port: 3003
- Health check: `/health` endpoint
- Deployment: Git push → SIGTERM → Graceful restart → Auto-reconnect

**Database (Supabase):**
- Managed PostgreSQL
- Extensions: pgvector (vector embeddings)
- Automatic backups

**Deployment Flow:**
1. Git push → Vercel + Railway rebuild
2. Railway sends SIGTERM to worker
3. Worker saves WhatsApp connection state
4. Worker disconnects gracefully
5. New worker starts, detects previous connection
6. Worker auto-reconnects WhatsApp
7. **Zero downtime for WhatsApp**

---

## Key Documentation Files

**Essential Reading:**
- `/DEVELOPER_GUIDELINES.md` - Development patterns, RLS, E.164 standards
- `/BAILEYS_DEEP_DIVE.md` - WhatsApp integration technical deep dive
- `docs/architecture/README.md` - C4 diagrams, system architecture
- `docs/DATABASE_SETUP.md` - Schema, migrations, setup guide
- `docs/TROUBLESHOOTING_HUB.md` - Common issues and solutions
- `docs/SECURITY_HUB.md` - RLS policies, security patterns
- `docs/DEPLOYMENT_HUB.md` - Production deployment guide

---

## Git Commit Guidelines

- **Working directory**: `argus/` (use relative paths from this directory)
- **Commit format**: Clear, descriptive messages
- **Permission**: Only commit when explicitly given permission
- **AI models**: Don't question AI model names if provided in instructions

---

## Technology Stack Summary

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS v4, SHADcn components
- **Backend**: Node.js, Baileys WhatsApp API, HTTP REST server
- **Database**: Supabase (PostgreSQL + pgvector), Row Level Security
- **AI**: Google Gemini API (analysis, Q&A, embeddings)
- **Email**: Resend API
- **Deployment**: Vercel (web) + Railway (worker)
- **Build Tools**: pnpm workspaces, Turbopack, tsup, tsx
- **Testing**: Vitest

---

## Common Pitfalls to Avoid

1. **Phone Format**: Never store non-E.164 phone numbers in database
2. **RLS Bypass**: For admin/invitation operations, MUST use service role client with raw `createClient`
3. **Worker Communication**: Always use HTTP REST API (not WebSockets), authenticate with `x-api-key`
4. **Session Persistence**: WhatsApp auth state MUST be in database (not filesystem) for Railway deployments
5. **Environment Variables**: Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser (server-only)

---

## Argus-Specific Notes

**Team Story Collection Focus:**
- Teams share project updates, learnings, and experiences via WhatsApp
- AI automatically tags and categorizes messages by project, topic, and sentiment
- Searchable knowledge base builds over time from team conversations
- Context-aware Q&A system provides insights based on team history

**Primary Use Cases:**
- Distributed teams capturing daily updates
- Project teams logging progress and blockers
- Remote teams maintaining async communication history
- Knowledge workers building searchable team memory

---

## When to Seek Help

- **Development patterns**: Check documentation in `/docs`
- **Common issues**: Check troubleshooting guides
- **Deployment questions**: Check deployment documentation
- **RLS/security**: Check security documentation
- **WhatsApp integration**: Check Baileys integration docs
