# Vector Embeddings for Semantic Search

## Overview

The system now uses **vector embeddings** powered by Gemini's `text-embedding-004` model to enable semantic search across family messages. This replaces brittle keyword matching with intelligent understanding of meaning and context.

## What Changed

### **Before (Keyword Matching):**
- "what can we do on 12 nov?" → ❌ No keywords → Missed film schedule
- Only matched exact words or synonyms
- Failed on dates, paraphrases, concepts

### **After (Semantic Search):**
- "what can we do on 12 nov?" → ✅ Semantically matches "Penguin Lessons, Wednesday 12 November"
- Understands:
  - Different phrasings ("activities" vs "things to do")
  - Dates ("12 nov" = "November 12th")
  - Synonyms ("movie" = "film")
  - Concepts ("sick" = "fever", "cough")

## Architecture

```
┌──────────────┐
│   Message    │
│   Received   │
└──────┬───────┘
       │
       ▼
┌──────────────────┐
│ Generate         │
│ Embedding        │ ← Gemini text-embedding-004
│ (768 dimensions) │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Store in         │
│ PostgreSQL       │ ← pgvector extension
│ with vector      │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Question Asked   │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Generate Query   │
│ Embedding        │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Vector Similarity│ ← Cosine similarity
│ Search (RPC)     │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ Return Top 150   │
│ Matches to AI    │
└──────────────────┘
```

## Database Schema

### New Column
```sql
ALTER TABLE messages
ADD COLUMN embedding vector(768);
```

### Index for Fast Search
```sql
CREATE INDEX messages_embedding_idx
ON messages USING ivfflat (embedding vector_cosine_ops);
```

### Search Function
```sql
CREATE FUNCTION match_messages(
  query_embedding vector(768),
  p_family_account_id uuid,
  p_match_threshold float DEFAULT 0.5,
  p_match_count int DEFAULT 50,
  p_current_message_id text DEFAULT NULL
)
RETURNS TABLE (...)
```

## Implementation Details

### 1. Embedding Generation
**Location:** `apps/worker/src/lib/embedding-service.ts`

- Uses Gemini `text-embedding-004` model
- 768 dimensions (free tier)
- Handles text up to 10,000 characters
- Rate-limited with 50ms delay between requests

### 2. Message Storage
**Location:** `apps/worker/src/lib/shared-whatsapp-connection.ts`

- Generates embedding when storing each message
- Non-blocking (failures don't prevent message storage)
- Stored as JSON array in `embedding` column

### 3. Semantic Search
**Location:** `apps/worker/src/lib/data-sources/family-messages-source.ts`

- Uses vector search when embeddings available
- Falls back to keyword matching if not
- Returns top 150 semantically similar messages
- Minimum similarity threshold: 0.5 (50%)

### 4. Child Profile Integration
**Location:** `apps/worker/src/lib/shared-whatsapp-connection.ts`

- Fetches child profile from `child_profiles` table
- Passes to question pipeline for personalized answers
- AI now knows child's name, age, and details

## Setup Instructions

### 1. Apply Database Migration

```bash
# Via Supabase dashboard SQL Editor
cat packages/database/migrations/012_add_vector_embeddings.sql

# Or via psql
psql $DATABASE_URL -f packages/database/migrations/012_add_vector_embeddings.sql
```

### 2. Backfill Existing Messages

```bash
# Navigate to worker directory
cd apps/worker

# Run backfill script
pnpm tsx src/scripts/backfill-embeddings.ts

# With custom settings
BACKFILL_BATCH_SIZE=100 BACKFILL_LIMIT=5000 pnpm tsx src/scripts/backfill-embeddings.ts
```

### 3. Verify Setup

```sql
-- Check if extension is enabled
SELECT * FROM pg_extension WHERE extname = 'vector';

-- Check embedding coverage
SELECT
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) as with_embedding,
  COUNT(*) FILTER (WHERE embedding IS NULL) as without_embedding,
  COUNT(*) as total
FROM messages
WHERE content IS NOT NULL AND is_ai_response = false;

-- Test vector search
SELECT * FROM match_messages(
  (SELECT embedding FROM messages WHERE embedding IS NOT NULL LIMIT 1),
  'your-family-account-id'::uuid,
  0.5,
  10
);
```

## Cost & Performance

| Metric | Value |
|--------|-------|
| **Embedding Model** | `text-embedding-004` (Gemini) |
| **API Cost** | **FREE** (Google AI) |
| **Dimensions** | 768 |
| **Storage per Message** | ~3KB (768 floats × 4 bytes) |
| **Query Speed** | ~10-50ms with index |
| **Generation Speed** | ~100-200ms per message |

## Use Cases Now Solved

✅ **Temporal Questions**
- "what can we do on 12 nov?" → Finds "Penguin Lessons, Wednesday 12 November"
- "when is the fair?" → Finds "Hampshire Fair, 1 October 2025"

✅ **Paraphrase Matching**
- "activities for tomorrow" = "things to do tomorrow" = "plans for tomorrow"

✅ **Concept Understanding**
- "is she sick?" → Matches "fever", "cough", "unwell"

✅ **Multilingual Context**
- Understands relationships between concepts across phrasings

✅ **Child Profile Awareness**
- AI knows child's name (Aurora), age (2 years), birth date
- Gives age-appropriate answers

## Troubleshooting

### Embeddings Not Being Generated

**Check environment variable:**
```bash
echo $GOOGLE_AI_API_KEY
```

**Check logs:**
```bash
# Worker logs should show
grep "Embedding service initialized" logs/worker.log
```

### Vector Search Not Working

**Verify pgvector extension:**
```sql
SELECT * FROM pg_extension WHERE extname = 'vector';
```

**Check function exists:**
```sql
SELECT proname FROM pg_proc WHERE proname = 'match_messages';
```

### Poor Search Results

**Adjust similarity threshold:**
```typescript
// In family-messages-source.ts
p_match_threshold: 0.3  // Lower = more permissive (default: 0.5)
```

**Increase result count:**
```typescript
this.maxMessages = 200  // Return more matches (default: 150)
```

## Monitoring

### Check Embedding Coverage
```sql
SELECT
  DATE(created_at) as date,
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) as embedded,
  COUNT(*) as total,
  ROUND(100.0 * COUNT(*) FILTER (WHERE embedding IS NOT NULL) / COUNT(*), 1) as coverage_pct
FROM messages
WHERE content IS NOT NULL
GROUP BY DATE(created_at)
ORDER BY date DESC
LIMIT 30;
```

### Search Quality Metrics
```sql
-- Average similarity scores for recent queries
SELECT
  AVG(similarity) as avg_similarity,
  MIN(similarity) as min_similarity,
  MAX(similarity) as max_similarity
FROM match_messages(
  (SELECT embedding FROM messages WHERE embedding IS NOT NULL LIMIT 1),
  'family-account-id'::uuid,
  0.0,  -- No threshold for analysis
  1000
);
```

## Future Enhancements

1. **Batch Embedding Generation** - Process multiple messages simultaneously
2. **Embedding Cache** - Cache common question embeddings
3. **Multi-Query Expansion** - Generate multiple search variations
4. **Hybrid Search** - Combine vector + keyword + metadata filtering
5. **Fine-tuning** - Custom embedding model for parenting domain
6. **Compression** - Reduce dimensions (768 → 384) for storage savings

## References

- [Supabase pgvector Guide](https://supabase.com/docs/guides/ai/vector-columns)
- [Gemini Embeddings API](https://ai.google.dev/docs/embeddings_guide)
- [pgvector GitHub](https://github.com/pgvector/pgvector)
