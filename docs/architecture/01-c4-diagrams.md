# C4 Model Architecture Diagrams

This document provides C4 model architectural diagrams for PocketPoppins, a WhatsApp-based family memory platform.

## Level 1: System Context Diagram

The System Context diagram shows how PocketPoppins fits into the world around it.

```mermaid
C4Context
    title System Context Diagram for PocketPoppins

    Person(parent, "Parent", "A family member who captures child memories via WhatsApp")
    Person(familyMember, "Family Member", "Other family members contributing to the timeline")

    System(parentlog, "PocketPoppins Platform", "Captures, analyzes, and organizes WhatsApp messages into a family timeline")

    System_Ext(whatsapp, "WhatsApp", "Messaging platform for sending/receiving messages")
    System_Ext(supabase, "Supabase", "Backend-as-a-Service providing authentication, database, and real-time")
    System_Ext(railway, "Railway.app", "PaaS hosting the WhatsApp worker service")
    System_Ext(vercel, "Vercel", "Platform hosting the Next.js web application")

    Rel(parent, parentlog, "Views timeline, connects WhatsApp", "HTTPS")
    Rel(familyMember, parentlog, "Views shared timeline, sends messages", "HTTPS")
    Rel(parent, whatsapp, "Sends messages about child", "WhatsApp Protocol")
    Rel(familyMember, whatsapp, "Sends messages about child", "WhatsApp Protocol")
    Rel(parentlog, whatsapp, "Captures messages from", "Baileys API")
    Rel(parentlog, supabase, "Stores data, authenticates users", "HTTPS/PostgreSQL")
    Rel(railway, parentlog, "Hosts worker service", "")
    Rel(vercel, parentlog, "Hosts web app", "")
```

### Key External Systems

- **WhatsApp**: Third-party messaging platform where families naturally communicate
- **Supabase**: Provides PostgreSQL database, authentication, row-level security, and real-time subscriptions
- **Railway.app**: Hosts the persistent WhatsApp worker with stateful connection
- **Vercel**: Hosts the serverless Next.js frontend application

## Level 2: Container Diagram

The Container diagram shows the high-level technical building blocks of PocketPoppins.

```mermaid
C4Container
    title Container Diagram for PocketPoppins

    Person(parent, "Parent", "Family member using the platform")
    System_Ext(whatsapp, "WhatsApp", "Messaging platform")

    Container_Boundary(parentlog, "PocketPoppins Platform") {
        Container(webapp, "Web Application", "Next.js 15 + React 19", "Provides family timeline UI, authentication, WhatsApp connection management")
        Container(worker, "WhatsApp Worker", "Node.js + Baileys", "Maintains WhatsApp connection, captures messages, performs analysis")
        ContainerDb(database, "Database", "PostgreSQL (Supabase)", "Stores user profiles, messages, analysis, sessions")
        Container(auth, "Authentication", "Supabase Auth", "Handles user authentication and session management")
        Container(realtime, "Real-time Engine", "Supabase Realtime", "Pushes message updates to connected clients")
    }

    Rel(parent, webapp, "Views timeline, manages settings", "HTTPS")
    Rel(webapp, auth, "Authenticates", "HTTPS/REST")
    Rel(webapp, database, "Reads messages, profiles", "PostgREST API")
    Rel(webapp, realtime, "Subscribes to updates", "WebSocket")
    Rel(webapp, worker, "Initiates connection, gets QR", "HTTPS/REST")

    Rel(worker, whatsapp, "Maintains connection", "Baileys Protocol")
    Rel(worker, database, "Writes messages, sessions", "PostgreSQL Protocol")
    Rel(whatsapp, worker, "Sends message events", "Baileys Protocol")

    UpdateRelStyle(parent, webapp, $offsetY="-50", $offsetX="-50")
    UpdateRelStyle(worker, whatsapp, $offsetY="-40")
```

### Container Descriptions

**Web Application (Next.js)**
- **Technology**: Next.js 15 with App Router, React 19, TypeScript, Tailwind CSS v4
- **Responsibilities**:
  - User interface for viewing family timeline
  - Authentication flows
  - WhatsApp QR code display
  - Real-time message updates
  - Family member management
- **Deployment**: Vercel (serverless)

**WhatsApp Worker (Node.js)**
- **Technology**: Node.js 20+, Baileys WhatsApp Web API, Express-like HTTP server
- **Responsibilities**:
  - Maintain persistent WhatsApp Web connection
  - Capture sent/received messages
  - Message classification and sentiment analysis
  - Rate limiting (60 msgs/min)
  - Session state management
- **Deployment**: Railway.app (stateful, persistent)

**Database (PostgreSQL)**
- **Technology**: Supabase PostgreSQL with Row Level Security
- **Key Tables**:
  - `profiles` - User profiles
  - `family_accounts` - Family subscription and billing
  - `child_profiles` - Child information
  - `family_members` - Family membership and permissions
  - `messages` - Captured WhatsApp messages
  - `message_analysis` - Classification and sentiment
  - `whatsapp_sessions` - Baileys session persistence

## Level 3: Component Diagram - Web Application

```mermaid
C4Component
    title Component Diagram for Web Application

    Container_Boundary(webapp, "Web Application") {
        Component(authUI, "Authentication UI", "React Components", "Login, signup, password reset flows")
        Component(timeline, "Timeline View", "React Components", "Display filtered message timeline")
        Component(connection, "WhatsApp Connection", "React Components", "QR code display, connection status")
        Component(familyMgmt, "Family Management", "React Components", "Invite members, manage permissions")
        Component(childProfile, "Child Profile", "React Components", "Add/edit child information")

        Component(supabaseClient, "Supabase Client", "TypeScript", "Browser-side Supabase client with RLS")
        Component(supabaseServer, "Supabase Server Client", "TypeScript", "Server-side client for API routes")
        Component(supabaseService, "Service Role Client", "TypeScript", "Bypasses RLS for admin operations")

        Component(realtimeHooks, "Real-time Hooks", "React Hooks", "Subscribe to message updates")
        Component(apiRoutes, "API Routes", "Next.js Server Actions", "Server-side endpoints for worker comm")
    }

    ContainerDb_Ext(database, "Database", "Supabase PostgreSQL")
    Container_Ext(worker, "WhatsApp Worker", "Node.js")
    Container_Ext(auth, "Supabase Auth", "Authentication")

    Rel(authUI, supabaseClient, "Calls auth methods")
    Rel(timeline, supabaseClient, "Queries messages (RLS)")
    Rel(connection, apiRoutes, "Requests QR code")
    Rel(familyMgmt, apiRoutes, "Invites members")
    Rel(childProfile, supabaseClient, "Updates child profile")

    Rel(supabaseClient, database, "Queries with RLS", "PostgREST")
    Rel(supabaseClient, auth, "Authenticates", "HTTPS")
    Rel(supabaseServer, database, "Server queries", "PostgREST")
    Rel(supabaseService, database, "Admin queries (bypass RLS)", "PostgREST")
    Rel(realtimeHooks, database, "Subscribes", "WebSocket")
    Rel(apiRoutes, worker, "HTTP requests", "HTTPS")
```

### Component Descriptions

**Authentication UI**
- Login/signup forms
- Password reset flows
- Email verification handling
- Session management

**Timeline View**
- Infinite scroll message list
- Filter by category (milestones, medical, activities)
- Search functionality
- Date range filtering
- Sentiment indicators

**WhatsApp Connection**
- QR code generation and display
- Connection status indicator
- Reconnection handling
- Session management

**Family Management**
- Invite family members via phone
- Manage member permissions (admin/contributor)
- View family member list
- Permission-based visibility controls

**Supabase Clients**
- **Browser Client**: RLS-enforced queries for user data
- **Server Client**: Server-side operations with user context
- **Service Role Client**: Admin operations bypassing RLS (invitations, cross-user queries)

## Level 3: Component Diagram - WhatsApp Worker

```mermaid
C4Component
    title Component Diagram for WhatsApp Worker

    Container_Boundary(worker, "WhatsApp Worker") {
        Component(httpServer, "HTTP Server", "Express-like", "Handles QR requests, health checks, connection management")
        Component(connectionMgr, "Connection Manager", "TypeScript", "Manages WhatsApp connection lifecycle per user")
        Component(authState, "Auth State Manager", "Baileys", "Persists WhatsApp credentials to database")
        Component(messageHandler, "Message Handler", "TypeScript", "Processes incoming/outgoing messages")
        Component(classifier, "Message Classifier", "TypeScript", "Classifies messages: milestone, medical, activity, question")
        Component(sentiment, "Sentiment Analyzer", "TypeScript", "Analyzes message sentiment")
        Component(rateLimiter, "Rate Limiter", "TypeScript", "Enforces 60 msg/min limit")
        Component(supabaseClient, "Supabase Service Client", "TypeScript", "Database access with service role")
    }

    System_Ext(whatsapp, "WhatsApp", "Messaging platform")
    ContainerDb_Ext(database, "Database", "Supabase PostgreSQL")

    Rel(httpServer, connectionMgr, "Triggers connection start/stop")
    Rel(connectionMgr, authState, "Loads/saves credentials")
    Rel(connectionMgr, whatsapp, "Baileys protocol", "WhatsApp Web Protocol")
    Rel(whatsapp, messageHandler, "Message events")
    Rel(messageHandler, classifier, "Classify message")
    Rel(messageHandler, sentiment, "Analyze sentiment")
    Rel(messageHandler, rateLimiter, "Check rate limit")
    Rel(messageHandler, supabaseClient, "Store message")
    Rel(authState, supabaseClient, "Save session state")
    Rel(supabaseClient, database, "Read/write", "PostgreSQL")
```

### Component Descriptions

**Connection Manager**
- Maintains one Baileys connection per family
- Auto-reconnect with exponential backoff
- QR code generation for pairing
- Connection status monitoring

**Auth State Manager**
- Implements Baileys `AuthenticationState` interface
- Stores credentials in `whatsapp_sessions` table
- Encrypts sensitive session data
- Automatic cleanup of expired sessions

**Message Handler**
- Captures `messages.upsert` events
- Deduplicates messages
- Extracts metadata (timestamp, sender, type)
- Coordinates classification and storage

**Message Classifier**
- **Milestones**: First words, steps, birthdays (keywords: "first", "birthday", "walked")
- **Medical**: Doctor visits, symptoms, medications (keywords: "doctor", "sick", "medicine")
- **Activities**: Daily events, outings (keywords: "park", "school", "play")
- **Questions**: Messages requiring response (ends with "?")

**Sentiment Analyzer**
- Positive/negative/neutral detection
- Confidence scoring
- Supports multiple languages (basic)

**Rate Limiter**
- Token bucket algorithm
- 60 messages per minute per family
- Prevents WhatsApp account bans

## Data Flow Diagrams

### Message Capture Flow

```mermaid
sequenceDiagram
    participant User as Parent (WhatsApp)
    participant WA as WhatsApp Servers
    participant Worker as Baileys Worker
    participant Classifier as Message Classifier
    participant DB as Supabase Database
    participant WebApp as Web App
    participant Parent as Parent (Browser)

    User->>WA: Send message to shared number
    WA->>Worker: Message event (Baileys)
    Worker->>Worker: Deduplicate check
    Worker->>Classifier: Classify message type
    Classifier-->>Worker: Classification result
    Worker->>DB: INSERT INTO messages
    Worker->>DB: INSERT INTO message_analysis
    DB->>WebApp: Real-time event (Supabase)
    WebApp->>Parent: Update timeline (React)
```

### WhatsApp Connection Flow

```mermaid
sequenceDiagram
    participant Parent as Parent (Browser)
    participant WebApp as Web App
    participant Worker as WhatsApp Worker
    participant DB as Supabase Database
    participant WA as WhatsApp Servers

    Parent->>WebApp: Click "Connect WhatsApp"
    WebApp->>Worker: POST /api/whatsapp/connect
    Worker->>Worker: Initialize Baileys connection
    Worker->>DB: Create session record
    Worker->>WebApp: Return QR code data
    WebApp->>Parent: Display QR code
    Parent->>WA: Scan QR with phone
    WA->>Worker: Authentication success
    Worker->>DB: Save credentials to whatsapp_sessions
    Worker->>DB: Update profile.whatsapp_connected = true
    DB->>WebApp: Real-time update
    WebApp->>Parent: Show "Connected" status
```

### Family Invitation Flow

```mermaid
sequenceDiagram
    participant Admin as Admin User
    participant WebApp as Web App
    participant ServiceClient as Service Role Client
    participant DB as Supabase Database
    participant SMS as SMS Service
    participant Member as New Member

    Admin->>WebApp: Invite family member (phone)
    WebApp->>ServiceClient: Create invitation (bypasses RLS)
    ServiceClient->>DB: INSERT INTO family_invitations
    DB-->>ServiceClient: Invitation created
    ServiceClient->>SMS: Send invitation SMS
    SMS->>Member: SMS with signup link
    Member->>WebApp: Click link, sign up
    WebApp->>DB: Create auth.users record
    WebApp->>ServiceClient: Accept invitation
    ServiceClient->>DB: INSERT INTO family_members
    ServiceClient->>DB: UPDATE invitation status
    DB->>WebApp: Real-time update (family members)
    WebApp->>Admin: Show new member joined
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        Browser[Browser]
        Mobile[Mobile Browser]
    end

    subgraph "Vercel Edge Network"
        CDN[Vercel CDN]
        NextJS[Next.js App<br/>Serverless Functions]
    end

    subgraph "Railway.app"
        Worker[WhatsApp Worker<br/>Node.js Process<br/>Persistent Connection]
    end

    subgraph "Supabase Cloud"
        PG[(PostgreSQL<br/>Database)]
        Auth[Supabase Auth]
        Realtime[Realtime Server<br/>WebSocket]
        Storage[File Storage]
    end

    subgraph "External Services"
        WA[WhatsApp Servers]
    end

    Browser-->CDN
    Mobile-->CDN
    CDN-->NextJS
    NextJS-->Auth
    NextJS-->PG
    NextJS-->Realtime
    NextJS-->Worker
    Worker-->PG
    Worker-->WA

    style Browser fill:#e1f5ff
    style Mobile fill:#e1f5ff
    style NextJS fill:#00f593
    style Worker fill:#a259ff
    style PG fill:#3ecf8e
    style WA fill:#25d366
```

### Infrastructure Components

**Frontend (Vercel)**
- Global CDN for static assets
- Serverless functions for API routes
- Automatic HTTPS
- Environment-based deployments
- Zero-config deployment from Git

**Backend Worker (Railway.app)**
- Persistent Node.js process
- Automatic restarts on crash
- Environment variable management
- Health check monitoring
- Logs and metrics

**Database (Supabase)**
- Managed PostgreSQL cluster
- Automatic backups
- Connection pooling
- Row Level Security enforcement
- Real-time subscriptions

## Technology Stack Summary

### Frontend Stack
- **Framework**: Next.js 15 (App Router, Turbopack)
- **UI Library**: React 19
- **Language**: TypeScript 5.9
- **Styling**: Tailwind CSS v4, shadcn/ui components
- **State Management**: React hooks, Supabase real-time
- **Authentication**: Supabase Auth (email/password)

### Backend Stack
- **Runtime**: Node.js 20+
- **WhatsApp**: Baileys (WhatsApp Web API)
- **Database**: PostgreSQL (via Supabase)
- **Build Tools**: tsup, tsx, pnpm workspaces
- **Monorepo**: pnpm workspaces

### Infrastructure
- **Frontend Hosting**: Vercel
- **Worker Hosting**: Railway.app
- **Database**: Supabase (managed PostgreSQL)
- **Authentication**: Supabase Auth
- **Real-time**: Supabase Realtime (WebSocket)

### Development Tools
- **Package Manager**: pnpm 9.0+
- **Type Checking**: TypeScript
- **Linting**: ESLint
- **Testing**: Vitest, Testing Library
- **Build**: Turbopack (dev), Next.js (prod)

## Cross-Cutting Concerns

### Security
- Row Level Security (RLS) on all tables
- Service role for admin operations only
- HTTPS everywhere
- Environment variable encryption
- Credential encryption in database

### Performance
- Real-time updates via WebSocket
- Database indexes on common queries
- Rate limiting to prevent abuse
- Connection pooling
- CDN for static assets

### Scalability Constraints
- One worker process per family (current limitation)
- PostgreSQL connection limits
- WhatsApp rate limits (60 msgs/min)
- Baileys connection stability

### Monitoring
- Railway.app health checks
- Vercel analytics
- Supabase database logs
- Error tracking (console logs)

### Resilience
- Auto-reconnect for WhatsApp connections
- Exponential backoff on failures
- Database transaction retries
- Graceful degradation on worker failure
