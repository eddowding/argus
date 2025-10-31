-- Weekly Summary Email Feature
-- Automated weekly email summaries for families

-- Feature flag for weekly summaries
INSERT INTO system_config (key, value, updated_at) VALUES
  ('feature_weekly_summaries_enabled', 'true', NOW()),
  ('weekly_summary_send_day', '0', NOW()), -- 0 = Sunday
  ('weekly_summary_send_hour', '18', NOW()) -- 6 PM
ON CONFLICT (key) DO NOTHING;

-- Function to get families eligible for weekly summary
-- Returns families with at least one message in the last 7 days
CREATE OR REPLACE FUNCTION get_families_for_weekly_summary()
RETURNS TABLE(
  family_account_id UUID,
  child_name TEXT,
  message_count BIGINT,
  last_message_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.family_account_id,
    cp.name as child_name,
    COUNT(*) as message_count,
    MAX(m.timestamp) as last_message_at
  FROM messages m
  INNER JOIN child_profiles cp ON cp.family_account_id = m.family_account_id
  WHERE m.timestamp > NOW() - INTERVAL '7 days'
    AND m.family_account_id IS NOT NULL
    AND m.content IS NOT NULL
    AND m.content != ''
  GROUP BY m.family_account_id, cp.name
  HAVING COUNT(*) > 0
  ORDER BY last_message_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get weekly stats for a family
-- Returns messages, milestones, photos, and totals from last 7 days
CREATE OR REPLACE FUNCTION get_weekly_family_stats(p_family_account_id UUID)
RETURNS TABLE(
  total_moments BIGINT,
  milestone_count BIGINT,
  photo_count BIGINT,
  week_start TIMESTAMPTZ,
  week_end TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(DISTINCT m.id) as total_moments,
    COUNT(DISTINCT CASE
      WHEN ma.classification @> '["milestone"]' THEN m.id
      ELSE NULL
    END) as milestone_count,
    COUNT(DISTINCT CASE
      WHEN mm.media_type IN ('image', 'video') THEN m.id
      ELSE NULL
    END) as photo_count,
    (NOW() - INTERVAL '7 days')::TIMESTAMPTZ as week_start,
    NOW()::TIMESTAMPTZ as week_end
  FROM messages m
  LEFT JOIN message_analysis ma ON ma.message_id = m.id
  LEFT JOIN message_media mm ON mm.message_id = m.id
  WHERE m.family_account_id = p_family_account_id
    AND m.timestamp > NOW() - INTERVAL '7 days'
    AND m.content IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get milestones for a family in the last 7 days
CREATE OR REPLACE FUNCTION get_weekly_milestones(p_family_account_id UUID, p_limit INTEGER DEFAULT 10)
RETURNS TABLE(
  message_id TEXT,
  content TEXT,
  timestamp TIMESTAMPTZ,
  sender TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id as message_id,
    m.content,
    m.timestamp,
    m.sender
  FROM messages m
  INNER JOIN message_analysis ma ON ma.message_id = m.id
  WHERE m.family_account_id = p_family_account_id
    AND m.timestamp > NOW() - INTERVAL '7 days'
    AND ma.classification @> '["milestone"]'
    AND m.content IS NOT NULL
    AND m.content != ''
  ORDER BY m.timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get recent activities for a family in the last 7 days
CREATE OR REPLACE FUNCTION get_weekly_activities(p_family_account_id UUID, p_limit INTEGER DEFAULT 5)
RETURNS TABLE(
  message_id TEXT,
  content TEXT,
  timestamp TIMESTAMPTZ,
  sender TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id as message_id,
    m.content,
    m.timestamp,
    m.sender
  FROM messages m
  LEFT JOIN message_analysis ma ON ma.message_id = m.id
  WHERE m.family_account_id = p_family_account_id
    AND m.timestamp > NOW() - INTERVAL '7 days'
    AND m.content IS NOT NULL
    AND m.content != ''
    -- Exclude milestones to avoid duplication
    AND (ma.classification IS NULL OR NOT ma.classification @> '["milestone"]')
  ORDER BY m.timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get all parent emails for a family
CREATE OR REPLACE FUNCTION get_family_parent_emails(p_family_account_id UUID)
RETURNS TABLE(email TEXT, name TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT
    au.email::TEXT as email,
    COALESCE(fm.name, au.email)::TEXT as name
  FROM family_members fm
  INNER JOIN auth.users au ON au.id = fm.user_id
  WHERE fm.family_account_id = p_family_account_id
    AND fm.joined_at IS NOT NULL
    AND au.email IS NOT NULL
  ORDER BY fm.role DESC; -- Admins first
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Comments for documentation
COMMENT ON FUNCTION get_families_for_weekly_summary IS 'Returns families with messages in the last 7 days, eligible for weekly summary';
COMMENT ON FUNCTION get_weekly_family_stats IS 'Returns weekly statistics for a family (moments, milestones, photos)';
COMMENT ON FUNCTION get_weekly_milestones IS 'Gets milestone messages from last 7 days for weekly summary';
COMMENT ON FUNCTION get_weekly_activities IS 'Gets recent non-milestone activities from last 7 days for weekly summary';
COMMENT ON FUNCTION get_family_parent_emails IS 'Gets all parent email addresses for a family';
