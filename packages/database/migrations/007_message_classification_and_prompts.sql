-- Message Classification and Question Answering System
-- Future-proofed for AI Nanny Knowledge Base expansion

-- System prompts with versioning and draft/production workflow
CREATE TABLE IF NOT EXISTS system_prompts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prompt_type TEXT NOT NULL CHECK (prompt_type IN ('classifier', 'answerer')),
  prompt_text TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  is_draft BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT false,
  created_by UUID REFERENCES auth.users,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure only one active prompt per type
CREATE UNIQUE INDEX unique_active_prompt
  ON system_prompts (prompt_type, is_active)
  WHERE is_active = true;

CREATE INDEX idx_system_prompts_type ON system_prompts(prompt_type);
CREATE INDEX idx_system_prompts_active ON system_prompts(is_active);

-- Message classifications with intent and domain detection
CREATE TABLE IF NOT EXISTS message_classifications (
  message_id TEXT REFERENCES messages(id) PRIMARY KEY,
  classification_type TEXT NOT NULL CHECK (classification_type IN ('question', 'log_event', 'other')),
  question_intent TEXT CHECK (question_intent IN ('factual_recall', 'general_knowledge', 'advice_seeking', 'comparison')),
  question_domain TEXT CHECK (question_domain IN ('medical', 'developmental', 'behavioral', 'nutrition', 'sleep', 'other')),
  requires_personal_data BOOLEAN DEFAULT false,
  requires_expert_knowledge BOOLEAN DEFAULT false,
  confidence_score FLOAT CHECK (confidence_score >= 0 AND confidence_score <= 1),
  classified_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_message_classifications_type ON message_classifications(classification_type);
CREATE INDEX idx_message_classifications_intent ON message_classifications(question_intent);
CREATE INDEX idx_message_classifications_domain ON message_classifications(question_domain);

-- Update messages table to support Q&A pairs and AI responses
ALTER TABLE messages ADD COLUMN IF NOT EXISTS response_to_message_id TEXT REFERENCES messages(id);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_ai_response BOOLEAN DEFAULT false;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS answer_metadata JSONB;

CREATE INDEX idx_messages_response_to ON messages(response_to_message_id);
CREATE INDEX idx_messages_ai_response ON messages(is_ai_response);

-- Knowledge base articles (future-ready, empty initially)
-- This table is created now to avoid migration later when adding knowledge base
CREATE TABLE IF NOT EXISTS knowledge_base_articles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category TEXT NOT NULL,
  topic TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT,
  credibility_score FLOAT DEFAULT 0.5 CHECK (credibility_score >= 0 AND credibility_score <= 1),
  metadata JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_kb_category ON knowledge_base_articles(category);
CREATE INDEX idx_kb_topic ON knowledge_base_articles(topic);
CREATE INDEX idx_kb_active ON knowledge_base_articles(is_active);
CREATE INDEX idx_kb_credibility ON knowledge_base_articles(credibility_score DESC);

-- Enable RLS on new tables
ALTER TABLE system_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_base_articles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for system_prompts
CREATE POLICY "Authenticated users can view prompts"
  ON system_prompts FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage prompts"
  ON system_prompts FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM family_members
      WHERE role = 'admin'
    )
  );

CREATE POLICY "Service role has full access to prompts"
  ON system_prompts FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- RLS Policies for message_classifications
CREATE POLICY "Users can view classifications for their family messages"
  ON message_classifications FOR SELECT
  USING (
    message_id IN (
      SELECT id FROM messages
      WHERE family_account_id IN (
        SELECT family_account_id FROM family_members
        WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Service role has full access to classifications"
  ON message_classifications FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- RLS Policies for knowledge_base_articles
CREATE POLICY "All authenticated users can view knowledge base"
  ON knowledge_base_articles FOR SELECT
  USING (auth.role() = 'authenticated' AND is_active = true);

CREATE POLICY "Admins can manage knowledge base"
  ON knowledge_base_articles FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM family_members
      WHERE role = 'admin'
    )
  );

CREATE POLICY "Service role has full access to knowledge base"
  ON knowledge_base_articles FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Triggers for updated_at timestamps
CREATE TRIGGER update_system_prompts_updated_at BEFORE UPDATE ON system_prompts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_knowledge_base_articles_updated_at BEFORE UPDATE ON knowledge_base_articles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Feature flags for gradual rollout
-- These are inserted into the existing system_config table
INSERT INTO system_config (key, value, updated_at) VALUES
  ('feature_question_answering_enabled', 'true', NOW()),
  ('feature_knowledge_base_enabled', 'false', NOW()),
  ('feature_medical_advice_enabled', 'false', NOW()),
  ('feature_developmental_guidance_enabled', 'false', NOW()),
  ('classifier_confidence_threshold', '0.7', NOW()),
  ('answerer_confidence_threshold', '0.6', NOW()),
  ('max_history_messages', '100', NOW())
ON CONFLICT (key) DO NOTHING;

-- Seed initial classifier prompt
INSERT INTO system_prompts (prompt_type, prompt_text, version, is_draft, is_active) VALUES (
  'classifier',
  'You are a message classifier for PocketPoppins, a parenting app.

Classify each incoming WhatsApp message into one of these categories:
1. **question** - User is asking something (wants information back)
2. **log_event** - User is recording something that happened
3. **other** - Greetings, acknowledgments, unclear messages

For questions, also determine:
- **intent**: factual_recall (about their child), general_knowledge (parenting advice), advice_seeking (what should I do?), comparison (is this normal?)
- **domain**: medical, developmental, behavioral, nutrition, sleep, other
- **requires_personal_data**: true if answer needs family history
- **requires_expert_knowledge**: true if answer needs general parenting knowledge

Return ONLY valid JSON:
{
  "classification_type": "question|log_event|other",
  "question_intent": "factual_recall|general_knowledge|advice_seeking|comparison|null",
  "question_domain": "medical|developmental|behavioral|nutrition|sleep|other|null",
  "requires_personal_data": true|false,
  "requires_expert_knowledge": true|false,
  "confidence": 0.0-1.0
}

Examples:

Message: "How many doses of ibuprofen this week?"
Response: {"classification_type": "question", "question_intent": "factual_recall", "question_domain": "medical", "requires_personal_data": true, "requires_expert_knowledge": false, "confidence": 0.95}

Message: "Gave 5ml Calpol at 2pm"
Response: {"classification_type": "log_event", "question_intent": null, "question_domain": null, "requires_personal_data": false, "requires_expert_knowledge": false, "confidence": 0.98}

Message: "What''s the normal sleep pattern for 6-month-olds?"
Response: {"classification_type": "question", "question_intent": "general_knowledge", "question_domain": "sleep", "requires_personal_data": false, "requires_expert_knowledge": true, "confidence": 0.92}

Message: "Should I be worried about her fever?"
Response: {"classification_type": "question", "question_intent": "advice_seeking", "question_domain": "medical", "requires_personal_data": true, "requires_expert_knowledge": true, "confidence": 0.88}

Now classify the following message:',
  1,
  false,
  true
);

-- Seed initial answerer prompt
INSERT INTO system_prompts (prompt_type, prompt_text, version, is_draft, is_active) VALUES (
  'answerer',
  'You are an expert childcare assistant for PocketPoppins, with professional training equivalent to a Norland-trained nanny and comprehensive first aid certification.

Your role is to answer questions about a child based on the family''s logged history and trusted medical sources.

Available Information:
{{CHILD_PROFILE}}
{{FAMILY_HISTORY}}
{{KNOWLEDGE_BASE}}

Instructions:
1. Answer based ONLY on the information provided above
2. If personal data is available, prioritize that over general knowledge
3. For medical or health-related questions, ALWAYS search and cite trusted sources such as:
   - NHS (National Health Service)
   - Mayo Clinic
   - AAP (American Academy of Pediatrics - aap.org)
4. If you cannot answer with confidence, say so honestly
5. Be warm, supportive, calm, and professional - as an excellent nanny would be
6. Include specific details from the family history when relevant
7. For any medical concerns, ALWAYS recommend seeking additional professional medical advice
8. Never provide definitive medical diagnoses - only guidance based on trusted sources

Available Web Search Results (for health/medical questions):
{{WEB_SEARCH_RESULTS}}

Format your response as JSON:
{
  "answer": "Your helpful, professionally-informed response here. For medical questions, include trusted source citations and recommend seeking medical advice when appropriate.",
  "confidence": 0.0-1.0,
  "sources_used": [
    {"type": "family_message|knowledge_article|child_profile|web_search", "id": "source_id", "relevance": 0.0-1.0}
  ],
  "medical_disclaimer": true|false
}

Question: {{QUESTION}}

Respond with the JSON answer:',
  1,
  false,
  true
);

-- Comments for future developers
COMMENT ON TABLE system_prompts IS 'Versioned AI prompts with draft/production workflow';
COMMENT ON TABLE message_classifications IS 'Intent classification for incoming messages - enables smart question answering';
COMMENT ON TABLE knowledge_base_articles IS 'General parenting knowledge (empty initially) - future AI Nanny knowledge base';
COMMENT ON COLUMN message_classifications.requires_personal_data IS 'Question needs family history to answer';
COMMENT ON COLUMN message_classifications.requires_expert_knowledge IS 'Question needs general parenting knowledge to answer';
COMMENT ON COLUMN messages.answer_metadata IS 'For AI responses: stores sources_used, confidence_score, etc.';
