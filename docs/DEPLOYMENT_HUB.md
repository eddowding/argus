# Deployment Hub

Central hub for all deployment guides, platform-specific instructions, and production configuration for PocketPoppins/ParentLog.

## See Also
- `../DEPLOYMENT.md` - General deployment guide
- `../RAILWAY_DEPLOYMENT.md` - Railway-specific deployment
- `../DEPLOYMENT_TROUBLESHOOTING.md` - Deployment issue resolution
- `../DEPLOYMENT_NOTES.md` - Additional deployment notes
- `../../DEVELOPER_GUIDELINES.md` - Environment setup and configuration
- `TROUBLESHOOTING_HUB.md` - Troubleshooting all issues including deployment

---

## Quick Navigation

**First Time Deploying?** → [Quick Start Guide](#quick-start-production-deployment)
**Railway Issues?** → [Railway Platform](#railway-worker-deployment)
**Vercel Issues?** → [Vercel Platform](#vercel-web-deployment)
**Environment Variables?** → [Configuration](#environment-variables)
**Troubleshooting?** → [Common Issues](#common-deployment-issues)

---

## Quick Start: Production Deployment

### Prerequisites Checklist

- [ ] Supabase project created and configured
- [ ] Database migrations applied
- [ ] Railway account set up (for worker)
- [ ] Vercel account set up (for web)
- [ ] Domain configured (optional)
- [ ] Environment variables documented

### Deployment Order

**⚠️ IMPORTANT: Deploy in this exact order to avoid issues**

1. **Supabase** (Database first)
2. **Railway** (Worker second - depends on database)
3. **Vercel** (Web last - depends on worker and database)

---

## Supabase Database Setup

### 1. Create Project

1. Go to [supabase.com](https://supabase.com)
2. Click "New Project"
3. Choose organization and region (closest to users)
4. Set database password (save securely!)
5. Wait for project to provision (~2 minutes)

### 2. Apply Database Migrations

```bash
# Navigate to database package
cd packages/database

# Apply migrations in order
# Copy migration SQL to Supabase SQL Editor and run each:
migrations/001_parentlog_family_architecture.sql
migrations/002_system_config.sql
migrations/003_family_invitations.sql
migrations/004_add_location_support.sql
migrations/005_phone_first_invitations.sql
migrations/006_add_name_to_family_members.sql

# Optional: Apply seed data
src/seed-tags.sql
src/seed-cms.sql
```

### 3. Configure Authentication

1. Go to Authentication → Settings
2. **Site URL:** `https://your-domain.com` (or Vercel preview URL)
3. **Redirect URLs:** Add:
   - `https://your-domain.com/auth/callback`
   - `https://*.vercel.app/auth/callback` (for previews)
4. **Email Templates:** Customize confirmation and reset emails

### 4. Get API Keys

Go to Settings → API:
- **URL:** `https://xxxxxxxxxxxx.supabase.co`
- **anon public key:** `eyJhb...` (safe for client-side)
- **service_role key:** `eyJhb...` (⚠️ NEVER expose client-side!)

**See:** `DATABASE_SETUP.md` for detailed schema documentation

---

## Railway Worker Deployment

### Why Railway?

- **Persistent storage** for WhatsApp sessions
- **Always-on service** required for message capture
- **WebSocket support** for WhatsApp protocol
- **Simple deployment** with GitHub integration

### Setup Steps

#### 1. Create Railway Project

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Link project
railway link
```

#### 2. Configure Service

1. **New Service** → Deploy from GitHub repo
2. **Root Directory:** `apps/worker`
3. **Build Command:** `pnpm install && pnpm build`
4. **Start Command:** `node dist/index.js`

#### 3. Add Persistent Volume

⚠️ **CRITICAL:** WhatsApp sessions require persistent storage

1. Go to service → **Variables** tab
2. Click **New Volume**
3. **Mount Path:** `/app/auth_sessions`
4. **Size:** 1GB (minimum)

#### 4. Set Environment Variables

```bash
# Required variables
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhb...
NODE_ENV=production
WORKER_PORT=3001

# Optional
LOG_LEVEL=info
RATE_LIMIT_GLOBAL_PER_MIN=60
```

#### 5. Deploy

```bash
# Deploy via CLI
railway up

# Or via GitHub
# Push to main branch → auto-deploys
```

#### 6. Verify Deployment

```bash
# Check health endpoint
curl https://your-worker.up.railway.app/health

# Check logs
railway logs

# Expected response:
# {"status":"healthy","uptime":123}
```

**See:** `../RAILWAY_DEPLOYMENT.md` for Railway-specific details

---

## Vercel Web Deployment

### Why Vercel?

- **Optimized for Next.js** (creators of Next.js)
- **Automatic deployments** from Git
- **Preview deployments** for every PR
- **Edge network** for global performance

### Setup Steps

#### 1. Import Project

1. Go to [vercel.com/new](https://vercel.com/new)
2. **Import Git Repository** → Select your repo
3. **Framework Preset:** Next.js
4. **Root Directory:** `apps/web`

#### 2. Configure Build Settings

- **Build Command:** `pnpm build`
- **Output Directory:** `.next` (default)
- **Install Command:** `pnpm install`

#### 3. Set Environment Variables

Go to Settings → Environment Variables:

```bash
# Supabase (required)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhb...
SUPABASE_SERVICE_ROLE_KEY=eyJhb... # Server-side only!

# Worker (required)
WORKER_URL=https://your-worker.up.railway.app

# App Config
NEXT_PUBLIC_APP_URL=https://your-domain.com

# Optional
NODE_ENV=production
```

⚠️ **Set for all environments:** Production, Preview, Development

#### 4. Deploy

```bash
# Deploy via CLI
vercel --prod

# Or via GitHub
# Push to main → auto-deploys to production
# Create PR → auto-deploys preview
```

#### 5. Configure Custom Domain

1. Go to Settings → Domains
2. Add domain: `your-domain.com`
3. Configure DNS (provided instructions)
4. Update Supabase auth redirect URLs

#### 6. Verify Deployment

```bash
# Check deployment
curl https://your-domain.com/api/health

# Check logs
vercel logs your-deployment-url
```

---

## Environment Variables

### Complete Variable Reference

#### Web App (`apps/web`)

| Variable | Required | Secret? | Purpose |
|----------|----------|---------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | No | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | No | Public client key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Yes | Server-side admin key |
| `WORKER_URL` | ✅ | No | Railway worker URL |
| `NEXT_PUBLIC_APP_URL` | ✅ | No | Your app domain |
| `NODE_ENV` | Recommended | No | `production` |

#### Worker (`apps/worker`)

| Variable | Required | Secret? | Purpose |
|----------|----------|---------|---------|
| `SUPABASE_URL` | ✅ | No | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Yes | Admin database access |
| `WORKER_PORT` | Recommended | No | Port (default: 3001) |
| `NODE_ENV` | Recommended | No | `production` |
| `LOG_LEVEL` | Optional | No | `info`, `debug`, `error` |
| `RATE_LIMIT_GLOBAL_PER_MIN` | Optional | No | Default: 60 |

### Security Best Practices

**Service Role Key:**
- ⚠️ **NEVER commit to Git**
- ⚠️ **NEVER expose client-side**
- ✅ **Only use server-side** (API routes, server components, worker)
- ✅ **Rotate periodically**

**Anon Key:**
- ✅ **Safe for client-side** (has RLS protection)
- ✅ **Can be public** in source code
- ⚠️ **Still don't commit** `.env` files

---

## Common Deployment Issues

### Issue: Worker Deploys but Crashes Immediately

**Symptoms:**
- Railway build succeeds
- Service status shows "Crashed"
- Health endpoint returns 503

**Common Causes:**
1. Missing environment variables
2. Port configuration wrong
3. Persistent volume not mounted
4. Dependencies not installed

**Resolution:**
```bash
# Check logs
railway logs --service worker

# Verify env vars
railway variables

# Check if volume mounted
railway shell
ls /app/auth_sessions

# Rebuild
railway redeploy
```

**See:** `../DEPLOYMENT_TROUBLESHOOTING.md` → "Railway Issues"

---

### Issue: Vercel Build Fails with Type Errors

**Symptoms:**
- Build works locally
- Fails on Vercel with TypeScript errors
- "Type 'X' is not assignable to type 'Y'"

**Resolution:**
```bash
# Test locally with production settings
NODE_ENV=production pnpm typecheck
NODE_ENV=production pnpm build

# Fix type errors
# Vercel uses strict mode - ensure all types are correct
```

---

### Issue: CORS Errors in Production

**Symptoms:**
- API calls work locally
- Production shows "CORS policy" errors in browser console
- 401/403 errors from Supabase

**Resolution:**
```typescript
// In apps/web/next.config.js
module.exports = {
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: process.env.NEXT_PUBLIC_APP_URL },
          { key: 'Access-Control-Allow-Methods', value: 'GET,POST,PUT,DELETE,OPTIONS' },
        ],
      },
    ]
  },
}
```

Also update Supabase → Settings → API → CORS:
- Add `https://your-domain.com`
- Add `https://*.vercel.app` for previews

---

### Issue: Environment Variables Not Loading

**Symptoms:**
- `undefined` errors for environment variables
- App works locally but not in production

**Resolution:**

**For Vercel:**
1. Set variables in Vercel dashboard
2. Ensure set for **all environments** (Production + Preview + Development)
3. Redeploy after setting variables
4. Use `NEXT_PUBLIC_` prefix for client-side vars

**For Railway:**
1. Set in Railway dashboard → Service → Variables
2. Use railway CLI: `railway variables set KEY=value`
3. Restart service after setting

---

## Deployment Checklist

### Pre-Deployment

- [ ] All tests passing locally
- [ ] TypeScript builds without errors
- [ ] Environment variables documented
- [ ] Database migrations applied to production Supabase
- [ ] Secrets stored securely (not in Git)

### During Deployment

- [ ] Deploy Supabase first (database)
- [ ] Deploy Railway second (worker)
- [ ] Deploy Vercel last (web)
- [ ] Verify each step before proceeding

### Post-Deployment

- [ ] Health checks passing (worker + web)
- [ ] Test WhatsApp connection (QR code generation)
- [ ] Test message capture (send test message)
- [ ] Test user registration + login
- [ ] Monitor logs for errors
- [ ] Update DNS if using custom domain
- [ ] Update Supabase auth URLs

---

## Monitoring & Maintenance

### Health Checks

**Worker:**
```bash
curl https://your-worker.up.railway.app/health
# Expected: {"status":"healthy","uptime":12345}
```

**Web:**
```bash
curl https://your-domain.com/api/health
# Expected: {"status":"ok"}
```

### Logging

**Railway Worker:**
```bash
# View logs
railway logs --service worker

# Follow logs in real-time
railway logs --service worker --follow

# Filter for errors
railway logs --service worker | grep -i error
```

**Vercel Web:**
```bash
# View logs
vercel logs your-deployment-url

# Real-time logs
vercel logs your-deployment-url --follow
```

### Alerts

**Set up alerts for:**
- Worker crashes (Railway webhooks)
- API errors (Vercel integrations)
- Database issues (Supabase notifications)
- High error rates

---

## Rollback Procedures

### Railway Worker Rollback

```bash
# List recent deployments
railway deployments

# Rollback to previous
railway rollback <deployment-id>
```

### Vercel Web Rollback

1. Go to Vercel dashboard → Deployments
2. Find working deployment
3. Click **...** → **Promote to Production**

Or via CLI:
```bash
vercel rollback your-deployment-url
```

### Database Rollback

⚠️ **Database rollbacks are dangerous** - plan migrations carefully

```sql
-- Example: Rollback migration 006
-- Manually write down migration
-- Test in dev first!
ALTER TABLE family_members DROP COLUMN IF EXISTS name;
```

---

## Cost Optimization

### Current Stack Costs (Estimated)

| Service | Tier | Cost/Month | Notes |
|---------|------|------------|-------|
| Supabase | Free | $0 | Up to 500MB DB, 2GB bandwidth |
| Railway | Hobby | $5 | Includes $5 credit/month |
| Vercel | Hobby | $0 | Unlimited personal projects |
| **Total** | | **~$5/month** | For MVP with <100 users |

### Scaling Costs

- **Supabase Pro:** $25/mo (8GB DB, 50GB bandwidth)
- **Railway Pro:** $20/mo (more resources)
- **Vercel Pro:** $20/mo (team features, analytics)

**Optimization Tips:**
- Use Vercel edge caching
- Implement database connection pooling
- Compress media uploads
- Monitor and optimize slow queries

---

## Security Hardening

### Production Security Checklist

- [ ] HTTPS enforced (automatic on Vercel/Railway)
- [ ] Service role key server-side only
- [ ] RLS enabled on all tables
- [ ] Auth redirect URLs restricted
- [ ] CORS properly configured
- [ ] Secrets in environment variables (not code)
- [ ] Regular dependency updates
- [ ] Database backups enabled (Supabase automatic)

### Ongoing Security

- Monthly: Review access logs
- Quarterly: Rotate service role keys
- Quarterly: Audit RLS policies
- Yearly: Security assessment

---

## Resources

### Platform Documentation

- [Railway Docs](https://docs.railway.app/)
- [Vercel Docs](https://vercel.com/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Next.js Deployment](https://nextjs.org/docs/deployment)

### Internal Documentation

- [DEPLOYMENT.md](../DEPLOYMENT.md) - General deployment guide
- [RAILWAY_DEPLOYMENT.md](../RAILWAY_DEPLOYMENT.md) - Railway specifics
- [DEPLOYMENT_TROUBLESHOOTING.md](../DEPLOYMENT_TROUBLESHOOTING.md) - Issue resolution
- [DEVELOPER_GUIDELINES.md](../../DEVELOPER_GUIDELINES.md) - Development setup

---

*Last Updated: 2025-01-17*
*Maintained by: DevOps Team*
