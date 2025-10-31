# Gemini AI Tagging Migration Instructions

## Step 1: Apply Database Migration

Go to your Supabase dashboard → SQL Editor → New Query

Paste and run the contents of `packages/database/src/migration-gemini-tags.sql`

This will:
- Create the `message_tags` table for canonical tag taxonomy
- Add `confidence_score` and `llm_model` columns to `message_analysis`
- Create necessary indexes and RLS policies
- Seed 15 initial tags for parenting content

## Step 2: Add Google AI API Key to Railway

Go to your Railway dashboard for the worker service and add:

```
GOOGLE_AI_API_KEY=AIzaSyDmuuGwJCxUtgvQONLEaSeFw20hiVPDi80
```

## Step 3: Redeploy Worker

After adding the environment variable, redeploy the worker service on Railway.

## Step 4: Test

Send a test WhatsApp message like:
"Emma just said her first word! She said 'mama' 🥰"

Check the `message_analysis` table in Supabase - you should see:
- `classification`: `["milestone", "happy", "achievement"]`
- `sentiment`: `{"label": "positive", "score": 0.95}`
- `confidence_score`: ~0.98
- `llm_model`: `"gemini-2.0-flash-exp"`

## Verification

Query to check if everything is working:

```sql
SELECT
  m.content,
  ma.classification,
  ma.sentiment,
  ma.confidence_score,
  ma.llm_model
FROM messages m
LEFT JOIN message_analysis ma ON m.id = ma.message_id
WHERE ma.llm_model = 'gemini-2.0-flash-exp'
ORDER BY m.timestamp DESC
LIMIT 10;
```

## Cost Monitoring

Monitor your Gemini API usage:
- Current rate: ~$0.035 per 1,000 messages
- Free tier: 15 requests per minute
- Each message = 1 request

Check Google AI Studio for usage metrics.
