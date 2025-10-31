# WhatsApp Outbound Message Fixes - Deployment Guide

## Summary

Fixed critical outbound message sending issues in the WhatsApp worker. The root causes were:

1. **Sending to raw phone numbers instead of JIDs** - Not using Baileys' JID normalization
2. **Missing session assertion** - Not ensuring Signal sessions exist before sending
3. **App-state corruption** - "no previous op" errors causing encryption/session failures
4. **Using RC (Release Candidate) version** - Unstable Baileys v7.0.0-rc.5
5. **Missing timeout configuration** - Default timeouts too short for reliable operations

## Changes Made

### 1. JID Normalization & Session Assertion (shared-whatsapp-connection.ts:784-847)

**Before:**
```typescript
const jid = `${phone}@s.whatsapp.net`
await this.sock.sendMessage(jid, { text })
```

**After:**
```typescript
// Use cached JID from inbound message (most accurate)
const cachedJid = this.jidCache.get(normalizedPhone)
const jid = cachedJid || jidNormalizedUser(`${normalizedPhone}@s.whatsapp.net`)

// Ensure Signal sessions exist before sending
await this.sock.assertSessions([jid], true)

// Send with proper acknowledgment
const result = await this.sock.sendMessage(jid, { text })
```

**Key improvements:**
- Uses Baileys' built-in `jidNormalizedUser` for proper JID construction
- Asserts Signal sessions exist before attempting to send
- Caches exact JIDs from inbound messages to preserve device identifiers
- Includes server acknowledgment logging with message ID

### 2. Session Rebuild Logic (shared-whatsapp-connection.ts:785-827)

Added comprehensive session recovery when assertion fails:

```typescript
private async rebuildSessionForJid(jid: string): Promise<void> {
  // Step 1: Subscribe to presence
  await this.sock.presenceSubscribe(jid)

  // Step 2: Fetch keys from server
  await this.sock.fetchKeysFromServer([jid])

  // Step 3: Assert sessions again
  await this.sock.assertSessions([jid], true)
}
```

This follows the recommended Baileys pattern for session recovery.

### 3. App-State Corruption Recovery (system-auth-state.ts:373-399)

Added method to clear corrupted app-state-sync keys:

```typescript
async clearAppStateKeys(): Promise<number> {
  // Delete all app-state-sync-key-* and app-state-sync-version-* entries
  // This fixes "tried remove, but no previous op" errors
}
```

Integrated into the `clearAuthState()` flow to fix encryption issues.

### 4. Stable Baileys Version (package.json:20)

**Before:** `"@whiskeysockets/baileys": "^7.0.0-rc.5"`
**After:** `"@whiskeysockets/baileys": "^6.7.8"`

Downgraded from Release Candidate to stable version to avoid RC build issues.

### 5. Timeout Configuration (shared-whatsapp-connection.ts:145)

Added proper timeout to socket configuration:

```typescript
this.sock = makeWASocket({
  // ... other config
  defaultQueryTimeoutMs: 90000, // 90 seconds for stable operations
})
```

Increased default timeout from implicit short timeout to 90 seconds.

### 6. JID Caching System (shared-whatsapp-connection.ts:57-59, 350-357)

```typescript
// Store JID mappings from inbound messages
private jidCache = new Map<string, string>()

// In processMessageWithRouting:
this.jidCache.set(senderPhone, remoteJid)
```

Caches exact JIDs from inbound messages to ensure accurate replies with device identifiers.

### 7. Environment Configuration Updates (.env.example)

Added required environment variables:

```bash
# REQUIRED for production: Set a strong API key
WORKER_API_KEY=your_secure_api_key_here

# Optional: Fallback user ID for unregistered users
SHARED_FALLBACK_USER_ID=a3e88758-83d1-4074-a15f-25be3e0de34e

# Optional: Frontend URL for CORS
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
```

## Deployment Steps

### 1. Update Environment Variables (Railway)

```bash
# On Railway dashboard, add/update these variables:
WORKER_API_KEY=$(openssl rand -base64 32)
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
SHARED_FALLBACK_USER_ID=your-admin-user-id  # Optional
```

### 2. Deploy Updated Code

```bash
# From parentlog directory:
cd parentlog/apps/worker

# Build the worker
pnpm build

# Deploy to Railway (if using Railway CLI)
railway up

# Or commit and push (if auto-deploy is enabled)
git add .
git commit -m "Fix WhatsApp outbound message sending"
git push
```

### 3. Clear Corrupted App-State (If Needed)

If you're experiencing the "no previous op" error, you need to clear the app-state:

**Option A: Via Force Reconnect Endpoint**

```bash
curl -X POST https://groupbioworker-production.up.railway.app/shared/reconnect \
  -H "Authorization: Bearer YOUR_WORKER_API_KEY"
```

This will automatically:
1. Reset reconnect attempts
2. Disconnect existing connection
3. Clear app-state-sync keys
4. Clear auth state (force new QR)
5. Reconnect

**Option B: Via Supabase SQL**

If you need to manually clear app-state without a full reconnect:

```sql
-- Clear app-state-sync keys from system_config
DELETE FROM system_config
WHERE key LIKE 'shared_whatsapp_keys'
  AND value::text LIKE '%app-state-sync-key-%';

-- Trigger a refresh by updating the timestamp
UPDATE system_config
SET updated_at = NOW()
WHERE key = 'shared_whatsapp_status';
```

Then restart the worker or use the Force Reconnect endpoint.

### 4. Verify the Fix

**Test outbound sending:**

```bash
# 1. Send a test message to the WhatsApp number
# From your phone, send: "Test inbound"

# 2. Check Railway logs - you should see:
# - "Cached JID for phone number"
# - "Using cached JID from inbound message"
# - "Signal sessions asserted successfully"
# - "Message sent successfully with server acknowledgment"

# 3. You should receive the confirmation reply on WhatsApp
```

**Check for the fixed issues:**

Look for these positive indicators in the logs:

```
✅ "Using cached JID from inbound message" - JID caching working
✅ "Signal sessions asserted successfully" - Session assertion working
✅ "Message sent successfully with server acknowledgment" - Send succeeded
✅ No more "Send timeout after 30000ms" errors - Timeout fix working
✅ No more "tried remove, but no previous op" - App-state corruption fixed
```

## Testing Checklist

- [ ] Inbound messages are received and cached JIDs are stored
- [ ] Outbound confirmations are sent successfully (blue ticks appear)
- [ ] AI responses are sent successfully without timeout
- [ ] No "tried remove, but no previous op" errors in logs
- [ ] No timeout errors when sending messages
- [ ] Blue tick read receipts are working (messages show as "Read")
- [ ] WORKER_API_KEY is configured (check logs for "WORKER_API_KEY not configured" warning)
- [ ] Connection metrics show successful AI responses sent

## Troubleshooting

### Issue: Still getting timeout errors

**Solution:**
1. Check that dependencies were installed: `cd parentlog && pnpm install`
2. Verify Baileys version: `cat apps/worker/package.json | grep baileys`
   - Should show: `"@whiskeysockets/baileys": "^6.7.8"`
3. Rebuild and redeploy: `pnpm build && railway up`

### Issue: "tried remove, but no previous op"

**Solution:**
1. Use Force Reconnect endpoint to clear app-state
2. This will generate a new QR code - scan it again
3. Connection will rebuild sync state from scratch

### Issue: Messages still not sending

**Check logs for:**
1. "Using cached JID from inbound message" - If not present, send an inbound message first
2. "Session assertion failed" - Check if `rebuildSessionForJid` is being called
3. "WhatsApp not connected" - Check connection status via `/shared/status`

### Issue: Endpoints returning 401 Unauthorized

**Solution:**
Set WORKER_API_KEY environment variable on Railway:

```bash
railway variables set WORKER_API_KEY=$(openssl rand -base64 32)
```

## Files Modified

1. `parentlog/apps/worker/src/lib/shared-whatsapp-connection.ts` - Core fixes
2. `parentlog/apps/worker/src/lib/system-auth-state.ts` - App-state recovery
3. `parentlog/apps/worker/package.json` - Baileys version downgrade
4. `parentlog/apps/worker/.env.example` - Environment documentation

## Technical Details

### Why JID Caching Matters

WhatsApp JIDs can include device identifiers like `447775791814:10@s.whatsapp.net`. When you construct a JID manually as `447775791814@s.whatsapp.net`, you lose the device identifier, which can cause:

- Encryption key mismatches
- Session establishment failures
- Messages being delivered to wrong device

By caching the exact `remoteJid` from inbound messages, we ensure replies go to the correct device with the correct session keys.

### Session Assertion Flow

```
1. Check if cached JID exists → Use it
2. Fallback to jidNormalizedUser construction
3. Call assertSessions([jid], true)
   ├─ Success → Proceed to send
   └─ Failure → Rebuild session:
       ├─ presenceSubscribe(jid)
       ├─ fetchKeysFromServer([jid])
       └─ assertSessions([jid], true) again
4. sendMessage with 90s timeout
5. Await server acknowledgment
```

### App-State Corruption

The "tried remove, but no previous op" error occurs when:
- App-state patches fall out of sync
- The device tries to apply a patch that references a previous operation that doesn't exist
- This breaks encryption key negotiation

**Fix:** Clear all `app-state-sync-key-*` entries, forcing Baileys to rebuild app-state from WhatsApp servers on next connection.

## Rollback Plan

If these changes cause issues:

```bash
# Revert to previous Baileys version
cd parentlog/apps/worker
npm install @whiskeysockets/baileys@7.0.0-rc.5

# Revert code changes
git revert HEAD

# Redeploy
pnpm build && railway up
```

## Next Steps

1. Monitor Railway logs for 24 hours
2. Check connection metrics via `/health` endpoint
3. Verify blue tick delivery on sent messages
4. Test with multiple phone numbers to ensure JID caching works
5. Consider adding retry logic for transient failures

## Support

If you encounter issues:

1. Check Railway logs: `railway logs --tail`
2. Check connection status: `curl https://groupbioworker-production.up.railway.app/health`
3. Review this guide's troubleshooting section
4. Check Baileys GitHub issues for similar problems

---

**Deployed:** 2025-10-13
**Status:** ✅ Ready for production deployment
