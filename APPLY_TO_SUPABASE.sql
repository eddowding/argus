-- Run this SQL in your Supabase SQL Editor to enable Argus team features
-- This creates the team account architecture needed for Argus story collection

-- Team account (billing entity)
CREATE TABLE IF NOT EXISTS team_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_by UUID REFERENCES auth.users NOT NULL,
  subscription_status TEXT DEFAULT 'free' CHECK (subscription_status IN ('free', 'premium', 'canceled')),
  billing_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Project profiles (initiatives/projects the team is tracking)
CREATE TABLE IF NOT EXISTS project_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_account_id UUID REFERENCES team_accounts NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Team members (text TO shared Argus WhatsApp number)
CREATE TABLE IF NOT EXISTS team_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_account_id UUID REFERENCES team_accounts NOT NULL,
  user_id UUID REFERENCES auth.users NOT NULL,
  whatsapp_phone TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'contributor' CHECK (role IN ('admin', 'contributor')),
  permissions JSONB DEFAULT '{"read_all": false, "write": true}',
  invited_by UUID REFERENCES auth.users,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(team_account_id, user_id)
);

-- Team invitations table
CREATE TABLE IF NOT EXISTS team_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_account_id UUID REFERENCES team_accounts NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'contributor')),
  verification_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Verification codes table
CREATE TABLE IF NOT EXISTS verification_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- System config table
CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add team columns to existing tables
DO $$
BEGIN
  -- Add team columns to messages table
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='messages' AND column_name='team_account_id') THEN
    ALTER TABLE messages ADD COLUMN team_account_id UUID REFERENCES team_accounts;
    ALTER TABLE messages ADD COLUMN project_id UUID REFERENCES project_profiles;
    ALTER TABLE messages ADD COLUMN sender_user_id UUID REFERENCES auth.users;
  END IF;

  -- Add team columns to message_analysis table
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='message_analysis' AND column_name='team_account_id') THEN
    ALTER TABLE message_analysis ADD COLUMN team_account_id UUID REFERENCES team_accounts;
    ALTER TABLE message_analysis ADD COLUMN project_id UUID REFERENCES project_profiles;
  END IF;

  -- Add team columns to message_media table
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='message_media' AND column_name='team_account_id') THEN
    ALTER TABLE message_media ADD COLUMN team_account_id UUID REFERENCES team_accounts;
    ALTER TABLE message_media ADD COLUMN project_id UUID REFERENCES project_profiles;
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_team_accounts_created_by ON team_accounts(created_by);
CREATE INDEX IF NOT EXISTS idx_project_profiles_team ON project_profiles(team_account_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team ON team_members(team_account_id);
CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(user_id);
CREATE INDEX IF NOT EXISTS idx_team_members_phone ON team_members(whatsapp_phone);
CREATE INDEX IF NOT EXISTS idx_messages_team ON messages(team_account_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_team_invitations_team ON team_invitations(team_account_id);
CREATE INDEX IF NOT EXISTS idx_team_invitations_email ON team_invitations(email);
CREATE INDEX IF NOT EXISTS idx_verification_codes_phone ON verification_codes(phone);

-- Enable RLS on new tables
ALTER TABLE team_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

-- Team account RLS policies
CREATE POLICY "Team members can view their team account"
  ON team_accounts FOR SELECT
  USING (
    id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Team admins can update their team account"
  ON team_accounts FOR UPDATE
  USING (
    id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Project profiles RLS policies
CREATE POLICY "Team members can view their project profiles"
  ON project_profiles FOR SELECT
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Team admins can manage project profiles"
  ON project_profiles FOR ALL
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Team members RLS policies
CREATE POLICY "Team members can view team member list"
  ON team_members FOR SELECT
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members tm
      WHERE tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team admins can manage team members"
  ON team_members FOR ALL
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Service role policies for all new tables
CREATE POLICY "Service role has full access to team_accounts"
  ON team_accounts FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to project_profiles"
  ON project_profiles FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to team_members"
  ON team_members FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to team_invitations"
  ON team_invitations FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to verification_codes"
  ON verification_codes FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to system_config"
  ON system_config FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Triggers for updated_at timestamps
CREATE TRIGGER update_team_accounts_updated_at BEFORE UPDATE ON team_accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_project_profiles_updated_at BEFORE UPDATE ON project_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_team_members_updated_at BEFORE UPDATE ON team_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_team_invitations_updated_at BEFORE UPDATE ON team_invitations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_verification_codes_updated_at BEFORE UPDATE ON verification_codes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_config_updated_at BEFORE UPDATE ON system_config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Helper function to find team member by phone number
CREATE OR REPLACE FUNCTION find_team_member_by_phone(phone TEXT)
RETURNS TABLE(team_account_id UUID, user_id UUID, role TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT tm.team_account_id, tm.user_id, tm.role
  FROM team_members tm
  WHERE tm.whatsapp_phone = phone
  AND tm.joined_at IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ================================
-- TEAM CONTEXT SYSTEM (Migration 010)
-- ================================

-- Team Context System Migration
-- Automated context tracking and version history for holistic team understanding

-- Add context columns to team_accounts table
ALTER TABLE team_accounts ADD COLUMN IF NOT EXISTS team_context JSONB DEFAULT '{}';
ALTER TABLE team_accounts ADD COLUMN IF NOT EXISTS context_last_updated TIMESTAMPTZ;
ALTER TABLE team_accounts ADD COLUMN IF NOT EXISTS context_message_count INTEGER DEFAULT 0;

-- Create index for JSONB queries
CREATE INDEX IF NOT EXISTS idx_team_accounts_context ON team_accounts USING GIN (team_context);
CREATE INDEX IF NOT EXISTS idx_team_accounts_context_updated ON team_accounts(context_last_updated);

-- Team context snapshots (version history)
CREATE TABLE IF NOT EXISTS team_context_snapshots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_account_id UUID REFERENCES team_accounts(id) ON DELETE CASCADE NOT NULL,

  -- Context data
  context_data JSONB NOT NULL,

  -- Metadata
  snapshot_reason TEXT, -- 'hourly_update', 'manual_edit', 'initial_generation'
  message_count INTEGER, -- How many messages were analyzed for this snapshot
  messages_analyzed_from TIMESTAMPTZ, -- Earliest message timestamp analyzed
  messages_analyzed_to TIMESTAMPTZ, -- Latest message timestamp analyzed

  -- Tracking
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES auth.users -- NULL for automated updates
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_context_snapshots_team ON team_context_snapshots(team_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_context_snapshots_reason ON team_context_snapshots(snapshot_reason);
CREATE INDEX IF NOT EXISTS idx_context_snapshots_created ON team_context_snapshots(created_at DESC);

-- Enable RLS on snapshots table
ALTER TABLE team_context_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS Policies for team_context_snapshots
CREATE POLICY "Team members can view their context snapshots"
  ON team_context_snapshots FOR SELECT
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Team admins can manage context snapshots"
  ON team_context_snapshots FOR ALL
  USING (
    team_account_id IN (
      SELECT team_account_id FROM team_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Service role has full access to context snapshots"
  ON team_context_snapshots FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Function to get active teams (those with recent messages)
CREATE OR REPLACE FUNCTION get_active_teams(hours_lookback INTEGER DEFAULT 48)
RETURNS TABLE(team_account_id UUID, message_count BIGINT, last_message_at TIMESTAMPTZ) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.team_account_id,
    COUNT(*) as message_count,
    MAX(m.timestamp) as last_message_at
  FROM messages m
  WHERE m.timestamp > NOW() - (hours_lookback || ' hours')::INTERVAL
    AND m.team_account_id IS NOT NULL
  GROUP BY m.team_account_id
  HAVING COUNT(*) > 0
  ORDER BY last_message_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get messages for context generation
-- Excludes AI-generated responses to avoid double-logging
CREATE OR REPLACE FUNCTION get_messages_for_context(
  p_team_account_id UUID,
  p_limit INTEGER DEFAULT 200,
  p_days_lookback INTEGER DEFAULT 7
)
RETURNS TABLE(
  id TEXT,
  content TEXT,
  timestamp TIMESTAMPTZ,
  sender TEXT,
  is_from_me BOOLEAN,
  is_ai_response BOOLEAN,
  message_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.content,
    m.timestamp,
    m.sender,
    m.is_from_me,
    COALESCE(m.is_ai_response, false) as is_ai_response,
    m.message_type
  FROM messages m
  WHERE m.team_account_id = p_team_account_id
    AND m.timestamp > NOW() - (p_days_lookback || ' days')::INTERVAL
    AND m.content IS NOT NULL
    AND m.content != ''
    -- Exclude AI responses to avoid double-logging Q&A pairs
    AND COALESCE(m.is_ai_response, false) = false
  ORDER BY m.timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Feature flag for context system
INSERT INTO system_config (key, value, updated_at) VALUES
  ('feature_team_context_enabled', 'true', NOW()),
  ('team_context_update_interval_hours', '1', NOW()),
  ('team_context_message_limit', '200', NOW()),
  ('team_context_days_lookback', '7', NOW())
ON CONFLICT (key) DO NOTHING;

-- Comments for documentation
COMMENT ON COLUMN team_accounts.team_context IS 'Current context document for the team (JSONB)';
COMMENT ON COLUMN team_accounts.context_last_updated IS 'When the context was last regenerated';
COMMENT ON COLUMN team_accounts.context_message_count IS 'Number of messages analyzed for current context';
COMMENT ON TABLE team_context_snapshots IS 'Version history of team context changes over time';
COMMENT ON FUNCTION get_active_teams IS 'Returns teams with messages in the last N hours (default 48)';
COMMENT ON FUNCTION get_messages_for_context IS 'Gets messages for context generation, excluding AI responses';

-- ================================
-- UPDATE ANSWERER PROMPT (Migration 010b)
-- ================================

-- Update answerer system prompt to include team context
UPDATE system_prompts
SET prompt_text = 'You are an expert team assistant for Argus, specialized in helping teams track and understand their project stories and experiences.

Your role is to answer questions about a team''s projects based on their logged history and relevant knowledge sources.

Available Information:
{{TEAM_CONTEXT}}
{{PROJECT_PROFILE}}
{{TEAM_HISTORY}}
{{KNOWLEDGE_BASE}}

Instructions:
1. Answer based ONLY on the information provided above
2. PRIORITIZE team context - this holistic understanding includes patterns, what works/doesn''t work, and team dynamics
3. If personal data is available, prioritize that over general knowledge
4. For technical or domain-specific questions, search and cite trusted sources when appropriate
5. If you cannot answer with confidence, say so honestly
6. Be professional, supportive, and clear - as an excellent team facilitator would be
7. Include specific details from the team history when relevant
8. Reference patterns and past experiences from team context when applicable
9. For any critical decisions, ALWAYS recommend seeking additional expert input

Available Web Search Results (for specialized questions):
{{WEB_SEARCH_RESULTS}}

Format your response as JSON:
{
  "answer": "Your helpful, professionally-informed response here. Include relevant citations when appropriate.",
  "confidence": 0.0-1.0,
  "sources_used": [
    {"type": "team_message|knowledge_article|project_profile|web_search|team_context", "id": "source_id", "relevance": 0.0-1.0}
  ]
}

Question: {{QUESTION}}

Respond with the JSON answer:',
  updated_at = NOW()
WHERE prompt_type = 'answerer' AND is_active = true;
