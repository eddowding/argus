# Troubleshooting Hub

Central hub for all debugging guides, common issues, and resolution procedures across PocketPoppins/ParentLog.

## See Also
- `../DEPLOYMENT_TROUBLESHOOTING.md` - Deployment-specific issues
- `../../BAILEYS_DEEP_DIVE.md` - WhatsApp integration troubleshooting
- `../../DEVELOPER_GUIDELINES.md` - RLS debugging and development issues
- `DATABASE_SETUP.md` - Database configuration issues
- `../README.md` - General setup and usage issues

---

## Quick Issue Finder

**Connection Issues?** → [WhatsApp Connection](#whatsapp-connection-issues)
**Database Errors?** → [Database & RLS](#database--rls-issues)
**Deployment Failing?** → [Deployment](#deployment-issues)
**Authentication Problems?** → [Auth & Security](#authentication--security-issues)
**Worker Not Running?** → [Worker Process](#worker-process-issues)

---

## WhatsApp Connection Issues

### Issue: QR Code Not Appearing

**Symptoms:**
- Dashboard shows "Connect WhatsApp" but no QR code displays
- Worker logs show connection errors
- QR code component renders but is blank

**Common Causes:**
1. Worker not running or not accessible
2. Network/firewall blocking WebSocket connections
3. Environment variables misconfigured
4. Session already exists (preventing QR generation)

**Debugging Steps:**
1. **Check worker status:**
   ```bash
   # Check if worker is running
   curl https://groupbioworker-production.up.railway.app/health

   # Check worker logs
   railway logs --service worker
   ```

2. **Verify environment variables:**
   ```bash
   # In apps/web/.env.local
   WORKER_URL=https://groupbioworker-production.up.railway.app

   # In apps/worker/.env
   SUPABASE_URL=https://rnoggyahpvzcyshpbrcp.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<your-key>
   ```

3. **Check network connectivity:**
   ```bash
   # Test WebSocket connection
   wscat -c wss://groupbioworker-production.up.railway.app
   ```

4. **Clear existing session:**
   ```sql
   -- In Supabase SQL Editor
   DELETE FROM whatsapp_sessions WHERE user_id = '<user-id>';
   ```

**Resolution:**
- **If worker is down:** Restart worker service on Railway
- **If network blocked:** Check firewall/VPN settings, whitelist WhatsApp servers
- **If env vars wrong:** Update and restart services
- **If session exists:** Clear session and retry QR generation

**See:** `../../BAILEYS_DEEP_DIVE.md` → "Troubleshooting Guide" → "QR Code Connection Timeout"

---

### Issue: Connection Drops Repeatedly

**Symptoms:**
- WhatsApp connects but disconnects every few minutes
- Worker logs show repeated "connection closed" messages
- Messages stop being captured

**Common Causes:**
1. Unstable internet connection (server or phone)
2. WhatsApp rate limiting
3. Session corruption
4. Multiple device connections conflicting

**Debugging Steps:**
1. **Check worker logs for disconnect reason:**
   ```bash
   railway logs --service worker | grep "connection closed"
   ```

2. **Verify phone is connected to stable WiFi:**
   - Phone must be online and connected
   - Check WhatsApp → Settings → Linked Devices → PocketPoppins status

3. **Review rate limiting:**
   ```typescript
   // Check worker logs for rate limit warnings
   "Rate limit exceeded" or "429 Too Many Requests"
   ```

4. **Test session validity:**
   ```sql
   -- Check session age
   SELECT user_id, updated_at FROM whatsapp_sessions ORDER BY updated_at DESC;
   ```

**Resolution:**
- **Internet issues:** Improve server/phone connectivity
- **Rate limiting:** Reduce message frequency, implement conservative limits
- **Session corrupt:** Clear session and re-pair via QR code
- **Multiple devices:** Disconnect other WhatsApp Web sessions

**See:** `../../BAILEYS_DEEP_DIVE.md` → "Gotchas and Common Pitfalls" → "Connection Stability Issues"

---

### Issue: Messages Not Being Captured

**Symptoms:**
- WhatsApp shows as connected
- No messages appearing in dashboard
- Worker running but no database inserts

**Common Causes:**
1. RLS policies blocking message inserts
2. Worker using wrong Supabase client
3. Phone number format mismatch (E.164)
4. Message filtering excluding all messages

**Debugging Steps:**
1. **Check worker logs for insert errors:**
   ```bash
   railway logs --service worker | grep -i "error\|failed"
   ```

2. **Verify RLS policies allow inserts:**
   ```sql
   -- Test direct insert with service role
   INSERT INTO messages (sender_phone, message_text, family_id)
   VALUES ('+14155551234', 'Test', '<family-id>');
   ```

3. **Validate phone number format:**
   ```typescript
   // Worker should normalize to E.164
   const normalized = normalizePhone(phoneNumber);
   // Expected: +14155551234 (not "415-555-1234")
   ```

4. **Check message filtering logic:**
   ```typescript
   // Review worker message handler
   sock.ev.on('messages.upsert', async ({ messages, type }) => {
     if (type !== 'notify') return; // Are we filtering too aggressively?
   })
   ```

**Resolution:**
- **RLS blocking:** Use service role client in worker
- **Wrong client:** Verify worker uses `createClient` from `@supabase/supabase-js`
- **Phone format:** Normalize all phone numbers to E.164 before insert
- **Over-filtering:** Review and relax message filtering logic

**See:** `../../DEVELOPER_GUIDELINES.md` → "Supabase Row Level Security (RLS) Guidelines"

---

## Database & RLS Issues

### Issue: Empty Results Despite Data Existing

**Symptoms:**
- Direct SQL queries show data exists
- API/application queries return `[]` (empty array)
- No error messages, just missing data

**Root Cause:** RLS policies blocking access (using user client instead of service role client)

**Debugging Steps:**
1. **Verify data exists:**
   ```sql
   -- Run in Supabase SQL Editor (bypasses RLS)
   SELECT * FROM messages WHERE family_id = '<family-id>';
   ```

2. **Check which client is being used:**
   ```typescript
   // In your API route/server component
   console.log('Using client with key:', supabase.supabaseKey.substring(0, 10));
   // Should show service role key for admin operations
   ```

3. **Review RLS policies:**
   ```sql
   -- Check policies on the table
   SELECT * FROM pg_policies WHERE tablename = 'messages';
   ```

4. **Test with service role client:**
   ```typescript
   import { createClient } from '@supabase/supabase-js'

   const serviceClient = createClient(
     process.env.NEXT_PUBLIC_SUPABASE_URL!,
     process.env.SUPABASE_SERVICE_ROLE_KEY!
   )

   const { data } = await serviceClient.from('messages').select('*')
   console.log('With service role:', data?.length)
   ```

**Resolution:**
```typescript
// ✅ CORRECT - For admin/cross-user queries
import { createClient } from '@supabase/supabase-js'

export function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}
```

**See:** `../../DEVELOPER_GUIDELINES.md` → "Common RLS Pitfalls"

---

### Issue: Family Invitations Not Showing

**Symptoms:**
- Invitations created successfully
- Invitations don't appear in invitation list
- No errors in logs

**Root Cause:** RLS policies blocking access to invitation records (needs service role client)

**Resolution:**
```typescript
// In apps/web/app/api/invitations/route.ts
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createServiceRoleClient() // Not regular client!

  const { data } = await supabase
    .from('family_invitations')
    .select('*')
    .order('created_at', { ascending: false })

  return Response.json(data)
}
```

**See:** `../../DEVELOPER_GUIDELINES.md` → "When to Use Service Role Client"

---

## Deployment Issues

### Issue: Railway Deployment Failing

**Symptoms:**
- Railway build succeeds but app crashes on start
- Health check endpoint returns 503
- Worker logs show startup errors

**See:** `../DEPLOYMENT_TROUBLESHOOTING.md` for complete Railway troubleshooting guide

**Quick Checks:**
1. **Environment variables set?**
   ```bash
   railway variables --service worker
   ```

2. **Correct Node version?**
   ```json
   // package.json
   "engines": {
     "node": ">=18.0.0"
   }
   ```

3. **Dependencies installed?**
   ```bash
   # Check Railway build logs
   railway logs --deployment <deployment-id>
   ```

---

### Issue: Vercel Build Failing

**Symptoms:**
- Vercel build fails with type errors
- Build succeeds locally but fails on Vercel
- Missing environment variables

**Common Causes:**
1. Type errors only caught in strict mode
2. Environment variables not set in Vercel dashboard
3. Dependency version mismatches

**Resolution:**
1. **Run build locally with production settings:**
   ```bash
   NODE_ENV=production pnpm build
   ```

2. **Set environment variables in Vercel:**
   - Go to Vercel dashboard → Settings → Environment Variables
   - Add all variables from `.env.local.example`

3. **Check Vercel build logs:**
   ```bash
   vercel logs <deployment-url>
   ```

**See:** `../DEPLOYMENT.md` → "Web App Deployment"

---

## Authentication & Security Issues

### Issue: Users Can See Other Families' Data

**Symptoms:**
- User can see messages/data from other families
- Security breach - data leakage across families

**Root Cause:** RLS policies not properly configured or service role client used client-side

**CRITICAL - Immediate Actions:**
1. **Verify RLS is enabled:**
   ```sql
   SELECT tablename, rowsecurity
   FROM pg_tables
   WHERE schemaname = 'public';
   -- All should show 't' (true)
   ```

2. **Check RLS policies exist:**
   ```sql
   SELECT * FROM pg_policies WHERE tablename = 'messages';
   ```

3. **Verify service role key is server-side only:**
   ```typescript
   // ❌ NEVER expose service role key client-side
   // ✅ Only in server components, API routes, or worker
   ```

**Resolution:**
```sql
-- Enable RLS on all tables
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

-- Create family-scoped policy
CREATE POLICY family_access ON messages
FOR ALL
USING (
  family_id IN (
    SELECT family_id FROM family_members WHERE user_id = auth.uid()
  )
);
```

**See:** `../../DEVELOPER_GUIDELINES.md` → "Debugging RLS Issues"

---

## Worker Process Issues

### Issue: Worker Won't Start

**Symptoms:**
- `pnpm dev` fails in apps/worker
- TypeScript compilation errors
- Missing dependencies

**Debugging Steps:**
1. **Check Node version:**
   ```bash
   node --version  # Should be 18+
   ```

2. **Reinstall dependencies:**
   ```bash
   cd apps/worker
   rm -rf node_modules
   pnpm install
   ```

3. **Check TypeScript errors:**
   ```bash
   pnpm typecheck
   ```

4. **Verify environment variables:**
   ```bash
   cat .env
   # Should have SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
   ```

**Resolution:**
- Update Node.js if needed
- Fix TypeScript errors
- Set environment variables

---

## Performance Issues

### Issue: Slow Message Loading

**Symptoms:**
- Dashboard takes >5 seconds to load messages
- Database queries timing out
- High memory usage

**Common Causes:**
1. Missing database indexes
2. Fetching too much data at once
3. N+1 query problems
4. No pagination

**Resolution:**
```sql
-- Add indexes for common queries
CREATE INDEX IF NOT EXISTS idx_messages_family_timestamp
ON messages(family_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_sender
ON messages(sender_phone);
```

```typescript
// Implement pagination
const { data } = await supabase
  .from('messages')
  .select('*')
  .order('created_at', { ascending: false })
  .range(0, 49) // Limit to 50 messages
```

**See:** `../../BAILEYS_DEEP_DIVE.md` → "Performance Optimization"

---

## Getting Help

### Before Asking for Help

1. ✅ Check this Troubleshooting Hub
2. ✅ Review relevant deep-dive docs (Baileys, RLS, Deployment)
3. ✅ Check worker and application logs
4. ✅ Verify environment variables
5. ✅ Test with service role client (for RLS issues)

### How to Report Issues

Include:
- **Symptoms:** What's happening vs. what should happen
- **Logs:** Relevant error messages (sanitize sensitive data!)
- **Steps to reproduce:** How to trigger the issue
- **Environment:** Local, Railway, Vercel?
- **What you've tried:** Debugging steps already taken

### Resources

- [BAILEYS_DEEP_DIVE.md](../../BAILEYS_DEEP_DIVE.md) - WhatsApp integration
- [DEVELOPER_GUIDELINES.md](../../DEVELOPER_GUIDELINES.md) - RLS, E.164, environment
- [DEPLOYMENT_TROUBLESHOOTING.md](../DEPLOYMENT_TROUBLESHOOTING.md) - Deployment issues
- [Supabase Docs](https://supabase.com/docs) - Official Supabase documentation
- [Baileys GitHub](https://github.com/WhiskeySockets/Baileys) - Baileys issues and discussions

---

*Last Updated: 2025-01-17*
*Maintained by: Development Team*
