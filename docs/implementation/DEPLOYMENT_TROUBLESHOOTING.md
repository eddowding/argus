# WhatsApp Worker Deployment & Troubleshooting Guide

## Problem: Message Loss During Deployments

### What Was Happening (Oct 8, 2025 incident)

**Timeline:**
1. ✅ Worker ran happily with active WhatsApp connection for days
2. 🔨 Developer pushed code changes at 10:09 AM
3. 🚀 Railway detected git push and automatically deployed
4. ⚠️  Railway sent **SIGTERM** to running worker process
5. 💾 Worker disconnected WhatsApp and saved credentials
6. 🔄 Worker restarted but credentials had expired
7. ❌ Worker entered `qr_pending` state (needed QR scan)
8. 📱 Users sent verification codes at 10:52 & 11:07 AM
9. ❌ **Messages were lost** - worker wasn't connected to receive them
10. 📊 Admin dashboard showed no messages (because they never arrived)

### Root Cause Analysis

**Why credentials expired:**
- WhatsApp Web uses Signal Protocol for E2E encryption
- Each session has encryption keys with expiry timestamps
- Baileys saves these keys to database during shutdown
- But if too much time passes OR session wasn't properly saved, keys become stale
- Reconnection fails and requires new QR scan

**Why messages were lost:**
- WhatsApp Web doesn't queue messages like email
- Messages are delivered in real-time via WebSocket
- If worker isn't connected when message arrives, it's gone forever
- No retry mechanism exists in WhatsApp Web API

## Solution: Graceful Deployment with Auto-Reconnection

### How It Works Now

**1. Pre-Shutdown Phase (SIGTERM Handler)**
```
Railway sends SIGTERM → Worker receives signal
↓
Worker checks current connection status
↓
If status = "connected":
  - Save flag: shared_connection_was_active = true
  - Save all auth state to database (credentials, keys, session)
  - Log: "✅ Marked connection as active - will auto-reconnect"
↓
Gracefully disconnect WhatsApp socket
↓
Close HTTP server
↓
Process exits cleanly (within 30s grace period)
```

**2. Post-Restart Phase (Startup)**
```
Railway starts new worker process
↓
Worker checks: shared_connection_was_active flag
↓
If flag = true:
  - Log: "🔄 Connection was active before shutdown"
  - Load saved credentials from database
  - Attempt automatic reconnection

  SUCCESS:
    - WhatsApp reconnects without QR scan
    - Clear flag: shared_connection_was_active = false
    - Log: "🎉 Auto-reconnection successful!"
    - Resume message processing

  FAILURE:
    - Log: "⚠️ Auto-reconnect failed"
    - Log reason (expired session, network error, etc.)
    - Enter qr_pending state
    - Require manual QR scan
```

### Additional Safety Features

**Degradation Detection (runs every 30 seconds):**
- Monitors time since last message received
- If connected BUT no messages for 30+ minutes:
  - Log warning with metrics
  - Automatically trigger reconnection
  - Prevents silent failures from session expiry

**Health Endpoint Enhancement:**
- Added `isDegraded` boolean flag
- Added `degradedReason` with explanation
- Shows clear status: connected, disconnected, qr_pending, or degraded

## Who Sends SIGTERM?

### Railway Platform (Your Case)

**Railway's Container Orchestration:**
1. Railway runs your worker in a Docker-like container
2. When you `git push`, Railway's build system:
   - Detects changes on `main` branch
   - Triggers new build from Dockerfile/buildpack
   - Creates new container image
   - Prepares to swap old container with new one

3. **Before killing old container:**
   - Railway sends `SIGTERM` to process PID 1 in container
   - Gives process **30 seconds** to shut down gracefully
   - This is Docker/Kubernetes standard behavior

4. **If process doesn't exit within 30 seconds:**
   - Railway sends `SIGKILL` (force kill)
   - Process terminates immediately
   - No cleanup possible

**Why This Matters:**
- `SIGTERM` = "please shut down gracefully" (catchable)
- `SIGKILL` = "die immediately" (not catchable)
- We have 30 seconds to save state before `SIGKILL`
- Our handler completes in ~2-3 seconds (safe margin)

### Other Systems That Send SIGTERM

**Docker:**
```bash
docker stop <container>  # Sends SIGTERM, waits 10s, then SIGKILL
docker-compose down      # Same behavior
```

**Kubernetes:**
```yaml
terminationGracePeriodSeconds: 30  # Time allowed for graceful shutdown
```

**Heroku:**
- Sends SIGTERM before dyno restart
- 30 second grace period
- Similar to Railway

**PM2 (process manager):**
```bash
pm2 stop app    # Sends SIGTERM
pm2 restart app # Sends SIGTERM then starts new process
```

**Systemd (Linux service manager):**
```bash
systemctl stop myservice     # Sends SIGTERM
systemctl restart myservice  # SIGTERM then start
```

**Manual testing:**
```bash
kill -TERM <PID>   # Send SIGTERM to process
kill -KILL <PID>   # Send SIGKILL (don't use, for reference only)
```

## How to Test SIGTERM Handler Locally

**Option 1: Send signal manually**
```bash
# Terminal 1: Start worker
cd apps/worker
pnpm dev

# Terminal 2: Find process ID
ps aux | grep "node.*worker"
# Look for the main process PID

# Send SIGTERM
kill -TERM <PID>

# Watch Terminal 1 for shutdown logs:
# "⚠️  Received SIGTERM - Railway is restarting"
# "✅ Marked connection as active"
# "✅ WhatsApp connection state saved"
```

**Option 2: Use Docker (most realistic)**
```bash
# Build worker
cd apps/worker
docker build -t parentlog-worker .

# Run worker
docker run --name test-worker parentlog-worker

# In another terminal, stop gracefully
docker stop test-worker

# View logs
docker logs test-worker

# Look for SIGTERM handling messages
```

**Option 3: Simulate Railway deployment**
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Link to your project
railway link

# Deploy to staging
railway up --environment staging

# Watch logs
railway logs --tail

# You'll see SIGTERM logs during deployment
```

## Monitoring Deployment Success

**After each deployment, check:**

### 1. Immediate Health Check (within 5 seconds)
```bash
curl https://groupbioworker-production.up.railway.app/health | jq .
```

**Expected responses:**

**✅ Success (auto-reconnect worked):**
```json
{
  "shared_connection": "connected",
  "connection_metrics": {
    "messagesProcessed": 123,  # Should be non-zero
    "lastConnectTime": 1759926112,  # Recent timestamp
    "isDegraded": false
  }
}
```

**⚠️ Needs QR Scan (auto-reconnect failed):**
```json
{
  "shared_connection": "qr_pending",
  "connection_metrics": {
    "messagesProcessed": 0,
    "lastConnectTime": null
  }
}
```

**🔄 Still Connecting (wait a moment):**
```json
{
  "shared_connection": "connecting",
  "connection_metrics": {
    "isConnecting": true
  }
}
```

### 2. Review Railway Logs
```bash
railway logs --tail
```

**Look for success indicators:**
```
[INFO] ⚠️  Received SIGTERM - Railway is restarting worker
[INFO] 📦 Preserving WhatsApp connection state...
[INFO] Current connection status before shutdown: connected
[INFO] ✅ Marked connection as active - will auto-reconnect
[INFO] ✅ WhatsApp connection state saved successfully
[INFO] ✅ Server closed gracefully - ready for restart
...
[INFO] Initializing shared WhatsApp connection for PocketPoppins...
[INFO] 🔄 Connection was active before shutdown - will attempt auto-reconnect
[INFO] Shared auth state loaded from database successfully
[INFO] Found existing credentials, attempting to reconnect to existing session
[INFO] ✅ Shared WhatsApp connection initialized and connected successfully
[INFO] 🎉 Auto-reconnection successful after deployment!
```

**OR warning indicators:**
```
[WARN] ⚠️  Connection was active before deployment but failed to auto-reconnect
[WARN] This may require manual QR scan via /shared/qr endpoint
[ERROR] Failed to create shared WhatsApp connection: ...
```

### 3. Send Test Message
```bash
# Send WhatsApp message from verified number to +44 7353 797314

# Wait 2 seconds

# Check health again
curl https://groupbioworker-production.up.railway.app/health | \
  jq '.connection_metrics.messagesProcessed'

# Should increment by 1
```

### 4. Verify Admin Dashboard
```bash
# Visit your web app
https://your-app.vercel.app/admin/messages

# Recent message should appear
# Check timestamp matches your test
```

## Troubleshooting

### Deployment Succeeded But No Auto-Reconnect

**Possible causes:**

**1. Session expired (most common after 14+ days idle)**
```bash
# Symptoms:
# - "connection.update" log shows error
# - Status stuck in "qr_pending"
# - Logs mention "401" or "session_expired"

# Solution:
curl https://groupbioworker-production.up.railway.app/shared/qr
# Scan new QR code

# Prevention:
# - Send test message every few days
# - Keep worker active
# - Consider shorter session timeout
```

**2. Network issues during reconnection**
```bash
# Symptoms:
# - "ETIMEDOUT" or "ECONNREFUSED" in logs
# - Railway unable to reach WhatsApp servers
# - Connection attempts timeout

# Solution:
# Wait 1 minute, try force reconnect:
curl -X POST https://groupbioworker-production.up.railway.app/shared/reconnect

# If persistent, check Railway status page
```

**3. Database save failed**
```bash
# Symptoms:
# - Logs show "Failed to persist connection status"
# - Auth state not found on restart
# - "system_config" table errors

# Solution:
# Check Supabase logs:
# Settings → Logs → Database

# Verify table exists:
SELECT * FROM system_config WHERE key LIKE '%whatsapp%';

# Manual reconnect:
curl -X POST https://groupbioworker-production.up.railway.app/shared/reconnect
```

**4. Too many devices connected**
```bash
# Symptoms:
# - Error: "device_removed"
# - Error: "conflict"
# - Status code 440 in logs

# Solution:
# Open WhatsApp on your phone
# Settings → Linked Devices
# Remove old/unknown devices
# Max 4 linked devices allowed

# Then scan new QR:
curl https://groupbioworker-production.up.railway.app/shared/qr
```

### Messages Still Being Lost

**If messages are lost despite deployment fix:**

**1. Check actual connection status:**
```bash
curl https://groupbioworker-production.up.railway.app/shared/status

# Should return: {"status":"connected"}
# If not, check health endpoint for details
```

**2. Review message processing metrics:**
```bash
curl https://groupbioworker-production.up.railway.app/health | \
  jq '.connection_metrics | {
    messagesProcessed,
    messagesFailed,
    lastMessageAgoMinutes,
    isDegraded,
    degradedReason
  }'

# Look for:
# - messagesProcessed: should be increasing
# - isDegraded: should be false
# - lastMessageAgoMinutes: should be < 30
```

**3. Check degradation flag:**
```bash
# If isDegraded: true, connection is stale
# Auto-reconnect should trigger within 30 seconds
# Watch logs for:
# "Connection appears degraded - triggering automatic reconnection"
```

**4. Verify sender's number is registered:**
```bash
# Query Supabase:
SELECT * FROM family_members
WHERE whatsapp_phone = '+447974823052';

# Should return a row
# If not, user hasn't completed signup
```

**5. Check rate limiting:**
```bash
# Symptoms in logs:
# "Rate limit exceeded"
# "Remaining points: 0"

# Max: 60 messages per minute per family
# Sender receives warning message if exceeded
# Wait 1 minute and retry
```

**6. Verify phone number format:**
```bash
# Must be in E.164 format: +447775791814
# Not: 07775791814 or 447775791814

# Check verification_codes table:
SELECT phone, code, verified_at
FROM verification_codes
WHERE phone LIKE '%7974823052%';

# Phone format must match exactly
```

## Best Practices

### When to Deploy

**✅ Safe times:**
- Late night (low traffic)
- After announcing maintenance window
- When you can monitor immediately after
- During testing/development

**❌ Avoid:**
- During active user signup flows
- When verification codes are being sent
- Peak message processing times (check metrics first)
- If you can't monitor for 5 minutes after

### Pre-Deployment Checklist

```bash
# 1. Check current status
curl https://groupbioworker-production.up.railway.app/health | \
  jq '{status: .shared_connection, messages: .connection_metrics.messagesProcessed}'

# Should show: "status": "connected"

# 2. Note current message count (for comparison after deploy)
echo "Current messages processed: <number>"

# 3. Warn active users (if critical)
# Send announcement or schedule maintenance

# 4. Have QR code scanner ready
# Just in case auto-reconnect fails

# 5. Check Railway deployment status
railway status
```

### Post-Deployment Checklist

```bash
# 1. ✅ Health check shows "connected" within 30 seconds
curl https://groupbioworker-production.up.railway.app/health | \
  jq .shared_connection

# 2. ✅ Logs show success message
railway logs | grep "Auto-reconnection successful"

# 3. ✅ Send test message and verify
# Send from verified WhatsApp number
# Check admin dashboard

# 4. ✅ Verify message count increased
curl https://groupbioworker-production.up.railway.app/health | \
  jq .connection_metrics.messagesProcessed

# 5. ✅ Monitor for 5 minutes
# Watch for any errors or degradation
railway logs --tail
```

## Future Improvements

**Potential enhancements:**

### 1. Pre-deployment Health Check in CI/CD
```yaml
# GitHub Actions workflow:
- name: Check Worker Health
  run: |
    STATUS=$(curl -s $WORKER_URL/health | jq -r .shared_connection)
    if [ "$STATUS" != "connected" ]; then
      echo "Worker not healthy, blocking deployment"
      exit 1
    fi
```

### 2. Blue-Green Deployment
- Run two workers, only one connects at a time
- Swap connection during deployment
- Requires leader election mechanism
- Zero message loss guaranteed

### 3. Message Queue During Deployment
- Temporary Redis queue for messages during restart
- Replay queued messages after reconnection
- Requires architectural changes
- More complex but bulletproof

### 4. Monitoring Alerts
```javascript
// PagerDuty/Slack integration:
if (autoReconnectFailed) {
  await notifyOps({
    severity: 'warning',
    message: 'WhatsApp worker failed auto-reconnect',
    action: 'Scan QR code at /shared/qr'
  })
}
```

### 5. Session Refresh Mechanism
- Proactively refresh session before expiry
- Reduce need for QR scans
- Requires research into Baileys session lifecycle

## References

- **Railway SIGTERM**: https://docs.railway.app/deploy/deployments#graceful-shutdown
- **Docker Signals**: https://docs.docker.com/engine/reference/commandline/stop/
- **Node.js Signals**: https://nodejs.org/api/process.html#signal-events
- **Baileys (WhatsApp API)**: https://github.com/WhiskeySockets/Baileys
- **Signal Protocol**: https://signal.org/docs/
- **E2E Encryption in WhatsApp**: https://www.whatsapp.com/security/
