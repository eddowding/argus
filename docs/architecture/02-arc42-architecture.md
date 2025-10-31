# Arc42 Architecture Documentation - PocketPoppins

## 1. Introduction and Goals

### 1.1 Requirements Overview

PocketPoppins is a WhatsApp-based family memory platform that helps parents capture and preserve precious moments from their child's journey. The system transforms casual WhatsApp messages into a structured, searchable timeline of family memories.

**Primary Goals:**
- **Effortless Capture**: Parents can log moments by simply sending a WhatsApp message
- **Automatic Organization**: Messages are automatically classified (milestones, medical, activities)
- **Family Collaboration**: Multiple family members can contribute to shared timelines
- **Privacy & Security**: Family data is isolated with row-level security
- **Real-time Updates**: Timeline updates instantly as messages arrive

### 1.2 Quality Goals

| Priority | Quality Goal | Scenario |
|----------|-------------|----------|
| 1 | **Reliability** | WhatsApp connection must auto-reconnect without data loss |
| 2 | **Security** | Family data must be completely isolated via RLS policies |
| 3 | **Usability** | Parents should connect WhatsApp in under 30 seconds |
| 4 | **Performance** | Messages appear in timeline within 2 seconds of sending |
| 5 | **Maintainability** | New message classifiers can be added without database changes |

### 1.3 Stakeholders

| Role | Contact | Expectations |
|------|---------|--------------|
| **Parents** | End users | Simple, reliable message capture and viewing |
| **Family Members** | End users | Easy invitation process, permission-based access |
| **System Administrator** | Technical owner | Deployable on standard PaaS platforms |
| **Developers** | Development team | Clear architecture, testable components |

## 2. Architecture Constraints

### 2.1 Technical Constraints

| Constraint | Background |
|-----------|------------|
| **WhatsApp Web API** | Must use Baileys library (unofficial API) - no official business API |
| **PostgreSQL Database** | Supabase provides PostgreSQL - cannot change database type |
| **Node.js Runtime** | Required for Baileys library compatibility |
| **Serverless Frontend** | Vercel deployment requires Next.js serverless compatibility |
| **Stateful Worker** | WhatsApp connection requires persistent process (not serverless) |

### 2.2 Organizational Constraints

| Constraint | Background |
|-----------|------------|
| **Single Developer** | Architecture must be manageable by solo developer |
| **Low Budget** | Free tiers: Vercel, Supabase, Railway.app |
| **Fast Iteration** | MVP must be deployable within weeks |
| **Personal Use** | WhatsApp integration for personal/family use only (not commercial) |

### 2.3 Conventions

- **Language**: TypeScript for all code
- **Monorepo**: pnpm workspaces for package management
- **Linting**: ESLint with Next.js configuration
- **Commit Messages**: Conventional commits format
- **Documentation**: Markdown in `/docs` directory

## 3. System Scope and Context

### 3.1 Business Context

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Parents   │────────▶│  PocketPoppins   │◀────────│   Family    │
│             │         │   Platform   │         │   Members   │
└─────────────┘         └──────────────┘         └─────────────┘
      │                        │                         │
      │                        │                         │
      ▼                        ▼                         ▼
┌─────────────────────────────────────────────────────────────┐
│                      WhatsApp Network                        │
└─────────────────────────────────────────────────────────────┘
```

**Communication Channels:**
- **Parents/Family → PocketPoppins**: HTTPS (web browser), WhatsApp messages
- **PocketPoppins → WhatsApp**: Baileys protocol (WebSocket-based)
- **PocketPoppins → Supabase**: PostgreSQL protocol, REST API, WebSocket (realtime)

### 3.2 Technical Context

**External Systems:**

| System | Interface | Data Exchanged |
|--------|-----------|----------------|
| **WhatsApp** | Baileys (unofficial WebSocket API) | Messages, media metadata, QR codes |
| **Supabase Auth** | REST API | User credentials, session tokens |
| **Supabase Database** | PostgreSQL/PostgREST | User data, messages, analysis |
| **Supabase Realtime** | WebSocket | Live message updates |
| **Vercel** | Deployment platform | Next.js application hosting |
| **Railway.app** | Deployment platform | Node.js worker hosting |

## 4. Solution Strategy

### 4.1 Technology Decisions

| Decision | Rationale |
|----------|-----------|
| **Next.js 15 + Vercel** | Modern React framework with excellent DX, free hosting tier |
| **Supabase** | PostgreSQL + Auth + Realtime in one platform, generous free tier |
| **Baileys** | Only viable open-source WhatsApp Web API library |
| **Railway.app** | Simple deployment for stateful worker service |
| **pnpm Workspaces** | Efficient monorepo management, shared dependencies |
| **TypeScript** | Type safety across frontend and backend |

### 4.2 Top-Level Decomposition

The system is decomposed into three main containers:

1. **Web Application**: User-facing interface (Next.js on Vercel)
2. **WhatsApp Worker**: Message capture service (Node.js on Railway)
3. **Database**: Data persistence and auth (Supabase PostgreSQL)

### 4.3 Achieving Quality Goals

| Quality Goal | Solution Approach |
|--------------|-------------------|
| **Reliability** | Auto-reconnect with exponential backoff, database-backed session storage |
| **Security** | Row Level Security on all tables, service role for admin operations only |
| **Usability** | QR code pairing (30 seconds), real-time UI updates |
| **Performance** | Database indexes, real-time WebSocket subscriptions |
| **Maintainability** | Clear separation of concerns, documented message classifiers |

## 5. Building Block View

### 5.1 Whitebox Overall System

```
┌────────────────────────────────────────────────────────────────┐
│                        PocketPoppins Platform                       │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────┐       ┌──────────────────┐              │
│  │  Web Application │       │ WhatsApp Worker  │              │
│  │   (Next.js)      │◀─────▶│   (Node.js)      │              │
│  └──────────────────┘       └──────────────────┘              │
│           │                          │                          │
│           │                          │                          │
│           ▼                          ▼                          │
│  ┌──────────────────────────────────────────┐                 │
│  │         Supabase Services                │                 │
│  ├──────────────────────────────────────────┤                 │
│  │  Database │ Auth │ Realtime │ Storage    │                 │
│  └──────────────────────────────────────────┘                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Contained Building Blocks:**

| Component | Responsibility |
|-----------|----------------|
| **Web Application** | User interface, authentication flows, timeline display |
| **WhatsApp Worker** | WhatsApp connection, message capture, classification |
| **Supabase Services** | Data persistence, user auth, real-time updates |

### 5.2 Web Application (Whitebox)

**Components:**

```
Web Application
├── Authentication Module
│   ├── Login/Signup Forms
│   ├── Password Reset
│   └── Session Management
├── Timeline Module
│   ├── Message List View
│   ├── Filters (category, date, search)
│   └── Real-time Subscription
├── WhatsApp Connection Module
│   ├── QR Code Display
│   ├── Connection Status
│   └── Session Management
├── Family Management Module
│   ├── Invitation System
│   ├── Member List
│   └── Permission Management
└── Supabase Clients
    ├── Browser Client (RLS-enforced)
    ├── Server Client (user context)
    └── Service Role Client (admin)
```

**Key Interfaces:**

- `apps/web/app/(auth)/*` - Authentication pages
- `apps/web/app/dashboard/*` - Protected timeline pages
- `apps/web/app/api/*` - Server-side API routes
- `apps/web/lib/supabase/*` - Database client utilities

### 5.3 WhatsApp Worker (Whitebox)

**Components:**

```
WhatsApp Worker
├── HTTP Server
│   ├── Connection Endpoints
│   ├── QR Code Generation
│   └── Health Checks
├── Connection Manager
│   ├── Baileys Socket
│   ├── Auto-reconnect Logic
│   └── Session State
├── Message Processing Pipeline
│   ├── Message Handler
│   ├── Deduplication
│   ├── Classifier
│   ├── Sentiment Analyzer
│   └── Rate Limiter
└── Database Client
    └── Supabase Service Role
```

**Key Interfaces:**

- `apps/worker/src/lib/connection-manager.ts` - Connection lifecycle
- `apps/worker/src/lib/message-handler.ts` - Message processing
- `apps/worker/src/lib/classifier.ts` - Message classification
- `apps/worker/src/index.ts` - HTTP server and entry point

## 6. Runtime View

### 6.1 Message Capture Scenario

```mermaid
sequenceDiagram
    participant P as Parent (WhatsApp)
    participant W as WhatsApp Servers
    participant Worker as Baileys Worker
    participant C as Classifier
    participant DB as Database
    participant RT as Realtime
    participant UI as Web UI

    P->>W: Send message "Emma said her first word!"
    W->>Worker: messages.upsert event
    Worker->>Worker: Check deduplication
    Worker->>C: Classify message
    C-->>Worker: Type: milestone, Sentiment: positive
    Worker->>DB: INSERT messages + analysis
    DB->>RT: Trigger realtime event
    RT->>UI: Push update via WebSocket
    UI->>UI: Add message to timeline
```

**Steps:**

1. Parent sends WhatsApp message
2. WhatsApp servers deliver to Baileys worker via WebSocket
3. Worker deduplicates message (check by message ID)
4. Classifier analyzes content → "milestone" (keyword: "first")
5. Sentiment analyzer → "positive" (score: 0.92)
6. Worker writes to `messages` and `message_analysis` tables
7. Database triggers Supabase realtime event
8. Connected web clients receive update via WebSocket
9. UI adds message to timeline without page refresh

### 6.2 WhatsApp Connection Scenario

```mermaid
sequenceDiagram
    participant Parent as Parent (Browser)
    participant Web as Web App
    participant Worker as Worker HTTP Server
    participant Baileys as Baileys Connection
    participant DB as Database
    participant WA as WhatsApp

    Parent->>Web: Click "Connect WhatsApp"
    Web->>Worker: POST /api/whatsapp/connect
    Worker->>Baileys: Initialize connection
    Baileys->>Worker: Generate QR code
    Worker->>DB: Save pending session
    Worker-->>Web: Return QR code (base64)
    Web->>Parent: Display QR code
    Parent->>WA: Scan with phone
    WA->>Baileys: Authentication credentials
    Baileys->>DB: Save session credentials
    DB->>DB: Update profile.whatsapp_connected = true
    DB->>Web: Realtime update
    Web->>Parent: Show "Connected ✓"
```

**Steps:**

1. Parent clicks "Connect WhatsApp" in dashboard
2. Web app makes HTTP request to worker `/api/whatsapp/connect`
3. Worker initializes new Baileys socket connection
4. Baileys generates pairing QR code
5. Worker saves pending session to database
6. Worker returns QR code as base64 image
7. Web app displays QR code to parent
8. Parent scans QR with WhatsApp mobile app
9. WhatsApp servers send authentication credentials to Baileys
10. Baileys saves credentials to `whatsapp_sessions` table
11. Database updates `profiles.whatsapp_connected = true`
12. Real-time subscription notifies web app
13. UI updates to show "Connected" status

### 6.3 Family Invitation Scenario

```mermaid
sequenceDiagram
    participant Admin as Admin User
    participant Web as Web App (Service Client)
    participant DB as Database
    participant Email as Email Service
    participant Member as New Member

    Admin->>Web: Enter phone number, click "Invite"
    Web->>DB: INSERT family_invitations (service role)
    DB-->>Web: Invitation ID
    Web->>Email: Send invitation email/SMS
    Email->>Member: "Join PocketPoppins family!"
    Member->>Web: Click signup link
    Web->>DB: Create auth.users
    Web->>DB: INSERT family_members
    DB->>Web: Realtime: new member event
    Web->>Admin: "Jane Doe joined the family"
```

**Important:** Invitation creation uses **Service Role Client** to bypass RLS, since invitations are cross-user operations.

## 7. Deployment View

### 7.1 Infrastructure Overview

```
┌────────────────────────────────────────────────────────────┐
│                       Internet                              │
└────────────────────────────────────────────────────────────┘
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
          ▼                 ▼                 ▼
    ┌─────────┐      ┌──────────┐     ┌──────────┐
    │ Vercel  │      │ Railway  │     │ Supabase │
    │   CDN   │      │   PaaS   │     │  Cloud   │
    └─────────┘      └──────────┘     └──────────┘
          │                 │                 │
          ▼                 ▼                 ▼
    ┌─────────┐      ┌──────────┐     ┌──────────┐
    │ Next.js │      │  Worker  │     │PostgreSQL│
    │   App   │─────▶│ Node.js  │────▶│ Database │
    └─────────┘      └──────────┘     └──────────┘
```

### 7.2 Production Environment

| Component | Platform | Region | Scaling |
|-----------|----------|--------|---------|
| **Web App** | Vercel | Global CDN | Serverless (auto) |
| **Worker** | Railway.app | US-East | Single instance (stateful) |
| **Database** | Supabase | US-East-1 | Managed (auto-scale) |

### 7.3 Deployment Process

**Web App (Vercel):**
1. Push to GitHub `main` branch
2. Vercel automatically builds and deploys
3. Environment variables from Vercel dashboard
4. Zero-downtime deployment

**Worker (Railway.app):**
1. Push to GitHub `worker` branch or manual deploy
2. Railway builds from Dockerfile/nixpacks
3. Environment variables from Railway dashboard
4. Graceful restart (new connections only)

**Database (Supabase):**
1. Manual SQL migrations via Supabase SQL Editor
2. Schema changes reviewed before execution
3. RLS policies tested in staging project first

## 8. Cross-cutting Concepts

### 8.1 Domain Model

**Core Entities:**

```
FamilyAccount (1) ──── (N) ChildProfile
      │
      │
      ├── (N) FamilyMember ──── (1) User (auth.users)
      │
      └── (N) Message
              │
              └── (1) MessageAnalysis
```

**Entity Descriptions:**

- **FamilyAccount**: Billing entity, subscription status
- **ChildProfile**: Child's name, birth date, photo
- **FamilyMember**: Links user to family, stores role (admin/contributor)
- **Message**: WhatsApp message content, timestamp, sender
- **MessageAnalysis**: Classification, sentiment, metadata

### 8.2 Security Concepts

**Row Level Security (RLS):**

All tables enforce RLS policies:

```sql
-- Users can only view messages from their family
CREATE POLICY "Family message access" ON messages
FOR SELECT USING (
  family_account_id IN (
    SELECT family_account_id FROM family_members
    WHERE user_id = auth.uid()
  )
);
```

**Service Role Pattern:**

Admin operations (invitations, cross-user queries) use service role client:

```typescript
// ✅ CORRECT: Bypasses RLS for admin operations
import { createClient } from '@supabase/supabase-js'

export function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}
```

**Authentication Flow:**

1. User signs up with email/password (Supabase Auth)
2. Email verification required
3. JWT token stored in browser (httpOnly cookie)
4. Token refresh automatic (Supabase client)
5. RLS policies enforce data isolation

### 8.3 Communication Patterns

**Real-time Updates:**

```typescript
// Web app subscribes to message table
supabase
  .channel('messages')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages',
    filter: `family_account_id=eq.${familyId}`
  }, (payload) => {
    // Add new message to timeline
    setMessages(prev => [...prev, payload.new])
  })
  .subscribe()
```

**Worker → Database:**

- Synchronous writes (INSERT messages)
- Connection pooling via Supabase
- Retry logic for transient failures

**Web App → Worker:**

- HTTP REST calls
- Timeout: 30 seconds
- Error handling: display user-friendly message

### 8.4 Exception Handling

**Worker Reconnection:**

```typescript
// Exponential backoff on connection loss
async reconnect(attempt = 1) {
  const delay = Math.min(1000 * Math.pow(2, attempt), 30000)
  await sleep(delay)
  try {
    await this.connect()
  } catch (err) {
    await this.reconnect(attempt + 1)
  }
}
```

**Database Errors:**

- Transaction rollback on failure
- User-facing error messages (no stack traces)
- Logging to console (Railway logs)

**WhatsApp Rate Limits:**

- Token bucket: 60 messages/minute
- Queue overflow: drop oldest messages
- User notification on rate limit hit

## 9. Architecture Decisions

See `docs/architecture/03-adrs/` for detailed Architecture Decision Records.

**Key decisions:**

- **ADR-001**: Use Baileys for WhatsApp integration
- **ADR-002**: Supabase for backend-as-a-service
- **ADR-003**: Monorepo with pnpm workspaces
- **ADR-004**: Row Level Security for data isolation
- **ADR-005**: Service role client for admin operations
- **ADR-006**: Railway.app for stateful worker hosting

## 10. Quality Requirements

### 10.1 Quality Tree

```
Quality
├── Reliability (High)
│   ├── Auto-reconnect on connection loss
│   ├── Message deduplication
│   └── Database transaction safety
├── Security (High)
│   ├── Row Level Security
│   ├── Encrypted credentials
│   └── HTTPS everywhere
├── Performance (Medium)
│   ├── Real-time UI updates
│   ├── Database indexes
│   └── CDN for static assets
├── Usability (High)
│   ├── QR code pairing < 30s
│   ├── Real-time timeline updates
│   └── Intuitive family management
└── Maintainability (Medium)
    ├── TypeScript type safety
    ├── Modular architecture
    └── Documented ADRs
```

### 10.2 Quality Scenarios

| Scenario | Quality Attribute | Response Measure |
|----------|-------------------|------------------|
| WhatsApp connection drops during message capture | Reliability | Auto-reconnect within 10s, no messages lost |
| User attempts to view another family's messages | Security | Database returns empty result set, no error logged |
| 50 messages sent within 1 minute | Performance | All messages classified and stored, rate limit warning shown |
| New family member needs to be invited | Usability | Admin completes invitation flow in < 2 minutes |
| Developer adds new message classifier | Maintainability | Change isolated to `classifier.ts`, no database migration needed |

## 11. Risks and Technical Debt

### 11.1 Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| **WhatsApp bans account** | Medium | High | Conservative rate limits, personal use only, terms compliance |
| **Baileys library breaks** | Medium | High | Pin versions, monitor GitHub issues, have rollback plan |
| **Scaling limitations** | High | Medium | Document clearly, plan multi-tenant worker for future |
| **Database costs** | Low | Medium | Monitor usage, optimize queries, use free tier limits |

### 11.2 Technical Debt

| Debt Item | Impact | Planned Resolution |
|-----------|--------|-------------------|
| **One worker per family** | Scalability | Refactor to multi-tenant worker with connection pooling |
| **Basic message classification** | Feature quality | Integrate LLM (GPT-4) for smarter classification |
| **No media support** | User experience | Add media storage (Supabase Storage) |
| **Manual SQL migrations** | Ops efficiency | Migrate to Prisma or similar ORM |
| **Limited test coverage** | Code quality | Add integration tests for critical paths |

## 12. Glossary

| Term | Definition |
|------|------------|
| **Baileys** | Open-source WhatsApp Web API library for Node.js |
| **RLS** | Row Level Security - PostgreSQL feature for data isolation |
| **Service Role** | Supabase admin client that bypasses RLS policies |
| **QR Code Pairing** | WhatsApp's method for linking devices |
| **Family Account** | Billing entity representing a single family subscription |
| **Milestone Message** | Message classified as a child development milestone |
| **pnpm Workspace** | Monorepo structure with shared dependencies |
| **Real-time Subscription** | WebSocket connection for live database updates |
| **Message Classification** | Automatic categorization of messages (milestone, medical, activity) |
| **Sentiment Analysis** | Detecting emotional tone (positive, negative, neutral) |
