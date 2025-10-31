# AI Nanny Mode

**Professional Childcare Assistant with Medical Source Verification**

## Overview

PocketPoppins has been enhanced with an AI Nanny mode that transforms the question-answering system into a professional childcare assistant. The system now acts as if it has received professional training equivalent to a Norland-trained nanny, with comprehensive first aid certification and access to trusted medical sources.

### Key Features

- 🎓 **Professional Training Context**: Responds with the expertise and demeanor of a professionally-trained nanny
- 🏥 **Trusted Medical Sources**: References NHS, Mayo Clinic, and AAP for health-related questions
- 🔍 **Web Search Integration**: Automatically identifies medical questions and provides guidance on trusted sources
- 🤖 **Gemini 2.5 Pro**: Upgraded to use the latest Gemini model for improved reasoning
- ⚠️ **Medical Disclaimers**: Always recommends seeking professional medical advice for health concerns
- 💚 **Warm & Professional**: Maintains a calm, supportive, and reassuring tone

---

## How It Works

### 1. Message Classification

When a message is received, the classifier identifies:
- **Type**: question vs. log event
- **Domain**: medical, developmental, behavioral, nutrition, sleep, or other
- **Intent**: factual recall, general knowledge, advice seeking, or comparison

### 2. Web Search for Medical Questions

For health-related questions (medical, developmental, nutrition, sleep domains), the system:
- Identifies the need for trusted medical information
- Recommends consulting specific sources:
  - **NHS** (www.nhs.uk)
  - **Mayo Clinic** (www.mayoclinic.org)
  - **AAP** (www.aap.org - American Academy of Pediatrics)

### 3. Professional Response Generation

The AI generates responses that:
- Combine family history with general medical knowledge
- Include citations to trusted sources
- Always recommend seeking professional medical advice when appropriate
- Maintain a warm, professional, and reassuring tone
- Never provide definitive medical diagnoses

---

## Example Interactions

### Medical Question Example

**Parent**: "My baby has a fever of 38.5°C. Should I be worried?"

**PocketPoppins Response**:
> "Based on your logs, you recorded a temperature of 38.5°C about 2 hours ago. For babies over 3 months, a fever under 39°C can typically be managed at home with monitoring and comfort measures.
>
> According to NHS guidelines, you should:
> - Keep your baby hydrated with plenty of fluids
> - Dress them in light clothing
> - Monitor their temperature regularly
> - Look out for signs of dehydration or unusual lethargy
>
> However, I recommend contacting your GP or pediatrician if:
> - The fever persists for more than 3 days
> - Your baby seems unusually drowsy or unresponsive
> - You notice any other concerning symptoms
>
> **Please seek professional medical advice for a proper assessment.**
>
> *Sources: NHS Guidelines, Your family logs from today*
> *Confidence: 0.85*"

### Developmental Question Example

**Parent**: "When should my baby start walking?"

**PocketPoppins Response**:
> "According to developmental guidelines from the AAP, most babies take their first steps between 9 and 18 months, with many starting around 12-14 months. However, there's quite a range of normal development.
>
> Looking at your logs, your baby is currently 11 months old and has been pulling up to stand for the past few weeks - that's a great sign of progress!
>
> Every child develops at their own pace. If you have specific concerns about your baby's motor development, I'd recommend discussing them with your pediatrician at your next check-up.
>
> *Sources: AAP Guidelines, Your family logs*
> *Confidence: 0.90*"

### Sleep Question Example

**Parent**: "How much should my 6-month-old sleep?"

**PocketPoppins Response**:
> "According to NHS and AAP guidelines, most 6-month-old babies need about 12-15 hours of sleep per day, including:
> - 10-12 hours of nighttime sleep
> - 2-3 naps during the day
>
> Looking at your recent logs, your baby has been sleeping about 11 hours at night with 2 naps totaling 3 hours - that's within the healthy range!
>
> Remember, every baby is different, and these are general guidelines. As long as your baby seems well-rested, happy, and is growing well, they're likely getting the right amount of sleep for them.
>
> *Sources: NHS Sleep Guidelines, Your family logs from this week*
> *Confidence: 0.92*"

---

## Technical Implementation

### Model Configuration

**File**: `apps/worker/src/lib/question-answerer.ts`

```typescript
private modelName = 'gemini-2.5-pro'
```

The system now uses Gemini 2.5 Pro instead of Gemini 2.0 Flash for improved reasoning and more nuanced responses.

### System Prompt Updates

**Database**: `system_prompts` table

The answerer prompt has been updated to include:
- Professional nanny training context
- Explicit instructions to reference trusted medical sources
- Medical disclaimer requirements
- Warm, professional tone guidance

**Key Prompt Instructions**:
1. Act as a professionally-trained nanny with first aid certification
2. For medical questions, reference NHS, Mayo Clinic, and AAP
3. Always recommend seeking professional medical advice for health concerns
4. Never provide definitive medical diagnoses
5. Maintain a warm, supportive, calm, and professional tone
6. Include specific details from family history when relevant

### Web Search Integration

**File**: `apps/worker/src/lib/question-answerer.ts`

```typescript
private async searchTrustedSources(question: string, domain?: string): Promise<string>
```

This method:
- Only activates for health-related domains (medical, developmental, nutrition, sleep)
- Provides guidance on which trusted sources to consult
- Informs the AI to recommend these sources in responses

### Answer Metadata

Responses now include:
```typescript
{
  "answer": "Professional response with citations",
  "confidence": 0.0-1.0,
  "sources_used": [
    {
      "type": "family_message|web_search|knowledge_article|child_profile",
      "id": "source_id",
      "relevance": 0.0-1.0,
      "url": "optional_url"
    }
  ],
  "medical_disclaimer": true|false  // NEW
}
```

---

## Trusted Medical Sources

### NHS (National Health Service)
- **Domain**: www.nhs.uk
- **Focus**: UK-based medical guidance
- **Topics**: General health, child development, symptoms, treatments
- **Credibility**: Government health service

### Mayo Clinic
- **Domain**: www.mayoclinic.org
- **Focus**: US-based medical information
- **Topics**: Diseases, symptoms, treatments, child health
- **Credibility**: Top-ranked US hospital

### AAP (American Academy of Pediatrics)
- **Domain**: www.aap.org
- **Focus**: Pediatric health and development
- **Topics**: Child development, vaccinations, nutrition, safety
- **Credibility**: Leading pediatric medical association

---

## Safety & Disclaimers

### Medical Disclaimer Policy

The AI Nanny mode includes automatic medical disclaimers:

1. **Never Diagnoses**: The system explicitly avoids making medical diagnoses
2. **Always Recommends Professional Help**: For any health concern, responses include "Please seek professional medical advice"
3. **Source Citations**: All medical information includes source references
4. **Confidence Scoring**: Responses include confidence levels so users can gauge reliability

### What the AI Will NOT Do

❌ Diagnose medical conditions
❌ Prescribe medications or dosages
❌ Replace professional medical advice
❌ Provide emergency medical guidance
❌ Make definitive statements about serious health concerns

### What the AI WILL Do

✅ Share general health information from trusted sources
✅ Reference family history from logs
✅ Provide reassurance based on established guidelines
✅ Recommend when to seek professional help
✅ Cite trusted medical sources
✅ Answer developmental and behavioral questions

---

## Configuration

### Environment Variables

No new environment variables are required. The system uses the existing:

```bash
GOOGLE_AI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

### Feature Flags

The nanny mode is automatically enabled when question answering is enabled:

```sql
-- In system_config table
feature_question_answering_enabled = 'true'
```

---

## Database Migration

To activate the nanny mode, you need to run the updated migration:

**File**: `packages/database/migrations/007_message_classification_and_prompts.sql`

This migration updates the `system_prompts` table with the new nanny-focused answerer prompt.

### Applying the Migration

If you've already run migration 007, you have two options:

**Option 1: Update the Active Prompt (Recommended)**

```sql
-- Update the existing active answerer prompt
UPDATE system_prompts
SET prompt_text = 'You are an expert childcare assistant for PocketPoppins, with professional training equivalent to a Norland-trained nanny and comprehensive first aid certification...'
WHERE prompt_type = 'answerer' AND is_active = true;
```

**Option 2: Create a New Version**

```sql
-- Deactivate current prompt
UPDATE system_prompts
SET is_active = false
WHERE prompt_type = 'answerer' AND is_active = true;

-- Insert new prompt (version 2)
INSERT INTO system_prompts (prompt_type, prompt_text, version, is_draft, is_active)
VALUES ('answerer', '[NEW PROMPT TEXT HERE]', 2, false, true);
```

---

## Testing

### Manual Test Scenarios

1. **Medical Question**:
   - "My baby has a rash on their stomach. What should I do?"
   - Expected: Professional response with NHS/Mayo Clinic guidance + recommendation to see GP

2. **Developmental Question**:
   - "Is it normal for my 8-month-old to not be crawling yet?"
   - Expected: AAP guidelines + reassurance + family history reference

3. **Sleep Question**:
   - "How can I help my baby sleep through the night?"
   - Expected: Sleep guidance from trusted sources + family sleep log analysis

4. **Non-Medical Question**:
   - "What time was bedtime yesterday?"
   - Expected: Simple factual answer from family logs (no web search needed)

### Verification Checklist

- [ ] Medical questions receive responses with source citations
- [ ] Responses include "Please seek professional medical advice" for health concerns
- [ ] Non-medical questions don't trigger unnecessary web search prompts
- [ ] Tone is warm, professional, and reassuring
- [ ] Family history is incorporated when relevant
- [ ] Confidence scores are provided
- [ ] Medical disclaimer flag is set appropriately

---

## Future Enhancements

### Short Term
- [ ] Actual web search API integration (currently provides guidance on sources)
- [ ] Image analysis for visual symptoms (e.g., "Is this rash normal?")
- [ ] Voice message support with transcription
- [ ] Multi-language support for non-English speaking families

### Long Term
- [ ] Real-time integration with NHS/Mayo Clinic APIs
- [ ] Proactive health insights based on logged patterns
- [ ] Integration with pediatrician's office for appointment scheduling
- [ ] Emergency triage assessment with immediate GP referral

---

## Troubleshooting

### Issue: Responses don't mention trusted sources

**Solution**: Check that the answerer prompt is loaded correctly:

```sql
SELECT prompt_text FROM system_prompts
WHERE prompt_type = 'answerer' AND is_active = true;
```

Ensure it includes references to NHS, Mayo Clinic, and AAP.

### Issue: Model not using Gemini 2.5 Pro

**Cause**: The model name might not be updated in the code.

**Solution**: Verify in `apps/worker/src/lib/question-answerer.ts`:

```typescript
private modelName = 'gemini-2.5-pro'
```

### Issue: Medical disclaimers not appearing

**Cause**: Prompt might not include medical_disclaimer in JSON response format.

**Solution**: Update the prompt template to include:

```json
{
  "answer": "...",
  "confidence": 0.0-1.0,
  "sources_used": [...],
  "medical_disclaimer": true|false
}
```

---

## Support

For issues or questions about the AI Nanny mode:
1. Check the system logs for classification and answer generation
2. Review the active system prompt in the database
3. Verify feature flags are enabled
4. See `QUESTION_ANSWERING.md` for general Q&A system documentation

---

**Remember**: The AI Nanny is a helpful assistant, not a replacement for professional medical care. Always encourage parents to consult healthcare professionals for medical concerns.
