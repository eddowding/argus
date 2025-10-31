# Question Answering System

**PocketPoppins Intelligent Message Classification & Conversation**

## Overview

The Question Answering System transforms PocketPoppins from a passive logging tool into an intelligent conversational assistant. It automatically:

1. **Classifies** incoming messages as questions or log events
2. **Queries** relevant data sources (family history, knowledge base)
3. **Generates** helpful answers with proper citations
4. **Logs** both questions and answers to the timeline

### Key Features

- 🤖 **AI-Powered Classification**: Uses Gemini AI to understand message intent
- 📚 **Multi-Source Answers**: Combines personal family history with general parenting knowledge
- 🎯 **Context-Aware**: Understands temporal queries ("this week", "yesterday")
- 📝 **Citation Tracking**: Every answer includes sources for transparency
- 🔮 **Future-Proof**: Architecture ready for knowledge base expansion

---

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────┐
│                  WhatsApp Message                        │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
         ┌───────────────────────┐
         │  Message Classifier   │
         │  (Gemini AI)          │
         └───────────┬───────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
  ┌──────────┐            ┌──────────────┐
  │ Question │            │  Log Event   │
  └─────┬────┘            └───────┬──────┘
        │                         │
        ▼                         ▼
┌──────────────────┐      ┌─────────────────┐
│ Data Source      │      │ Tag Analysis    │
│ Manager          │      │ (Existing)      │
└────┬─────────────┘      └─────────────────┘
     │
     ├─► Family Messages Source
     ├─► Knowledge Base Source (future)
     └─► Child Profile Source
     │
     ▼
┌──────────────────┐
│ Question         │
│ Answerer         │
│ (Gemini AI)      │
└────┬─────────────┘
     │
     ▼
┌──────────────────┐
│ WhatsApp Reply   │
│ + Logging        │
└──────────────────┘
```

### Database Schema

**`system_prompts`**: Versioned AI prompts
- Draft/production workflow
- Classifier & answerer prompts
- Allows A/B testing

**`message_classifications`**: Intent classification results
- question vs. log_event
- Intent: factual_recall, general_knowledge, advice_seeking, comparison
- Domain: medical, developmental, behavioral, nutrition, sleep
- Data requirements: personal vs. expert knowledge

**`messages` (extended)**:
- `response_to_message_id`: Links questions to answers
- `is_ai_response`: Flags AI-generated messages
- `answer_metadata`: Stores sources, confidence, model info

**`knowledge_base_articles`**: Future knowledge repository
- Category-based organization
- Credibility scores
- Source URLs for attribution

---

## Usage Examples

### Example 1: Factual Recall (Personal History)

**User**: "How many doses of ibuprofen this week?"

**Classification**:
```json
{
  "classification_type": "question",
  "question_intent": "factual_recall",
  "question_domain": "medical",
  "requires_personal_data": true,
  "requires_expert_knowledge": false,
  "confidence": 0.95
}
```

**Data Sources Queried**:
- ✅ Family Messages (filtered by "this week", keywords: "ibuprofen", "dose")
- ❌ Knowledge Base (not needed)

**Answer**:
> "Based on your logs, you've given 3 doses of ibuprofen this week:
> - Monday 2pm: 5ml
> - Wednesday 7am: 5ml
> - Friday 10pm: 5ml"

**Sources Used**:
- Message ID: msg_123 (relevance: 0.98)
- Message ID: msg_456 (relevance: 0.95)
- Message ID: msg_789 (relevance: 0.92)

---

### Example 2: General Knowledge (Future)

**User**: "What's the normal sleep pattern for 6-month-olds?"

**Classification**:
```json
{
  "classification_type": "question",
  "question_intent": "general_knowledge",
  "question_domain": "sleep",
  "requires_personal_data": false,
  "requires_expert_knowledge": true,
  "confidence": 0.92
}
```

**Data Sources Queried**:
- ❌ Family Messages (not needed)
- ✅ Knowledge Base (category: sleep, age: 6 months)

**Answer** (when knowledge base is populated):
> "At 6 months, most babies sleep 12-15 hours per day, including 2-3 naps. Night sleep is typically 10-12 hours, often with 1-2 night wakings. (Source: NHS Guidelines)"

---

### Example 3: Advice Seeking (Combined Sources)

**User**: "Should I be worried about her fever?"

**Classification**:
```json
{
  "classification_type": "question",
  "question_intent": "advice_seeking",
  "question_domain": "medical",
  "requires_personal_data": true,
  "requires_expert_knowledge": true,
  "confidence": 0.88
}
```

**Data Sources Queried**:
- ✅ Family Messages (recent fever logs)
- ✅ Knowledge Base (fever guidelines - future)

**Answer**:
> "You logged a temperature of 38.2°C yesterday. For babies over 3 months, a fever under 39°C can usually be managed at home with fluids and monitoring. However, if she seems unusually lethargic or the fever persists beyond 3 days, contact your GP. (Based on your logs + NHS guidance)"

---

## Implementation Details

### Message Classification

**File**: `apps/worker/src/lib/message-classifier.ts`

The classifier determines:
1. **Type**: question | log_event | other
2. **Intent**: What kind of question?
3. **Domain**: What topic area?
4. **Data Needs**: Personal history? Expert knowledge?

**Confidence Threshold**: 0.7 (configurable via `CLASSIFIER_CONFIDENCE_THRESHOLD`)

**Low confidence handling**: Questions below threshold are logged but still processed.

---

### Data Source Architecture

**File**: `apps/worker/src/lib/data-sources/`

**Modular Design**:
- Each data source is independent
- Sources declare their own relevance
- Easy to add new sources without modifying existing code

**Current Sources**:
1. **FamilyMessagesSource**: Queries family history
   - Temporal filtering ("this week", "yesterday")
   - Keyword matching
   - Relevance scoring

2. **KnowledgeBaseSource**: General parenting knowledge (future)
   - Disabled by default via feature flag
   - Activates when `feature_knowledge_base_enabled = true`

**Future Sources** (easy to add):
- Medical Guidelines (NHS, WHO, AAP)
- Developmental Milestones Database
- Sleep Training Methods
- Nutrition Guidelines

---

### Question Answering

**File**: `apps/worker/src/lib/question-answerer.ts`

**Answer Generation**:
1. Load data chunks from all sources
2. Build context-aware prompt
3. Call Gemini API
4. Parse structured response
5. Extract citations

**Confidence Threshold**: 0.6 (configurable via `ANSWERER_CONFIDENCE_THRESHOLD`)

**Low confidence handling**: Returns answer with caveat: "I'm not entirely sure, but based on what I found..."

---

## Configuration

### Environment Variables

```bash
# Required (already set)
GOOGLE_AI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Optional tuning
CLASSIFIER_CONFIDENCE_THRESHOLD=0.7    # How confident to classify as question
ANSWERER_CONFIDENCE_THRESHOLD=0.6     # How confident answer must be
MAX_HISTORY_MESSAGES=100              # Max messages to consider per query
```

### Feature Flags (in `system_config` table)

```sql
-- Main toggle
feature_question_answering_enabled = 'true'

-- Knowledge base (future)
feature_knowledge_base_enabled = 'false'
feature_medical_advice_enabled = 'false'
feature_developmental_guidance_enabled = 'false'
```

---

## Testing

### Manual Testing Scenarios

1. **Factual Recall**:
   - "How many times did Emma wake up last night?"
   - "When was her last dose of medicine?"
   - "What did we log yesterday?"

2. **Temporal Queries**:
   - "How many naps this week?"
   - "Show me meals from last Monday"
   - "What happened today?"

3. **Domain-Specific**:
   - Medical: "How often have we given Calpol?"
   - Developmental: "When did she first smile?"
   - Sleep: "What's her usual bedtime?"

4. **Log Events** (should NOT trigger question answering):
   - "Gave 5ml Calpol at 2pm"
   - "First steps today! 🎉"
   - "Temperature 38.2°C"

---

## Monitoring & Debugging

### Logs to Watch

**Classification**:
```
Message classified as question
intent=factual_recall domain=medical confidence=0.95
```

**Data Source Queries**:
```
Data source queried successfully
source=family_messages chunksRetrieved=5 avgRelevance=0.87
```

**Answer Generation**:
```
Answer generated successfully
confidence=0.92 sourcesCount=3 answerLength=145
```

### Database Queries

**Check classification statistics**:
```sql
SELECT
  classification_type,
  question_intent,
  question_domain,
  COUNT(*),
  AVG(confidence_score)
FROM message_classifications
WHERE classified_at > NOW() - INTERVAL '7 days'
GROUP BY classification_type, question_intent, question_domain;
```

**Find low-confidence classifications**:
```sql
SELECT
  mc.*,
  m.content
FROM message_classifications mc
JOIN messages m ON m.id = mc.message_id
WHERE mc.confidence_score < 0.7
ORDER BY mc.classified_at DESC
LIMIT 20;
```

**View Q&A pairs**:
```sql
SELECT
  q.content as question,
  a.content as answer,
  a.answer_metadata->>'confidence' as confidence,
  jsonb_array_length(a.answer_metadata->'sources_used') as sources_count
FROM messages q
JOIN messages a ON a.response_to_message_id = q.id
WHERE a.is_ai_response = true
ORDER BY q.timestamp DESC
LIMIT 10;
```

---

## Troubleshooting

### Issue: Messages classified incorrectly

**Solution**: Review and update classifier prompt

1. Check current prompt:
   ```sql
   SELECT prompt_text FROM system_prompts
   WHERE prompt_type = 'classifier' AND is_active = true;
   ```

2. Create new draft version in admin UI
3. Test with sample messages
4. Activate when satisfied

### Issue: Answers have low confidence

**Causes**:
- Insufficient family history
- Question too vague
- Domain mismatch

**Solutions**:
- Ask user to provide more context
- Suggest specific log events to track
- Tune answerer prompt for better interpretation

### Issue: Knowledge base not being queried

**Check**:
1. Feature flag enabled?
   ```sql
   SELECT value FROM system_config
   WHERE key = 'feature_knowledge_base_enabled';
   ```

2. Articles exist?
   ```sql
   SELECT COUNT(*) FROM knowledge_base_articles WHERE is_active = true;
   ```

3. Logs show skip reason:
   ```
   Knowledge base feature disabled, skipping query
   ```

---

## Performance Considerations

### Latency

- **Classification**: ~500-1000ms (Gemini API call)
- **Data Query**: ~100-300ms (database queries)
- **Answer Generation**: ~1000-2000ms (Gemini API call)
- **Total**: ~2-3 seconds for question answering

### Optimization Strategies

1. **Caching**: Prompts are cached in memory
2. **Async Processing**: Tag analysis happens in background
3. **Relevance Filtering**: Only top-ranked chunks sent to AI
4. **Batch Operations**: Multiple data sources queried in parallel

---

## Future Enhancements

See `KNOWLEDGE_BASE_EXPANSION.md` for detailed roadmap.

### Short Term

- [ ] Child profile context (age-appropriate answers)
- [ ] Multi-child families (track which child question is about)
- [ ] Voice message transcription + answering
- [ ] Image-based questions ("Is this rash normal?")

### Long Term

- [ ] Semantic search (vector embeddings)
- [ ] Proactive insights ("Emma's sleep has improved this week!")
- [ ] Weekly summaries via WhatsApp
- [ ] Export conversations to PDF

---

## API Reference

### QuestionPipeline

```typescript
const pipeline = new QuestionPipeline(
  geminiApiKey: string,
  supabaseUrl: string,
  supabaseServiceKey: string
);

// Process a message
const answer = await pipeline.process(
  messageId: string,
  messageContent: string,
  familyContext: {
    familyAccountId: string,
    childId?: string,
    childProfile?: any
  }
);

// Returns: Answer | null
// null = not a question (log event)
```

### MessageClassifier

```typescript
const classifier = new MessageClassifier(geminiApiKey, supabaseUrl, supabaseKey);

const classification = await classifier.classify(messageContent);
// Returns: QuestionClassification
```

### DataSourceManager

```typescript
const manager = new DataSourceManager();

const results = await manager.queryAll(queryContext);
// Returns: Map<string, DataChunk[]>
```

---

## Support

For issues or questions:
1. Check logs in Railway dashboard
2. Query `message_classifications` table for classification issues
3. Review system_config feature flags
4. See `KNOWLEDGE_BASE_EXPANSION.md` for future capabilities
