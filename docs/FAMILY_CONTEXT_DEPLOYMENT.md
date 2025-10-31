# Family Context System - Deployment Guide

## Quick Summary

You now have a fully automated family context system that:
- ✅ Analyzes ALL messages (excluding AI responses) every hour
- ✅ Builds holistic understanding of each family
- ✅ Tracks version history to see evolution over time
- ✅ Integrates with question answering for personalized responses
- ✅ Provides UI to view context and history

---

## Deployment Steps

### 1. Apply Database Migration

Run this SQL in your Supabase SQL Editor:

```sql
-- Copy/paste from APPLY_TO_SUPABASE.sql
-- OR run these specific migrations:

-- Migration 010: Family Context System
-- (Lines 233-370 in APPLY_TO_SUPABASE.sql)

-- Migration 010b: Update Answerer Prompt
-- (Lines 372-420 in APPLY_TO_SUPABASE.sql)
```

**What this creates:**
- `family_context` column on `family_accounts` (JSONB)
- `family_context_snapshots` table (version history)
- Helper functions: `get_active_families()`, `get_messages_for_context()`
- Feature flags in `system_config`

### 2. Deploy Worker

Push the worker code to Railway (or your deployment platform):

```bash
cd apps/worker
git add .
git commit -m "Add family context system"
git push

# Or deploy directly to Railway
railway up
```

**Verify deployment:**
```bash
# Check worker is running
railway logs -s worker | grep "Hourly family context update job started"
```

### 3. Deploy Web App

Build and deploy the web app:

```bash
# Build completed successfully (already tested)
pnpm build

# Deploy to Vercel
vercel --prod
```

---

## Files Created

### Database
- `packages/database/migrations/010_family_context_system.sql`
- `packages/database/migrations/010b_update_answerer_prompt_with_context.sql`
- Updates to `APPLY_TO_SUPABASE.sql`

### Worker (Backend)
- `apps/worker/src/lib/family-context-generator.ts` - Core context generation service
- Updates to `apps/worker/src/index.ts`:
  - New endpoint: `POST /update-contexts`
  - Hourly setInterval for automatic updates
  - Import and initialization

### Question Answering Integration
- `apps/worker/src/lib/question-answerer.ts` - Added family context support
- `apps/worker/src/lib/question-pipeline.ts` - Loads and passes family context

### UI (Frontend)
- `apps/web/app/dashboard/family-context/page.tsx` - View current context
- `apps/web/app/dashboard/family-context/history/page.tsx` - View version history

### Documentation
- `docs/FAMILY_CONTEXT_SYSTEM.md` - Technical documentation
- `docs/FAMILY_CONTEXT_DEPLOYMENT.md` - This file

---

## How It Works

### Automatic Updates (Every Hour)

1. **Worker startup** - setInterval starts hourly job
2. **Every hour:**
   - Get active families (messages in last 48 hours)
   - For each family:
     - Fetch last 200 messages (or 7 days, whichever is fewer)
     - Exclude AI responses to avoid double-logging Q&A pairs
     - Send to Gemini AI for analysis
     - AI generates flexible JSON context document
     - Save to `family_context` column
     - Create snapshot in `family_context_snapshots`

### Question Answering Integration

1. **User sends question** via WhatsApp
2. **Pipeline processes:**
   - Classify message as question
   - Load family context from database
   - Query personal message history
   - Combine: Family Context + Message History + Child Profile
   - Send to AI with enhanced prompt
   - AI generates personalized answer using all context

### Context Structure

AI determines structure based on family's unique situation. Example:

```json
{
  "family_overview": {
    "parents": ["Parent name(s)"],
    "children": [{"name": "Emma", "age": "3y 2m", "notes": "..."}],
    "household": "Single parent, works full-time"
  },
  "current_focus": [
    {"topic": "...", "status": "...", "details": "..."}
  ],
  "patterns": {
    "what_works": [...],
    "what_doesnt_work": [...],
    "triggers": {...}
  },
  "communication_style": {...},
  "important_info": [...],
  "recent_events": [...]
}
```

---

## Verification

### 1. Check Database

```sql
-- Verify columns added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'family_accounts'
  AND column_name LIKE 'context%';

-- Should show:
-- family_context (jsonb)
-- context_last_updated (timestamp with time zone)
-- context_message_count (integer)

-- Verify snapshots table
SELECT COUNT(*) FROM family_context_snapshots;

-- Verify functions exist
SELECT routine_name FROM information_schema.routines
WHERE routine_name LIKE '%context%';

-- Should show:
-- get_active_families
-- get_messages_for_context
```

### 2. Check Feature Flags

```sql
SELECT * FROM system_config WHERE key LIKE 'family_context%';

-- Should show:
-- feature_family_context_enabled: true
-- family_context_update_interval_hours: 1
-- family_context_message_limit: 200
-- family_context_days_lookback: 7
```

### 3. Test Endpoint

```bash
# Manually trigger context update
curl -X POST https://groupbioworker-production.up.railway.app/update-contexts \
  -H "Authorization: Bearer YOUR_WORKER_API_KEY" \
  -H "Content-Type: application/json"

# Should return:
# {
#   "message": "Context update complete",
#   "total_families": N,
#   "success": N,
#   "errors": 0
# }
```

### 4. Check Logs

```bash
railway logs -s worker | grep "context"

# Should see:
# - "Hourly family context update job started"
# - "Starting scheduled family context update..."
# - "Context update complete: N succeeded, 0 failed"
```

### 5. View UI

1. Visit `/dashboard/family-context`
2. Should show "Building Your Family Context" initially
3. After first update, should show context sections
4. Click "View History" to see version timeline

---

## Configuration

### Adjust Update Frequency

```sql
-- Change from 1 hour to 2 hours
UPDATE system_config
SET value = '2', updated_at = NOW()
WHERE key = 'family_context_update_interval_hours';

-- Restart worker for change to take effect
```

### Adjust Message Analysis Window

```sql
-- Analyze last 300 messages instead of 200
UPDATE system_config
SET value = '300', updated_at = NOW()
WHERE key = 'family_context_message_limit';

-- Look back 14 days instead of 7
UPDATE system_config
SET value = '14', updated_at = NOW()
WHERE key = 'family_context_days_lookback';
```

### Disable Feature

```sql
UPDATE system_config
SET value = 'false', updated_at = NOW()
WHERE key = 'feature_family_context_enabled';

-- Worker will skip context updates automatically
```

---

## Monitoring

### View Active Families

```sql
SELECT * FROM get_active_families(48);
```

### Check Last Updates

```sql
SELECT
  fa.id,
  fa.context_last_updated,
  fa.context_message_count,
  (fa.family_context->>'last_updated')::text as context_timestamp,
  (SELECT COUNT(*) FROM family_context_snapshots WHERE family_account_id = fa.id) as snapshot_count
FROM family_accounts fa
WHERE fa.context_last_updated IS NOT NULL
ORDER BY fa.context_last_updated DESC;
```

### View Snapshot History

```sql
SELECT
  created_at,
  snapshot_reason,
  message_count,
  messages_analyzed_from,
  messages_analyzed_to,
  (context_data->>'last_updated')::text as context_updated
FROM family_context_snapshots
WHERE family_account_id = 'YOUR_FAMILY_ID'
ORDER BY created_at DESC
LIMIT 10;
```

---

## Troubleshooting

### No context being generated

1. **Check GEMINI_API_KEY is set in worker**
   ```bash
   railway variables -s worker | grep GEMINI
   ```

2. **Check feature flag is enabled**
   ```sql
   SELECT * FROM system_config WHERE key = 'feature_family_context_enabled';
   ```

3. **Check families have recent messages**
   ```sql
   SELECT * FROM get_active_families(48);
   ```

4. **Check worker logs**
   ```bash
   railway logs -s worker --tail
   ```

### Context is empty or low quality

1. **Check message count**
   - Need minimum ~20-50 messages for meaningful context
   - Query: `SELECT COUNT(*) FROM messages WHERE family_account_id = 'XXX'`

2. **Increase analysis window**
   ```sql
   UPDATE system_config SET value = '300' WHERE key = 'family_context_message_limit';
   UPDATE system_config SET value = '14' WHERE key = 'family_context_days_lookback';
   ```

3. **Manually trigger update**
   ```bash
   curl -X POST https://your-worker.railway.app/update-contexts \
     -H "Authorization: Bearer API_KEY"
   ```

### AI answers not using context

1. **Check context exists**
   ```sql
   SELECT family_context FROM family_accounts WHERE id = 'XXX';
   ```

2. **Check answerer prompt has {{FAMILY_CONTEXT}}**
   ```sql
   SELECT prompt_text FROM system_prompts
   WHERE prompt_type = 'answerer' AND is_active = true;
   ```

3. **Check worker logs for "Loading family context"**

---

## Next Steps

1. ✅ **Deploy to production** (apply migration → deploy worker → deploy web)
2. ✅ **Monitor first context generation** (check logs after 1 hour)
3. ✅ **View UI** at `/dashboard/family-context`
4. ✅ **Test Q&A** - Ask a question and verify response uses family context
5. ✅ **Iterate on AI prompt** if needed (update in `family-context-generator.ts`)

---

## Future Enhancements

- Manual context editing UI
- Context diff visualization (show changes between versions)
- Per-child context in addition to family-level
- Confidence scoring for context quality
- Context search (find specific topics)
- On-demand updates (trigger after N new messages instead of hourly)
