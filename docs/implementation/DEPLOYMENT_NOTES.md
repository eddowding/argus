# WhatsApp Answer Sending - Deployment Notes

## Issue Identified
The system generates AI-powered answers to questions and stores them in the database, but they were **not being reliably sent** to WhatsApp users.

## Root Causes
1. **Silent failures** - The `sendMessageAsync` method used fire-and-forget with minimal error handling
2. **No retry logic** - Single timeout or connection issue would cause permanent message loss
3. **No metrics** - No way to track if messages were actually being sent successfully
4. **Poor logging** - Difficult to debug why messages weren't being sent

## Improvements Made

### 1. Enhanced Error Handling
- Added comprehensive try-catch with detailed error logging
- Validation of connection status before attempting to send
- Phone number format validation (E.164 required)
- Clear error messages for debugging

### 2. Retry Logic with Exponential Backoff
- Automatic retries (3 attempts by default)
- Exponential backoff delays: 1s, 2s, 4s
- Waits for connection to be restored during retries
- Continues through retries even if socket is temporarily disconnected

### 3. Metrics Tracking
- Added `aiResponsesSent` counter
- Added `aiResponsesFailed` counter
- Metrics available via connection metrics endpoint
- Helps monitor system health

### 4. Comprehensive Logging
- Log entry when queueing AI answer for send
- Log each send attempt with phone, message length, attempt number
- Success logs with ✅ emoji for easy filtering
- Failure logs with ❌ emoji and full stack traces
- Preview of message content in logs

### 5. Phone Number Validation
- Validates E.164 format before sending
- Rejects invalid formats immediately
- Provides clear error message for debugging

## Code Changes

### File: `apps/worker/src/lib/shared-whatsapp-connection.ts`

#### Metrics (lines 51-52)
```typescript
aiResponsesSent: 0,
aiResponsesFailed: 0
```

#### Enhanced sendMessageAsync (lines 801-885)
- Now accepts `isAIResponse` parameter for tracking
- Implements retry loop with exponential backoff
- Validates connection and phone format
- Logs attempts, successes, and failures comprehensively
- Updates metrics counters

#### Question Pipeline Integration (lines 640-646)
- Added detailed logging before queueing message
- Passes `isAIResponse=true` flag to track as AI response
- Logs answer preview for debugging

## Verification Steps

### Before Deploying
Run the feature flag checker:
```bash
cd apps/worker
pnpm tsx src/scripts/check-feature-flags.ts
```

Expected output:
- ✅ feature_question_answering_enabled: true
- ✅ WhatsApp Status: connected
- ✅ Recent AI responses found in database
- ✅ Messages being classified as questions

### After Deploying

1. **Check logs for successful sends**:
   ```bash
   railway logs | grep "✅ AI response sent"
   ```

2. **Check for failures**:
   ```bash
   railway logs | grep "❌.*AI response"
   ```

3. **Monitor metrics** via the worker's metrics endpoint

4. **Test with real message**:
   - Send a question via WhatsApp (e.g., "How many messages today?")
   - Check Railway logs for:
     - "📤 Queueing AI answer to be sent via WhatsApp"
     - "Attempting to send WhatsApp message"
     - "✅ AI response sent successfully to WhatsApp"
   - Verify you receive the response on WhatsApp

## Deployment Commands

### Build the updated worker
```bash
cd apps/worker
pnpm build
```

### Deploy to Railway
Railway auto-deploys from git, so:
```bash
git add .
git commit -m "fix: improve WhatsApp message sending with retry logic and metrics"
git push
```

### Monitor deployment
```bash
railway logs --follow
```

Look for:
- No errors during startup
- "Question answering pipeline initialized" log message
- Connection status: "connected"

## Troubleshooting

### If messages still don't send after deployment:

1. **Check WhatsApp connection status**:
   ```bash
   pnpm tsx src/scripts/check-feature-flags.ts
   ```

2. **Check logs for connection errors**:
   ```bash
   railway logs | grep -E "(WhatsApp|socket|connection)" | tail -50
   ```

3. **Verify phone numbers are in E.164 format**:
   - Should start with `+` followed by country code and number
   - Example: `+447353797314`

4. **Check rate limiting**:
   - System limits to 60 messages per minute per family
   - Look for "Rate limit exceeded" in logs

5. **Verify GOOGLE_AI_API_KEY is set**:
   ```bash
   railway variables
   ```

## Expected Behavior After Fix

1. User sends a question via WhatsApp (e.g., "How many messages today?")
2. Worker receives message and classifies it as a question
3. Question pipeline generates an AI answer
4. System queues answer for sending with log: "📤 Queueing AI answer"
5. sendMessageAsync attempts to send (up to 3 retries)
6. On success: "✅ AI response sent successfully to WhatsApp"
7. User receives answer on their WhatsApp within seconds
8. Answer is also stored in database for history

## Monitoring Success

Track these metrics over time:
- `aiResponsesSent` - Should increase with each question answered
- `aiResponsesFailed` - Should remain 0 or very low
- Ratio of sent/failed should be > 99%

Check these in logs:
- "✅ AI response sent successfully" messages
- No "❌ CRITICAL: Failed to send message" errors
- No "WhatsApp socket not connected" warnings during send attempts
