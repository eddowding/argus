# Database Setup Guide

**PocketPoppins / ParentLog Database Setup for New Developers**

This guide helps you set up the database for a new installation or fork of the project.

---

## Overview

The project uses **Supabase (PostgreSQL)** as the database backend with:
- Row Level Security (RLS) for data isolation
- Versioned migrations for schema management
- Service role access for backend operations

---

## For New Installations / Forks

### Prerequisites

1. **Supabase Account**: Sign up at [supabase.com](https://supabase.com)
2. **Node.js**: v18+ installed
3. **Project Cloned**: `git clone` this repository

---

## Setup Methods

### Method A: Using Supabase Dashboard (Easiest)

**Step 1: Create New Project**
1. Go to [app.supabase.com](https://app.supabase.com)
2. Click "New Project"
3. Choose a name (e.g., "parentlog-dev")
4. Select region (recommend closest to you)
5. Set strong database password
6. Wait for project creation (~2 minutes)

**Step 2: Apply Migrations**
1. Go to SQL Editor in Supabase dashboard
2. Create new query
3. Copy contents from `packages/database/migrations/001_parentlog_family_architecture.sql`
4. Click "Run"
5. Repeat for each migration file in order:
   - `002_system_config.sql`
   - `003_family_invitations.sql`
   - `004_add_location_support.sql`
   - `005_phone_first_invitations.sql`
   - `006_add_name_to_family_members.sql`

**Step 3: Seed Data (Optional)**
1. Run `packages/database/src/seed-tags.sql` (message tags)
2. Run `packages/database/src/seed-cms.sql` (content pages)

**Step 4: Get API Keys**
1. Go to Project Settings → API
2. Copy:
   - `Project URL`
   - `anon public` key
   - `service_role` key (keep secret!)

---

### Method B: Using Supabase CLI (Recommended for Developers)

**Step 1: Install Supabase CLI**

```bash
npm install -g supabase
```

**Step 2: Initialize Project**

```bash
cd parentlog
supabase init  # Creates supabase/ directory
```

**Step 3: Link to Your Supabase Project**

```bash
# Get project ref from Supabase dashboard URL
# Format: https://app.supabase.com/project/YOUR_PROJECT_REF

supabase link --project-ref YOUR_PROJECT_REF
```

**Step 4: Apply Migrations**

```bash
# Apply all migrations to remote database
cd packages/database/migrations

# Apply each migration in order
for file in *.sql; do
  echo "Applying: $file"
  supabase db execute --file "$file"
done
```

**Alternative: Using psql directly**

```bash
# Get connection string from Supabase dashboard
# Settings → Database → Connection string (Direct)

psql "postgresql://postgres:[PASSWORD]@db.xxx.supabase.co:5432/postgres" \
  -f packages/database/migrations/001_parentlog_family_architecture.sql

# Repeat for each migration
```

**Step 5: Verify Migrations**

```bash
# List applied migrations
supabase migration list

# Check database diff
supabase db diff
```

---

## Environment Configuration

Create `.env.local` files in both apps:

**`apps/web/.env.local`**
```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here

# Worker URL (if running locally, use localhost)
WORKER_URL=http://localhost:3003

# Optional: Vercel deployment URL
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
```

**`apps/worker/.env`**
```bash
# Supabase Configuration
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Google AI for message analysis
GOOGLE_AI_API_KEY=your_gemini_api_key_here

# Worker Configuration
PORT=3003
NODE_ENV=development

# Optional: Shared fallback user ID
SHARED_FALLBACK_USER_ID=your_admin_user_id
```

**Root `.env.local`** (for pnpm scripts)
```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

---

## Migration Files Reference

Located in `packages/database/migrations/`:

| File | Description | Creates |
|------|-------------|---------|
| `001_parentlog_family_architecture.sql` | Core family architecture | `family_accounts`, `child_profiles`, `family_members` + RLS policies |
| `002_system_config.sql` | System configuration table | `system_config` table for feature flags |
| `003_family_invitations.sql` | Family invitation system | `family_invitations`, `verification_codes` |
| `004_add_location_support.sql` | Location sharing support | Adds location columns to `messages` |
| `005_phone_first_invitations.sql` | Phone-based invitations | Updates invitation flow for WhatsApp-first |
| `006_add_name_to_family_members.sql` | Member names | Adds `name` column to `family_members` |

**Seed Files** (optional data):
- `packages/database/src/seed-tags.sql` - Pre-defined message tags
- `packages/database/src/seed-cms.sql` - Privacy policy, terms of service

---

## Database Schema Overview

### Core Tables

**User & Authentication:**
- `profiles` - Extended user profiles (links to `auth.users`)
- `whatsapp_sessions` - WhatsApp connection state per user

**Family Structure:**
- `family_accounts` - Family groups (billing entity)
- `child_profiles` - Children in each family
- `family_members` - Users belonging to families
- `family_invitations` - Pending family invitations
- `verification_codes` - Phone verification codes

**Messages:**
- `messages` - All WhatsApp messages
- `message_analysis` - AI-generated tags and sentiment
- `message_media` - Media attachments (images, videos, etc.)
- `message_tags` - Tag taxonomy for consistent classification

**System:**
- `system_config` - Feature flags and configuration
- `cms_pages` - Content pages (privacy, terms, etc.)

### Key Features

**Row Level Security (RLS):**
- All tables have RLS enabled
- Users can only see their own family's data
- Service role bypasses RLS for backend operations

**Foreign Keys:**
- Cascading deletes for family data
- Links to `auth.users` from Supabase Auth

**Indexes:**
- Optimized for common queries (messages by family, timestamp, etc.)
- GIN indexes for JSONB and array columns

---

## Troubleshooting

### Issue: Migrations fail with "relation already exists"

**Cause:** Migration was partially applied before.

**Solution:**
```sql
-- Check which tables exist
SELECT tablename FROM pg_tables WHERE schemaname = 'public';

-- Drop specific table if needed
DROP TABLE IF EXISTS table_name CASCADE;

-- Re-run migration
```

### Issue: RLS policy errors when querying

**Cause:** Using anon key when service role key is needed.

**Solution:**
- Web app should use `NEXT_PUBLIC_SUPABASE_ANON_KEY` (respects RLS)
- Worker should use `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS)

See `DEVELOPER_GUIDELINES.md` section on "Supabase Row Level Security (RLS) Guidelines" for details.

### Issue: Foreign key constraint errors

**Cause:** Missing referenced data in other tables.

**Solution:**
1. Check that user exists in `auth.users`
2. Check that family_account exists
3. Apply migrations in correct order

### Issue: Can't connect to database

**Cause:** Network restrictions or wrong credentials.

**Solution:**
1. Check Supabase dashboard for project status
2. Verify connection string in environment variables
3. Check if project is paused (free tier auto-pauses after inactivity)

---

## Verification Steps

After setup, verify everything works:

**1. Check Tables Exist**

```sql
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```

Expected: 13 tables (profiles, messages, family_accounts, etc.)

**2. Check RLS is Enabled**

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public';
```

All should show `rowsecurity = true`

**3. Check Functions Exist**

```sql
SELECT proname
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace;
```

Expected: `find_family_member_by_phone`, `create_family_account`, etc.

**4. Test Connection from Apps**

```bash
# Start web app
cd apps/web
pnpm dev

# Start worker (separate terminal)
cd apps/worker
pnpm dev
```

Visit http://localhost:3000 - should load without database errors.

---

## Next Steps After Setup

1. **Create Admin User**: Sign up via web app
2. **Create Family**: Use onboarding flow or `/create-family` API
3. **Connect WhatsApp**: Use worker QR code endpoint
4. **Test Message Logging**: Send WhatsApp message, verify in dashboard

---

## Additional Resources

- **Supabase Docs**: https://supabase.com/docs
- **Project DEVELOPER_GUIDELINES.md**: See RLS guidelines and architecture notes
- **Migration Files**: `packages/database/migrations/` (read comments for details)

---

## Maintenance

### Adding New Migrations

When you make schema changes:

1. **Create new migration file**:
   ```
   packages/database/migrations/00X_description.sql
   ```

2. **Increment number** (007, 008, etc.)

3. **Test locally** before applying to production

4. **Document changes** in migration file comments

5. **Update this README** if major changes

### Backing Up Database

```bash
# Using Supabase CLI
supabase db dump -f backup.sql

# Or via Supabase dashboard
# Settings → Database → Database backups
```

---

## Support

For issues specific to this project:
- Check `DEVELOPER_GUIDELINES.md` for development notes
- Review migration files for schema details
- Check RLS policies if data access issues occur

For Supabase platform issues:
- Supabase Discord: https://discord.supabase.com
- Supabase GitHub: https://github.com/supabase/supabase
