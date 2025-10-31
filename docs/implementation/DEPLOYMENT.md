# PocketPoppins Deployment Guide

Deploy PocketPoppins to production using Railway (worker) and Vercel (web app).

## Prerequisites

- [x] Supabase project with schema applied
- [x] GitHub repository with latest code
- [x] Railway account (free tier available)
- [x] Vercel account (free tier available)

## 🚂 Phase 1: Deploy Worker to Railway

### 1.1 Create Railway Project

1. Go to [Railway](https://railway.app)
2. Click "Start a New Project"
3. Select "Deploy from GitHub repo"
4. Choose your PocketPoppins repository
5. Railway will auto-detect the Node.js project

### 1.2 Configure Build Settings

Railway should automatically detect the monorepo. If not:

1. Go to **Settings** → **Build**
2. Set **Build Command**: `pnpm install && cd apps/worker && pnpm build`
3. Set **Start Command**: `cd apps/worker && pnpm start`
4. Set **Root Directory**: `/` (keep as root for monorepo)

### 1.3 Set Environment Variables

In Railway dashboard, go to **Variables** and add:

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
NODE_ENV=production
WORKER_PORT=3001
```

**⚠️ Important**: Use your actual Supabase keys from the previous setup.

### 1.4 Deploy and Get URL

1. Click **Deploy**
2. Wait for deployment to complete (~3-5 minutes)
3. Copy the Railway URL (format: `https://your-app-name.up.railway.app`)
4. Test health check: `https://your-railway-url.up.railway.app/health`

## ▲ Phase 2: Deploy Web App to Vercel

### 2.1 Create Vercel Project

1. Go to [Vercel](https://vercel.com)
2. Click "New Project"
3. Import your PocketPoppins GitHub repository
4. Vercel will detect Next.js automatically

### 2.2 Configure Build Settings

1. **Framework Preset**: Next.js (auto-detected)
2. **Root Directory**: `apps/web`
3. **Build Command**: `cd ../../ && pnpm install && cd apps/web && pnpm build`
4. **Install Command**: `pnpm install`

### 2.3 Set Environment Variables

In Vercel dashboard, go to **Settings** → **Environment Variables**:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# App URLs (UPDATE AFTER DEPLOYMENT)
NEXT_PUBLIC_APP_URL=https://your-vercel-domain.vercel.app
WORKER_URL=https://your-railway-domain.up.railway.app
```

### 2.4 Deploy and Get URL

1. Click **Deploy**
2. Wait for deployment (~2-3 minutes)
3. Copy the Vercel URL (format: `https://your-app-name.vercel.app`)

## 🔗 Phase 3: Connect Services

### 3.1 Update Environment Variables

**Update Vercel environment variables** with actual URLs:

1. Go to Vercel **Settings** → **Environment Variables**
2. Update `NEXT_PUBLIC_APP_URL` with your Vercel domain
3. Update `WORKER_URL` with your Railway domain
4. **Redeploy** the Vercel app to apply changes

### 3.2 Update Railway Configuration (if needed)

Add the Vercel domain to Railway worker environment:

```bash
NEXT_PUBLIC_APP_URL=https://your-vercel-domain.vercel.app
```

This allows the worker to validate CORS origins properly.

## ✅ Phase 4: Verification

### 4.1 Test Health Endpoints

```bash
# Worker health check
curl https://your-railway-domain.up.railway.app/health

# Web app
curl https://your-vercel-domain.vercel.app/api/health
```

### 4.2 Test WhatsApp Integration

1. Visit your Vercel URL
2. Sign up for an account
3. Go to WhatsApp connection page
4. QR code should appear (from Railway worker)
5. Scan with WhatsApp
6. Verify messages are captured

### 4.3 Test Real-time Updates

1. Send a WhatsApp message
2. Check if it appears in the web dashboard
3. Verify timestamps and media handling

## 💰 Cost Breakdown

- **Railway**: $5/month (Hobby plan, always-on)
- **Vercel**: Free (Hobby plan, sufficient for MVP)
- **Supabase**: Free (up to 500MB database)

**Total**: ~$5/month

## 🚨 Troubleshooting

### Build Failures

**Railway Worker Build Issues**:
```bash
# Check logs in Railway dashboard
# Common issue: pnpm not found
# Solution: Railway auto-installs pnpm for monorepos
```

**Vercel Web Build Issues**:
```bash
# Check build logs in Vercel dashboard
# Common issue: ESLint errors
# Solution: Fix TypeScript any types or disable ESLint temporarily
```

### Runtime Issues

**Worker Not Starting**:
- Check Railway logs for startup errors
- Verify all environment variables are set
- Ensure Supabase keys are correct

**CORS Errors**:
- Verify Vercel domain is added to Railway CORS config
- Check both apps are using HTTPS in production

**WhatsApp Connection Issues**:
- QR codes expire after 60 seconds
- WhatsApp sessions last ~2 weeks
- Check Railway worker logs for Baileys errors

### Environment Variables

**Missing Variables**:
```bash
# Railway: Check Variables tab
# Vercel: Check Settings → Environment Variables
# Must redeploy after adding new variables
```

### Database Issues

**Migration Errors**:
```bash
# Apply schema manually in Supabase SQL Editor
# Copy from APPLY_TO_SUPABASE.sql
```

## 📝 Post-Deployment Checklist

- [ ] Both services deployed successfully
- [ ] Health checks return 200 OK
- [ ] Environment variables configured
- [ ] CORS working between services
- [ ] WhatsApp QR generation working
- [ ] Message capture and storage working
- [ ] Real-time updates functioning
- [ ] User authentication working
- [ ] Family account creation working

## 🔧 Ongoing Maintenance

**Railway Worker**:
- Monitor uptime and restart if needed
- Check logs for WhatsApp session expiry
- Update environment variables as needed

**Vercel Web App**:
- Monitor build success on new deployments
- Check Edge function performance
- Update dependencies regularly

**Supabase Database**:
- Monitor storage usage
- Backup important data
- Review and optimize RLS policies

---

**🎉 Congratulations! PocketPoppins is now live in production.**

Access your app at: `https://your-vercel-domain.vercel.app`