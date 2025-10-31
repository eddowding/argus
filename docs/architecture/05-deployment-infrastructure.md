# Deployment and Infrastructure - PocketPoppins

## Infrastructure Overview

PocketPoppins uses a distributed cloud architecture across three main platforms:

```
┌──────────────────────────────────────────────────────────┐
│                    End Users                              │
│              (Browsers, Mobile Devices)                   │
└──────────────────────────────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│                  Vercel Global CDN                        │
│          (Static Assets, Edge Functions)                  │
└──────────────────────────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   Next.js    │  │   Railway    │  │   Supabase   │
│  Serverless  │  │    Worker    │  │   Database   │
│  Functions   │  │   (Stateful) │  │   + Auth     │
└──────────────┘  └──────────────┘  └──────────────┘
```

## Platform Components

### Vercel (Web Application)

**Service**: Serverless Next.js hosting

**Region**: Global CDN with serverless functions

**Deployment**:
- Automatic deploys from GitHub `main` branch
- Preview deployments for pull requests
- Zero-downtime deployments
- Automatic HTTPS (Let's Encrypt)

**Scaling**:
- Serverless functions: Auto-scale to zero
- Edge network: Global distribution
- CDN: Unlimited traffic (on Pro plan)

**Cost**:
- Free tier: 100 GB bandwidth, serverless functions
- Pro: $20/month for production workloads

### Railway.app (WhatsApp Worker)

**Service**: Stateful Node.js process hosting

**Region**: US-East-1

**Deployment**:
- Docker container or nixpacks buildpack
- Manual deploy via CLI or GitHub integration
- Persistent volume for session storage (optional)
- Health checks and auto-restart

**Scaling**:
- Single instance (stateful WhatsApp connection)
- Vertical scaling (increase RAM/CPU)
- No horizontal scaling (one connection per family)

**Cost**:
- Free tier: $5/month credit
- Standard: ~$10-20/month depending on usage

### Supabase (Database & Auth)

**Service**: Managed PostgreSQL + Auth + Realtime

**Region**: US-East-1 (AWS)

**Components**:
- PostgreSQL 15 database
- PostgREST API layer
- Supabase Auth (GoTrue)
- Real-time subscriptions (WebSocket)
- Storage (future: media files)

**Scaling**:
- Automatic connection pooling
- Read replicas (paid plans)
- Point-in-time recovery
- Daily backups

**Cost**:
- Free tier: 500MB database, 50K MAU
- Pro: $25/month for 8GB database

## Deployment Architecture Diagram

```mermaid
graph TB
    subgraph "Production Environment"
        subgraph "Vercel (Global CDN)"
            CDN[Static Assets]
            SSR[Serverless Functions]
        end

        subgraph "Railway.app (US-East-1)"
            Worker[WhatsApp Worker<br/>Node.js Process]
        end

        subgraph "Supabase (US-East-1)"
            PG[(PostgreSQL)]
            Auth[Supabase Auth]
            RT[Realtime]
        end
    end

    subgraph "Development Environment"
        DevWeb[Next.js Dev Server]
        DevWorker[Worker Dev Server]
        DevDB[(Local Supabase)]
    end

    subgraph "CI/CD Pipeline"
        GitHub[GitHub Repository]
        VercelCI[Vercel CI]
        RailwayCI[Railway CI]
    end

    GitHub -->|Push to main| VercelCI
    GitHub -->|Push to worker| RailwayCI
    VercelCI -->|Deploy| CDN
    VercelCI -->|Deploy| SSR
    RailwayCI -->|Deploy| Worker

    SSR --> PG
    SSR --> Auth
    SSR --> RT
    Worker --> PG
    Worker --> Auth

    style Worker fill:#a259ff
    style CDN fill:#00f593
    style PG fill:#3ecf8e
```

## Deployment Workflows

### Web App Deployment (Vercel)

**Trigger**: Push to `main` branch

**Process**:
1. GitHub webhook triggers Vercel build
2. Vercel installs dependencies (`pnpm install`)
3. Build Next.js app (`pnpm build`)
4. Deploy to Vercel Edge Network
5. Update DNS (if custom domain)
6. Health check verification
7. Roll back if health check fails

**Environment Variables** (set in Vercel dashboard):
```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ... # Server-only
NEXT_PUBLIC_APP_URL=https://parentlog.com
WORKER_URL=https://worker.railway.app
```

**Deployment Command**:
```bash
# Automatic via GitHub integration

# Or manual deployment
vercel --prod
```

**Build Configuration** (`vercel.json`):
```json
{
  "buildCommand": "pnpm build",
  "devCommand": "pnpm dev",
  "installCommand": "pnpm install",
  "framework": "nextjs",
  "regions": ["iad1"]
}
```

### Worker Deployment (Railway.app)

**Trigger**: Manual deploy or GitHub push

**Process**:
1. Railway detects changes
2. Build Docker image or use nixpacks
3. Stop old instance (graceful shutdown)
4. Start new instance
5. Health check verification
6. Route traffic to new instance

**Environment Variables** (set in Railway dashboard):
```bash
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
WORKER_PORT=3001
NODE_ENV=production
```

**Deployment Configuration** (`railway.json`):
```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS",
    "buildCommand": "pnpm build"
  },
  "deploy": {
    "startCommand": "pnpm start",
    "healthcheckPath": "/health",
    "healthcheckTimeout": 300,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

**Nixpacks Configuration** (`nixpacks.toml`):
```toml
[phases.setup]
nixPkgs = ["nodejs-20_x", "pnpm"]

[phases.install]
cmds = ["pnpm install --frozen-lockfile"]

[phases.build]
cmds = ["pnpm build"]

[start]
cmd = "pnpm start"
```

**Deployment Command**:
```bash
# Via Railway CLI
railway up

# Or link to GitHub and auto-deploy
railway link
```

### Database Deployment (Supabase)

**Migrations**: Manual SQL execution

**Process**:
1. Write migration SQL in `/packages/database/migrations/`
2. Test in local Supabase instance
3. Review migration with team
4. Copy SQL to Supabase SQL Editor
5. Execute migration in production
6. Verify schema changes
7. Update TypeScript types (if needed)

**Migration Example**:
```sql
-- packages/database/migrations/007_add_tags.sql

-- Create tags table
CREATE TABLE message_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id TEXT REFERENCES messages NOT NULL,
  tag TEXT NOT NULL,
  created_by UUID REFERENCES auth.users,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE message_tags ENABLE ROW LEVEL SECURITY;

-- Create policy
CREATE POLICY "Family members can view tags"
  ON message_tags FOR SELECT
  USING (
    message_id IN (
      SELECT id FROM messages
      WHERE family_account_id IN (
        SELECT family_account_id FROM family_members
        WHERE user_id = auth.uid()
      )
    )
  );

-- Create index
CREATE INDEX idx_message_tags_message ON message_tags(message_id);
```

**Deployment Command**:
```bash
# Copy SQL to Supabase SQL Editor and execute
# Or use Supabase CLI (future)
supabase db push
```

## Environment Configuration

### Development Environment

**Local Setup**:
```bash
# Root .env.local (shared)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Web app .env.local
cp apps/web/.env.local.example apps/web/.env.local
# Edit with Supabase credentials

# Worker .env
cp apps/worker/.env.example apps/worker/.env
# Edit with Supabase credentials
```

**Start Development Servers**:
```bash
# Terminal 1: Web app
cd apps/web
pnpm dev

# Terminal 2: Worker
cd apps/worker
pnpm dev

# Or use root command (both in parallel)
pnpm dev
```

### Staging Environment

**Strategy**: Use Vercel preview deployments + separate Supabase project

**Setup**:
1. Create staging Supabase project
2. Configure Vercel preview environment variables
3. Deploy to preview URL: `https://parentlog-<branch>.vercel.app`

**Environment Variables** (Vercel Preview):
```bash
NEXT_PUBLIC_SUPABASE_URL=https://staging.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ... # Staging key
SUPABASE_SERVICE_ROLE_KEY=eyJ... # Staging service role
WORKER_URL=https://worker-staging.railway.app
```

### Production Environment

**Domains**:
- Web App: `https://parentlog.com` (Vercel)
- Worker: `https://worker.railway.app` (Railway)
- Database: `https://xxx.supabase.co` (Supabase)

**Environment Variables**: Set in respective platform dashboards

## CI/CD Pipeline

### GitHub Actions (Optional)

```yaml
# .github/workflows/ci.yml
name: CI

on:
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
        with:
          version: 9.0.0
      - uses: actions/setup-node@v3
        with:
          node-version: 20
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install

      - name: Run tests
        run: pnpm test

      - name: Type check
        run: pnpm typecheck

      - name: Lint
        run: pnpm lint

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3

      - name: Install dependencies
        run: pnpm install

      - name: Build web app
        run: pnpm --filter web build

      - name: Build worker
        run: pnpm --filter worker build
```

### Deployment Checklist

**Pre-Deployment**:
- [ ] All tests passing locally
- [ ] Type checking passes
- [ ] Linting passes
- [ ] Environment variables set correctly
- [ ] Database migrations tested
- [ ] RLS policies verified

**Deployment**:
- [ ] Deploy database migrations first
- [ ] Deploy worker (Railway)
- [ ] Deploy web app (Vercel)
- [ ] Verify health checks pass
- [ ] Test critical user flows

**Post-Deployment**:
- [ ] Monitor error logs (Vercel, Railway, Supabase)
- [ ] Verify real-time updates working
- [ ] Check WhatsApp connection status
- [ ] Monitor performance metrics

## Monitoring and Observability

### Application Monitoring

**Vercel Analytics**:
- Web Vitals (LCP, FID, CLS)
- Page load times
- Error rates
- Traffic patterns

**Railway Metrics**:
- CPU usage
- Memory usage
- Network traffic
- Uptime

**Supabase Dashboard**:
- Query performance
- Connection pool usage
- Database size
- Realtime connections

### Logging

**Web App Logs** (Vercel):
```bash
# View logs in Vercel dashboard
# Or use CLI
vercel logs parentlog --follow
```

**Worker Logs** (Railway):
```bash
# View logs in Railway dashboard
# Or use CLI
railway logs --follow
```

**Database Logs** (Supabase):
- Query logs in Supabase dashboard
- Slow query analysis
- Error logs

### Alerting

**Vercel**:
- Email alerts for deployment failures
- Slack integration for build notifications

**Railway**:
- Email alerts for health check failures
- Discord/Slack webhooks for deployment status

**Supabase**:
- Email alerts for database issues
- Usage limit warnings

## Backup and Disaster Recovery

### Database Backups

**Automatic** (Supabase):
- Daily backups (free tier: 7 days retention)
- Point-in-time recovery (paid tiers)

**Manual Backup**:
```bash
# Export database
pg_dump --host=db.xxx.supabase.co \
        --username=postgres \
        --format=custom \
        --file=backup_$(date +%Y%m%d).dump \
        parentlog

# Restore from backup
pg_restore --host=db.xxx.supabase.co \
           --username=postgres \
           --dbname=parentlog \
           --clean \
           backup_20241010.dump
```

### Disaster Recovery Plan

**Scenario 1: Database Failure**
1. Verify Supabase status page
2. Contact Supabase support
3. Restore from latest backup if needed
4. Update DNS to backup Supabase project (if critical)

**Scenario 2: Worker Crash**
1. Railway auto-restarts (max 10 retries)
2. Check logs for root cause
3. Manual restart if needed: `railway restart`
4. Roll back to previous deployment if bug introduced

**Scenario 3: Web App Failure**
1. Vercel rolls back automatically if health check fails
2. Manual rollback: Vercel dashboard → Deployments → Roll back
3. Check logs for errors
4. Hot-fix and redeploy

**Recovery Time Objectives (RTO)**:
- Web App: < 5 minutes (auto-rollback)
- Worker: < 10 minutes (auto-restart)
- Database: < 1 hour (manual restore)

**Recovery Point Objectives (RPO)**:
- Database: 24 hours (daily backups)
- Application state: Near-zero (stateless)

## Scaling Considerations

### Current Limitations

1. **Worker Scalability**: One worker instance per family
   - Not viable beyond ~50 families
   - Baileys connection is stateful (can't load balance)

2. **Database Connections**: PostgreSQL connection limit
   - Free tier: 60 connections
   - Use connection pooling (Supabase handles this)

3. **Real-time Subscriptions**: WebSocket connections
   - Free tier: 500 concurrent connections
   - Monitor usage in Supabase dashboard

### Scaling Strategy

**Phase 1: Current Architecture (0-50 families)**
- Single worker instance
- Supabase free tier
- Vercel hobby/pro plan

**Phase 2: Vertical Scaling (50-200 families)**
- Upgrade Railway worker resources
- Supabase Pro plan (8GB database)
- Optimize database queries with indexes

**Phase 3: Multi-Tenant Worker (200-1000 families)**
- Refactor worker to handle multiple WhatsApp connections
- Connection pooling for Baileys sessions
- Horizontal scaling with load balancer

**Phase 4: Distributed Architecture (1000+ families)**
- Microservices (separate worker per region)
- Database sharding (by family_account_id)
- Redis caching layer
- CDN for media storage

## Cost Estimation

### Monthly Costs (Production)

| Service | Tier | Cost | Notes |
|---------|------|------|-------|
| **Vercel** | Pro | $20 | Serverless Next.js |
| **Railway** | Standard | $15 | Worker hosting |
| **Supabase** | Pro | $25 | Database + Auth |
| **Total** | | **$60/month** | Up to 50 families |

### Cost Optimization

**Vercel**:
- Use edge caching for static assets
- Optimize bundle size (reduce serverless function cold starts)
- Consider hobby plan during MVP ($0)

**Railway**:
- Right-size worker instance (start small, scale up)
- Use health checks to prevent unnecessary restarts
- Consider free tier during development

**Supabase**:
- Monitor database size (optimize old message retention)
- Use indexes to reduce query costs
- Consider free tier during MVP (500MB limit)

## Security in Deployment

**Environment Variables**:
- Never commit `.env` files to Git
- Use platform secret managers (Vercel, Railway)
- Rotate API keys quarterly

**Network Security**:
- HTTPS enforced everywhere
- No public database access (Supabase handles firewall)
- Worker only accessible via Vercel (no public endpoints)

**Access Control**:
- Limit platform account access (principle of least privilege)
- Use team accounts (Vercel, Railway, Supabase)
- Enable 2FA on all platforms

## Troubleshooting

### Common Deployment Issues

**Vercel Build Failures**:
```bash
# Check build logs
vercel logs --build

# Common causes:
# - Missing environment variables
# - TypeScript errors
# - Dependency issues

# Fix: Ensure all env vars set in Vercel dashboard
```

**Railway Worker Crashes**:
```bash
# Check logs
railway logs

# Common causes:
# - Out of memory (increase RAM)
# - Baileys connection timeout
# - Database connection issues

# Fix: Check SUPABASE_SERVICE_ROLE_KEY is set
```

**Database Migration Failures**:
```sql
-- Check constraint violations
SELECT * FROM information_schema.table_constraints
WHERE table_name = 'your_table';

-- Common causes:
# - Foreign key violations
# - Unique constraint violations
# - RLS policy conflicts

-- Fix: Review migration SQL, test in local DB first
```

## Deployment Commands Reference

```bash
# Web App (Vercel)
vercel --prod                    # Deploy to production
vercel env ls                     # List environment variables
vercel logs --follow             # Tail production logs

# Worker (Railway)
railway up                        # Deploy worker
railway logs --follow            # Tail logs
railway run pnpm start           # Run command
railway restart                   # Restart service

# Database (Supabase)
# Use Supabase dashboard SQL Editor for now
# Future: Use Supabase CLI
# supabase db push                # Apply migrations
# supabase db diff                # Show schema changes

# Local Development
pnpm dev                          # Start all services
pnpm build                        # Build all packages
pnpm test                         # Run all tests
pnpm typecheck                    # Type check all packages
```
