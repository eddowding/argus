# Argus

**Team Story Collection Platform via WhatsApp**

Argus is a WhatsApp-based platform that helps teams capture, organize, and search their collective knowledge and experiences. Share project updates, learnings, and insights through simple WhatsApp messages, and let AI automatically organize them into a searchable team knowledge base.

---

## 🎯 What is Argus?

Argus transforms your team's WhatsApp conversations into a structured, searchable knowledge base. Perfect for:

- **Distributed Teams**: Capture daily updates and async communication
- **Project Teams**: Log progress, blockers, and learnings in real-time
- **Remote Teams**: Build institutional memory from everyday conversations
- **Knowledge Workers**: Create a searchable archive of team insights

### Key Features

- ✅ **WhatsApp Integration**: One shared WhatsApp number for the entire team
- 🤖 **AI-Powered Organization**: Automatic tagging, categorization, and sentiment analysis
- 🔍 **Semantic Search**: Find relevant conversations using natural language
- 💬 **Intelligent Q&A**: Ask questions and get answers from your team's history
- 📊 **Team Context**: Hourly snapshots of team focus areas and patterns
- 🔐 **Multi-Tenant Architecture**: Complete data isolation between teams
- 📱 **Mobile-First**: Works seamlessly on mobile devices via WhatsApp

---

## 🏗️ Architecture

### Technology Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS v4
- **Backend**: Node.js, Baileys (WhatsApp Web API), HTTP REST
- **Database**: Supabase (PostgreSQL + pgvector for semantic search)
- **AI**: Google Gemini (analysis, embeddings, Q&A)
- **Deployment**: Vercel (web) + Railway (worker)
- **Build Tools**: pnpm workspaces, Turbopack, Vitest

### System Components

```
┌─────────────┐
│   WhatsApp  │ ← Team members send messages
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Worker    │ ← Baileys integration (Railway)
│  (Node.js)  │   • Message ingestion
└──────┬──────┘   • AI analysis
       │          • Storage
       ▼
┌─────────────┐
│  Supabase   │ ← PostgreSQL + RLS + pgvector
│  Database   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Web App    │ ← Team dashboard (Vercel)
│  (Next.js)  │   • Search & browse
└─────────────┘   • Team management
                  • Analytics
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Supabase account
- Google AI API key (for Gemini)
- Resend account (for email)
- Railway account (for worker deployment)
- Vercel account (for web deployment)

### 1. Clone and Install

```bash
git clone <your-argus-repo>
cd argus
pnpm install
```

### 2. Set Up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Copy `APPLY_TO_SUPABASE.sql` contents
3. Run the SQL in your Supabase SQL Editor
4. Enable pgvector extension (if not already enabled)
5. Note your Project URL, Anon Key, and Service Role Key

### 3. Configure Environment Variables

#### Web App (`apps/web/.env.local`)

```bash
# Copy the example file
cp apps/web/.env.example apps/web/.env.local

# Edit and fill in your values
# - NEXT_PUBLIC_SUPABASE_URL
# - NEXT_PUBLIC_SUPABASE_ANON_KEY
# - SUPABASE_SERVICE_ROLE_KEY
# - GOOGLE_AI_API_KEY
# - RESEND_API_KEY
# - WORKER_URL (after worker deployment)
# - WORKER_API_KEY (generate with: openssl rand -base64 32)
```

#### Worker (`apps/worker/.env`)

```bash
# Copy the example file
cp apps/worker/.env.example apps/worker/.env

# Edit and fill in your values
# - SUPABASE_URL (same as web app)
# - SUPABASE_SERVICE_ROLE_KEY (same as web app)
# - GOOGLE_AI_API_KEY
# - RESEND_API_KEY
# - WORKER_API_KEY (MUST match web app)
```

### 4. Local Development

```bash
# Start both web and worker in parallel
pnpm dev

# Or start individually:
cd apps/web && pnpm dev      # Web app on http://localhost:3000
cd apps/worker && pnpm dev   # Worker on http://localhost:3003
```

### 5. Initialize WhatsApp

1. Navigate to your local web app: `http://localhost:3000`
2. Sign up and create an admin account
3. Go to Settings > WhatsApp Connection
4. Scan the QR code with your WhatsApp mobile app
5. The worker will maintain the connection automatically

---

## 📦 Deployment

### Deploy Worker to Railway

```bash
cd apps/worker

# Install Railway CLI
npm install -g @railway/cli

# Login and link project
railway login
railway init

# Set environment variables in Railway dashboard
# Deploy
railway up
```

### Deploy Web to Vercel

```bash
cd apps/web

# Install Vercel CLI
npm install -g vercel

# Deploy
vercel

# Add environment variables in Vercel dashboard
# - NEXT_PUBLIC_SUPABASE_URL
# - NEXT_PUBLIC_SUPABASE_ANON_KEY
# - SUPABASE_SERVICE_ROLE_KEY
# - WORKER_URL (from Railway)
# - WORKER_API_KEY
# - RESEND_API_KEY
```

---

## 🧪 Testing

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run with UI
pnpm test:ui

# Coverage report
pnpm test:coverage

# Type checking
pnpm typecheck
```

---

## 📚 Documentation

- **[CLAUDE.md](./CLAUDE.md)** - Comprehensive development guide for AI assistants
- **[APPLY_TO_SUPABASE.sql](./APPLY_TO_SUPABASE.sql)** - Complete database schema
- **`/docs`** - Architecture diagrams, ADRs, and guides

### Key Concepts

#### Team Multi-Tenancy

- Each team gets its own isolated data space
- Row Level Security (RLS) ensures data isolation
- Users can belong to multiple teams
- Roles: `admin` (full control) and `contributor` (limited access)

#### Phone Number Standard (E.164)

**CRITICAL**: All phone numbers MUST be in E.164 format (`+447940112690`)
- No spaces, hyphens, or formatting
- Used for message attribution and user lookup
- Validated before database insertion

#### Two Supabase Client Pattern

1. **User Client** (`createServerClient`): Respects RLS, for user-facing queries
2. **Service Client** (`createClient`): Bypasses RLS, for admin/worker operations

#### AI Processing Pipeline

```
Message → Phone Validation → Storage → AI Analysis → Tagging
                                     ↓
                              Embedding Generation
                                     ↓
                              Question Detection
                                     ↓
                          RAG-based Q&A (if question)
                                     ↓
                          Team Context Update (hourly)
```

---

## 🔧 Common Tasks

### Add a New Team Member

1. Admin logs into web dashboard
2. Navigate to Settings > Team Members
3. Click "Invite Member"
4. Enter phone number (E.164 format) and email
5. Member receives invitation link via email
6. Member accepts and can start messaging

### Search Team Messages

1. Go to Messages page
2. Use search bar with natural language
3. AI uses semantic search (vector embeddings)
4. Results ranked by relevance

### Ask a Question

1. Send a question via WhatsApp to the team number
2. Worker detects question using AI
3. RAG system searches team message history
4. AI generates answer with citations
5. Answer sent back via WhatsApp

### View Team Context

1. Navigate to Dashboard
2. View "Team Context" card
3. See AI-generated summary of:
   - Current focus areas
   - Recent patterns
   - Key topics
   - Team sentiment

---

## 🛠️ Development Guidelines

### Code Organization

```
argus/
├── apps/
│   ├── web/              # Next.js frontend
│   │   ├── app/          # App Router pages
│   │   ├── components/   # React components
│   │   └── lib/          # Utilities, clients
│   │
│   └── worker/           # WhatsApp worker
│       └── src/
│           ├── index.ts  # HTTP server
│           └── lib/      # Business logic
│
└── packages/
    └── database/         # Shared types, migrations
```

### Key Patterns

1. **Always** normalize phone numbers to E.164 before DB operations
2. **Use** service role client for admin operations
3. **Never** expose service role key to browser
4. **Test** all WhatsApp message flows in development
5. **Document** all AI prompt changes

### Debugging

#### RLS Issues (Empty Results)

```typescript
// Check which client you're using
const supabase = createClient(...)  // Service role - bypasses RLS ✓
const supabase = createServerClient(...)  // User client - uses RLS ✗ (for admin ops)
```

#### WhatsApp Connection Issues

1. Check `system_config` table for `shared_connection_was_active` flag
2. Verify environment variables in Railway
3. Check worker logs: `railway logs`
4. Rescan QR code from web dashboard

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes
4. Run tests: `pnpm test`
5. Type check: `pnpm typecheck`
6. Commit: `git commit -m 'Add amazing feature'`
7. Push: `git push origin feature/amazing-feature`
8. Open a Pull Request

---

## 📄 License

[Your chosen license]

---

## 🙋 Support

- **Issues**: [GitHub Issues](https://github.com/your-repo/argus/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/argus/discussions)
- **Email**: support@yourargusapp.com

---

## 🎉 Acknowledgments

Built with:
- [Baileys](https://github.com/WhiskeySockets/Baileys) - WhatsApp Web API
- [Supabase](https://supabase.com) - Backend as a Service
- [Next.js](https://nextjs.org) - React Framework
- [Google Gemini](https://ai.google.dev) - AI Models
- [Vercel](https://vercel.com) - Web Hosting
- [Railway](https://railway.app) - Worker Hosting

---

**Built for teams who value their collective knowledge.**
