# Knowledge Base Expansion Guide

**Adding AI Nanny Capabilities to PocketPoppins**

## Overview

This document explains how to expand PocketPoppins from answering questions about **personal family history** to answering **general parenting questions** using a knowledge base of expert content.

Thanks to the future-proof architecture already implemented, adding the knowledge base is **straightforward** and requires **no changes** to core question-answering logic.

---

## Current Capabilities (MVP)

✅ **Implemented:**
- Answer questions about family's logged events
- "How many doses of ibuprofen this week?"
- "When was Emma's last cold?"
- "What did we log yesterday?"

❌ **Not Yet Implemented:**
- Answer general parenting questions
- "What's the normal sleep pattern for 6-month-olds?"
- "Should I introduce solid foods yet?"
- "How do I handle teething pain?"

---

## Vision: AI Nanny Knowledge Base

### What Parents Will Be Able to Ask

**Medical & Health:**
- "What's a normal temperature for a 3-month-old?"
- "When should I call the doctor about a fever?"
- "What are the signs of dehydration in babies?"

**Development & Milestones:**
- "What milestones should a 6-month-old reach?"
- "When do babies typically start walking?"
- "Is it normal for my toddler to not be talking yet?"

**Sleep:**
- "How much sleep does a 4-month-old need?"
- "What are safe sleep practices?"
- "How do I handle sleep regressions?"

**Nutrition:**
- "When can I introduce peanut butter?"
- "How much milk should a 1-year-old drink?"
- "What foods are choking hazards?"

**Behavior:**
- "How do I handle tantrums?"
- "Is separation anxiety normal at this age?"
- "When should I start potty training?"

---

## Implementation Roadmap

### Phase 1: Infrastructure (COMPLETE ✅)

**Already Implemented:**
1. ✅ `knowledge_base_articles` table created
2. ✅ `KnowledgeBaseSource` class implemented
3. ✅ `DataSourceManager` routes to knowledge base
4. ✅ `QuestionClassifier` detects general_knowledge intent
5. ✅ `QuestionAnswerer` includes knowledge base in prompts
6. ✅ Feature flag `feature_knowledge_base_enabled` exists

**Current Status:** System is ready to accept knowledge base content!

---

### Phase 2: Content Curation (1-2 Weeks)

**Step 1: Source Selection**

Choose authoritative sources:
- **Medical**: NHS, WHO, American Academy of Pediatrics (AAP)
- **Developmental**: CDC Milestones, Zero to Three
- **Sleep**: Safe to Sleep campaign, Sleep Foundation
- **Nutrition**: USDA, First Foods guidelines
- **Behavior**: Positive Parenting resources

**Step 2: Content Extraction**

For each source:
1. Identify key topics (e.g., "fever management", "sleep patterns by age")
2. Extract relevant paragraphs
3. Clean and format for database

**Format Example:**
```sql
INSERT INTO knowledge_base_articles (category, topic, content, source_url, credibility_score) VALUES
  (
    'medical',
    'Fever in Infants',
    'For babies under 3 months, a temperature of 38°C (100.4°F) or higher requires immediate medical attention. For babies 3-6 months, contact your doctor if fever reaches 38.9°C (102°F) or persists more than 24 hours. Always call if your baby seems unusually lethargic or refuses to feed.',
    'https://www.nhs.uk/conditions/baby/health/fever-in-children/',
    0.95
  );
```

**Step 3: Batch Import**

Create migration script:
```sql
-- packages/database/migrations/008_populate_knowledge_base.sql

INSERT INTO knowledge_base_articles (category, topic, content, source_url, credibility_score, metadata) VALUES
  ('medical', 'Fever Management', '...', 'https://...', 0.95, '{"age_range": "0-24 months"}'),
  ('developmental', 'Motor Skills 6 Months', '...', 'https://...', 0.90, '{"age_range": "6 months"}'),
  ('sleep', 'Sleep Patterns 0-12 Months', '...', 'https://...', 0.92, '{"age_range": "0-12 months"}'),
  -- ... 100+ articles
;
```

**Estimated Initial Content**: 100-200 articles covering common questions.

---

### Phase 3: Activation (1 Day)

**Step 1: Enable Feature Flag**

```sql
UPDATE system_config
SET value = 'true', updated_at = NOW()
WHERE key = 'feature_knowledge_base_enabled';
```

**Step 2: Verify Data Sources**

Check logs for:
```
Data source queried successfully
source=knowledge_base chunksRetrieved=3 avgRelevance=0.85
```

**Step 3: Test General Questions**

Send test messages:
- "What's the normal sleep pattern for 6-month-olds?"
- "When can I introduce solid foods?"
- "How do I know if my baby has a fever?"

**Step 4: Monitor Performance**

Query classification stats:
```sql
SELECT
  question_domain,
  requires_expert_knowledge,
  COUNT(*),
  AVG(confidence_score) as avg_confidence
FROM message_classifications
WHERE requires_expert_knowledge = true
  AND classified_at > NOW() - INTERVAL '7 days'
GROUP BY question_domain, requires_expert_knowledge;
```

---

### Phase 4: Optimization (Ongoing)

**A. Semantic Search (Optional Enhancement)**

Currently using keyword matching. For better relevance:

1. **Add Vector Embeddings**:
   ```sql
   ALTER TABLE knowledge_base_articles
   ADD COLUMN embedding VECTOR(1536); -- OpenAI ada-002 dimensions
   ```

2. **Generate Embeddings**:
   ```typescript
   import { OpenAIEmbeddings } from '@langchain/openai';

   const embeddings = new OpenAIEmbeddings();
   for (const article of articles) {
     const vector = await embeddings.embedQuery(article.content);
     await supabase
       .from('knowledge_base_articles')
       .update({ embedding: vector })
       .eq('id', article.id);
   }
   ```

3. **Semantic Query**:
   ```typescript
   // In knowledge-base-source.ts
   const questionEmbedding = await embeddings.embedQuery(context.question);
   const { data } = await this.supabase.rpc('match_articles', {
     query_embedding: questionEmbedding,
     match_threshold: 0.7,
     match_count: 5
   });
   ```

**B. Age-Appropriate Filtering**

Use child profile for context-aware answers:

```typescript
// In question-pipeline.ts
const queryContext = {
  question,
  familyAccountId,
  childAge: calculateAgeInMonths(childProfile.birth_date), // NEW
  // ...
};

// In knowledge-base-source.ts
query = query.where(
  'metadata->>age_range',
  'contains',
  `${context.childAge} months`
);
```

**C. Multi-Language Support**

Store articles in multiple languages:
```sql
ALTER TABLE knowledge_base_articles ADD COLUMN language TEXT DEFAULT 'en';
CREATE INDEX idx_kb_language ON knowledge_base_articles(language);
```

---

## Content Guidelines

### Writing Style

**DO:**
- ✅ Use warm, supportive tone
- ✅ Include specific, actionable advice
- ✅ Cite authoritative sources
- ✅ Acknowledge when to seek professional help
- ✅ Use simple, clear language

**DON'T:**
- ❌ Give medical diagnoses
- ❌ Contradict professional medical advice
- ❌ Use alarmist language
- ❌ Provide outdated information
- ❌ Make parents feel judged

### Content Structure

**Template:**
```
[Direct answer to question]

[Supporting details and context]

[When to take action / seek help]

[Source attribution]
```

**Example:**
```
For babies over 3 months, a fever under 39°C can usually be managed at home.

Keep your baby hydrated with breast milk or formula. Dress them lightly and keep the room comfortably cool. You can give age-appropriate doses of paracetamol or ibuprofen if they seem uncomfortable.

Contact your GP if: fever persists beyond 3 days, your baby seems unusually lethargic, refuses to feed, or has other concerning symptoms.

(Source: NHS Guidelines, 2024)
```

---

## Credibility Scoring

**Scale**: 0.0 - 1.0

**Guidelines:**
- **0.9-1.0**: Government health agencies (NHS, CDC, WHO)
- **0.8-0.9**: Medical associations (AAP, Royal College)
- **0.7-0.8**: University-backed research, peer-reviewed
- **0.6-0.7**: Reputable parenting organizations
- **0.0-0.6**: Personal blogs, anecdotal content

Higher credibility scores are prioritized in search results.

---

## Testing Strategy

### Unit Tests

**Test knowledge base queries:**
```typescript
// apps/worker/src/lib/data-sources/knowledge-base-source.test.ts

describe('KnowledgeBaseSource', () => {
  it('should return relevant articles for sleep questions', async () => {
    const source = new KnowledgeBaseSource();
    const results = await source.query({
      question: "How much sleep does a 6-month-old need?",
      domain: 'sleep',
      requiresExpertKnowledge: true
    });

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].metadata.category).toBe('sleep');
  });
});
```

### Integration Tests

**Test end-to-end Q&A:**
```typescript
describe('Question Answering with Knowledge Base', () => {
  it('should answer general parenting questions', async () => {
    const pipeline = new QuestionPipeline(apiKey, supabaseUrl, serviceKey);

    const answer = await pipeline.process(
      'test_msg_id',
      'What are safe sleep practices for babies?',
      { familyAccountId: 'test_family_id' }
    );

    expect(answer).not.toBeNull();
    expect(answer.sourcesUsed).toContainEqual(
      expect.objectContaining({ type: 'knowledge_article' })
    );
  });
});
```

---

## Monitoring & Analytics

### Track Knowledge Base Usage

```sql
-- How often is KB queried vs. family history?
SELECT
  DATE(classified_at) as date,
  SUM(CASE WHEN requires_expert_knowledge THEN 1 ELSE 0 END) as kb_questions,
  SUM(CASE WHEN requires_personal_data THEN 1 ELSE 0 END) as personal_questions,
  COUNT(*) as total_questions
FROM message_classifications
WHERE classification_type = 'question'
  AND classified_at > NOW() - INTERVAL '30 days'
GROUP BY DATE(classified_at)
ORDER BY date DESC;
```

### Most Queried Topics

```sql
SELECT
  question_domain,
  COUNT(*) as question_count,
  AVG(confidence_score) as avg_confidence
FROM message_classifications
WHERE requires_expert_knowledge = true
  AND classified_at > NOW() - INTERVAL '30 days'
GROUP BY question_domain
ORDER BY question_count DESC;
```

### Identify Content Gaps

```sql
-- Questions with low confidence may indicate missing KB content
SELECT
  mc.question_domain,
  m.content as question,
  mc.confidence_score
FROM message_classifications mc
JOIN messages m ON m.id = mc.message_id
WHERE mc.requires_expert_knowledge = true
  AND mc.confidence_score < 0.6
ORDER BY mc.classified_at DESC
LIMIT 20;
```

---

## Scaling Considerations

### Performance

**Current Setup**: 100-200 articles, keyword search
- Query time: ~100-300ms
- Works well for MVP

**Future Scale**: 1000+ articles
- Consider semantic search (vector embeddings)
- Add Redis caching layer
- Pre-compute popular queries

### Content Management

**Admin UI** (future enhancement):
- Add/edit/delete articles
- Bulk import from CSV
- Version control for articles
- Analytics dashboard

**Content Review Process**:
1. Medical expert reviews health content
2. Parent testers validate tone and clarity
3. Regular updates from authoritative sources

---

## Legal & Compliance

### Medical Disclaimer

**Add to all medical answers:**
> "This information is for educational purposes only and should not replace professional medical advice. Always consult your healthcare provider for medical concerns."

### Data Privacy

- Knowledge base is public domain / licensed content
- No personal information stored in KB
- Family data remains isolated via RLS

### Liability

- Clearly state app is not a medical device
- Terms of service disclaimer
- Content sourced from authoritative bodies

---

## Cost Estimate

### Content Curation

- **Research & Writing**: 1-2 weeks (internal team or freelance)
- **Medical Review**: 3-5 days (consultant pediatrician)
- **Testing**: 1 week (parent focus group)

**Total**: 3-4 weeks of effort

### Ongoing Maintenance

- **Content Updates**: 1 day/month (new guidelines, seasonal topics)
- **Quality Review**: 2 hours/week (monitor low-confidence answers)
- **Expansion**: Add 10-20 articles/month based on user needs

### Infrastructure

- **Supabase Storage**: Negligible (text-only articles)
- **Gemini API Calls**: Existing usage, minimal increase
- **Vector Embeddings** (optional): ~$1-2/month (if semantic search added)

---

## Summary: What You Need to Do

### Minimal Viable Expansion (1-2 Days)

1. ✅ Database schema: **Already done**
2. ✅ Code architecture: **Already done**
3. ⏳ **Write 50-100 articles** (focus on most common questions)
4. ⏳ **INSERT into knowledge_base_articles**
5. ⏳ **SET feature_knowledge_base_enabled = 'true'**
6. ✅ Test and monitor

That's it! The system will automatically:
- Detect general knowledge questions
- Query the knowledge base
- Include KB content in answers
- Track sources for citations

---

## Expected Impact

### User Experience

- **Before**: "Sorry, I don't have information about that"
- **After**: Comprehensive answer with expert citations

### Engagement

- Parents get immediate answers 24/7
- Reduces need to Google (and risk misinformation)
- Builds trust in PocketPoppins as parenting companion

### Competitive Advantage

- Most parenting apps are passive logs
- Active Q&A = unique differentiator
- "Your personal parenting expert"

---

## Future Enhancements (Beyond Knowledge Base)

### Proactive Insights

- "Emma's sleep has improved 20% this week!"
- "You haven't logged meals today - reminder?"

### Personalized Recommendations

- "Based on Emma's age, you might want to start tummy time"
- "Similar families found this helpful..."

### Community Knowledge

- Moderated Q&A from other parents
- "Other parents with 6-month-olds also asked..."

### Multi-Modal

- Image analysis: "Is this rash normal?"
- Voice notes: "Emma said mama!"
- Video milestones: "Does this look like crawling?"

---

## Questions?

For implementation support, see:
- `QUESTION_ANSWERING.md` for current system docs
- `/apps/worker/src/lib/data-sources/` for code
- `knowledge_base_articles` table schema

**The architecture is ready. Just add content!** 🚀
