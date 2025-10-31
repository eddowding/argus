# Family Context System

Automated context tracking for personalized AI responses in PocketPoppins.

## Overview

The Family Context System automatically builds and maintains a holistic understanding of each family by analyzing their message history. This context is used to provide highly personalized parenting advice that accounts for:

- Family composition and dynamics
- Communication patterns and style
- What strategies work/don't work for this family
- Current challenges and focus areas
- Important information (medical, developmental, etc.)
- Recent significant events

## Architecture

### Storage Layer

**family_accounts table:**
- `family_context` (JSONB) - Current context document
- `context_last_updated` (TIMESTAMPTZ) - When context was last regenerated
- `context_message_count` (INTEGER) - Number of messages analyzed

**family_context_snapshots table:**
- Version history of context changes
- Tracks when, why, and how many messages analyzed
- Enables seeing how understanding evolves over time

### Processing Layer

**FamilyContextGenerator Service** (`apps/worker/src/lib/family-context-generator.ts`)
- Fetches recent messages (excludes AI responses to avoid double-logging)
- Analyzes messages with Gemini AI
- Generates/updates flexible JSONB context document
- Saves snapshots for version history

### Update Strategy

**Hourly automated updates:**
- setInterval runs every hour in worker process
- HTTP endpoint `/update-contexts` for manual/external triggering
- Only processes "active" families (messages in last 48 hours)
- Feature flag: `feature_family_context_enabled`

### AI Integration

**Question Answering:**
- Family context loaded during question answering pipeline
- Passed to AI prompt as `{{FAMILY_CONTEXT}}`
- Prioritized alongside recent message history
- Enables personalized, context-aware responses

## Context Structure

Flexible JSON structure (AI-determined, adapts per family):

```json
{
  "family_overview": {
    "parents": ["Sarah"],
    "children": [
      {"name": "Emma", "age": "3y 2m", "notes": "..."},
      {"name": "Jake", "age": "18m", "notes": "..."}
    ],
    "household": "..."
  },
  "current_focus": [
    {
      "topic": "...",
      "status": "...",
      "details": "..."
    }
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

## Database Functions

### `get_active_families(hours_lookback)`
Returns families with messages in the last N hours (default 48).

### `get_messages_for_context(family_id, limit, days_lookback)`
Gets messages for context generation, excluding AI responses to avoid double-logging Q&A pairs.

## API Endpoints

### POST `/update-contexts`
Manually trigger context update for all active families.

**Authentication:** Requires `WORKER_API_KEY` in header

**Response:**
```json
{
  "message": "Context update complete",
  "total_families": 5,
  "success": 4,
  "errors": 1
}
```

## UI Pages

### `/dashboard/family-context`
View current family context document.

### `/dashboard/family-context/history`
View version history and evolution over time.

## Configuration

**Environment Variables:**
- `GEMINI_API_KEY` - Required for context generation
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key for database access

**Feature Flags (system_config table):**
- `feature_family_context_enabled` - Enable/disable system (default: true)
- `family_context_update_interval_hours` - Update frequency (default: 1)
- `family_context_message_limit` - Max messages to analyze (default: 200)
- `family_context_days_lookback` - How far back to analyze (default: 7)

## Deployment

### 1. Apply Database Migration

Run in Supabase SQL Editor:
```bash
# Apply the migration
# Run APPLY_TO_SUPABASE.sql (includes migration 010 + 010b)
```

Or copy/paste from:
- `packages/database/migrations/010_family_context_system.sql`
- `packages/database/migrations/010b_update_answerer_prompt_with_context.sql`

### 2. Deploy Worker

The worker automatically starts hourly context updates on startup if `GEMINI_API_KEY` is set.

### 3. Verify

**Check feature flag:**
```sql
SELECT * FROM system_config WHERE key LIKE 'family_context%';
```

**Test manual update:**
```bash
curl -X POST https://your-worker.railway.app/update-contexts \
  -H "Authorization: Bearer YOUR_WORKER_API_KEY"
```

**View logs:**
```bash
railway logs -s worker
```

## Monitoring

**Check context generation:**
```sql
-- See active families
SELECT * FROM get_active_families(48);

-- Check recent context updates
SELECT
  fa.id,
  fa.context_last_updated,
  fa.context_message_count,
  (SELECT COUNT(*) FROM family_context_snapshots WHERE family_account_id = fa.id) as snapshot_count
FROM family_accounts fa
WHERE fa.context_last_updated IS NOT NULL
ORDER BY fa.context_last_updated DESC;

-- View snapshot history for a family
SELECT
  created_at,
  snapshot_reason,
  message_count,
  messages_analyzed_from,
  messages_analyzed_to
FROM family_context_snapshots
WHERE family_account_id = 'YOUR_FAMILY_ID'
ORDER BY created_at DESC
LIMIT 10;
```

## Troubleshooting

**Context not updating:**
1. Check `feature_family_context_enabled` is 'true'
2. Verify `GEMINI_API_KEY` is set in worker environment
3. Check worker logs for errors
4. Verify family has messages in last 48 hours

**Empty context:**
- Context only builds for families with sufficient message history
- Minimum ~20-50 messages recommended for meaningful context
- Check `get_messages_for_context()` returns messages

**Low quality context:**
- Tune AI prompt in `family-context-generator.ts`
- Increase `family_context_message_limit` for more history
- Increase `family_context_days_lookback` for longer time window

## Future Enhancements

- [ ] On-demand context refresh (trigger after N new messages)
- [ ] Manual context editing by parents
- [ ] Context diff visualization (show what changed between versions)
- [ ] Context quality scoring
- [ ] Per-child context in addition to family-level
- [ ] Context search (find when specific topic was discussed)
