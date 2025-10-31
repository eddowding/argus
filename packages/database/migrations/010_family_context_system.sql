-- Family Context System Migration
-- Automated context tracking and version history for holistic family understanding

-- Add context columns to family_accounts table
ALTER TABLE family_accounts ADD COLUMN IF NOT EXISTS family_context JSONB DEFAULT '{}';
ALTER TABLE family_accounts ADD COLUMN IF NOT EXISTS context_last_updated TIMESTAMPTZ;
ALTER TABLE family_accounts ADD COLUMN IF NOT EXISTS context_message_count INTEGER DEFAULT 0;

-- Create index for JSONB queries
CREATE INDEX IF NOT EXISTS idx_family_accounts_context ON family_accounts USING GIN (family_context);
CREATE INDEX IF NOT EXISTS idx_family_accounts_context_updated ON family_accounts(context_last_updated);

-- Family context snapshots (version history)
CREATE TABLE IF NOT EXISTS family_context_snapshots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_account_id UUID REFERENCES family_accounts(id) ON DELETE CASCADE NOT NULL,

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
CREATE INDEX IF NOT EXISTS idx_context_snapshots_family ON family_context_snapshots(family_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_context_snapshots_reason ON family_context_snapshots(snapshot_reason);
CREATE INDEX IF NOT EXISTS idx_context_snapshots_created ON family_context_snapshots(created_at DESC);

-- Enable RLS on snapshots table
ALTER TABLE family_context_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS Policies for family_context_snapshots
CREATE POLICY "Family members can view their context snapshots"
  ON family_context_snapshots FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can manage context snapshots"
  ON family_context_snapshots FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Service role has full access to context snapshots"
  ON family_context_snapshots FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Function to get active families (those with recent messages)
CREATE OR REPLACE FUNCTION get_active_families(hours_lookback INTEGER DEFAULT 48)
RETURNS TABLE(family_account_id UUID, message_count BIGINT, last_message_at TIMESTAMPTZ) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.family_account_id,
    COUNT(*) as message_count,
    MAX(m.timestamp) as last_message_at
  FROM messages m
  WHERE m.timestamp > NOW() - (hours_lookback || ' hours')::INTERVAL
    AND m.family_account_id IS NOT NULL
  GROUP BY m.family_account_id
  HAVING COUNT(*) > 0
  ORDER BY last_message_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get messages for context generation
-- Excludes AI-generated responses to avoid double-logging
CREATE OR REPLACE FUNCTION get_messages_for_context(
  p_family_account_id UUID,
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
  WHERE m.family_account_id = p_family_account_id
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
  ('feature_family_context_enabled', 'true', NOW()),
  ('family_context_update_interval_hours', '1', NOW()),
  ('family_context_message_limit', '200', NOW()),
  ('family_context_days_lookback', '7', NOW())
ON CONFLICT (key) DO NOTHING;

-- Comments for documentation
COMMENT ON COLUMN family_accounts.family_context IS 'Current context document for the family (JSONB)';
COMMENT ON COLUMN family_accounts.context_last_updated IS 'When the context was last regenerated';
COMMENT ON COLUMN family_accounts.context_message_count IS 'Number of messages analyzed for current context';
COMMENT ON TABLE family_context_snapshots IS 'Version history of family context changes over time';
COMMENT ON FUNCTION get_active_families IS 'Returns families with messages in the last N hours (default 48)';
COMMENT ON FUNCTION get_messages_for_context IS 'Gets messages for context generation, excluding AI responses';
