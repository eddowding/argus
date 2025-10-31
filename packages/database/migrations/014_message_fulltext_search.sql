-- Migration: Add Full-Text Search to Messages
-- Created: 2025-01-29
-- Purpose: Enable fast keyword search across message content with PostgreSQL GIN indexes

-- 1. Add tsvector column for full-text search
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS content_search tsvector;

-- 2. Create GIN index for fast full-text search
CREATE INDEX IF NOT EXISTS idx_messages_content_search
ON messages USING GIN (content_search);

-- 3. Create function to update tsvector column
CREATE OR REPLACE FUNCTION messages_search_trigger() RETURNS trigger AS $$
BEGIN
  -- Create searchable text from content and sender fields
  NEW.content_search := to_tsvector('english', COALESCE(NEW.content, '') || ' ' || COALESCE(NEW.sender, ''));
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

-- 4. Create trigger to automatically update tsvector
DROP TRIGGER IF EXISTS messages_search_update ON messages;
CREATE TRIGGER messages_search_update
  BEFORE INSERT OR UPDATE OF content, sender
  ON messages
  FOR EACH ROW
  EXECUTE FUNCTION messages_search_trigger();

-- 5. Populate existing rows (backfill)
UPDATE messages SET content_search = to_tsvector('english', COALESCE(content, '') || ' ' || COALESCE(sender, ''))
WHERE content_search IS NULL;

-- 6. Create RPC function for full-text search with family filtering
CREATE OR REPLACE FUNCTION search_messages(
  search_query TEXT,
  p_family_account_id UUID DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id TEXT,
  user_id UUID,
  family_account_id UUID,
  sender TEXT,
  recipient TEXT,
  content TEXT,
  message_type TEXT,
  is_from_me BOOLEAN,
  is_ai_response BOOLEAN,
  msg_timestamp TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  rank REAL
)
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.user_id,
    m.family_account_id,
    m.sender,
    m.recipient,
    m.content,
    m.message_type,
    m.is_from_me,
    m.is_ai_response,
    m.timestamp AS msg_timestamp,
    m.created_at,
    ts_rank(m.content_search, websearch_to_tsquery('english', search_query)) AS rank
  FROM messages m
  WHERE
    m.content_search @@ websearch_to_tsquery('english', search_query)
    AND (p_family_account_id IS NULL OR m.family_account_id = p_family_account_id)
    -- Apply RLS: user can only search their own family's messages
    AND (
      -- User is part of the family
      m.family_account_id IN (
        SELECT fm.family_account_id
        FROM family_members fm
        WHERE fm.user_id = auth.uid()
      )
      OR
      -- Or it's their personal message
      m.user_id = auth.uid()
    )
  ORDER BY rank DESC, m.timestamp DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- 7. Grant execute permission
GRANT EXECUTE ON FUNCTION search_messages(TEXT, UUID, INTEGER, INTEGER) TO authenticated;

-- 8. Add helpful comment
COMMENT ON FUNCTION search_messages IS
'Full-text search across messages with family-level RLS.
Use websearch syntax: "phrase search" OR keyword -exclude';

-- 9. Create index on timestamp for sorting
CREATE INDEX IF NOT EXISTS idx_messages_timestamp_desc
ON messages (timestamp DESC);

-- 10. Create composite index for common queries (family + timestamp)
CREATE INDEX IF NOT EXISTS idx_messages_family_timestamp
ON messages (family_account_id, timestamp DESC)
WHERE family_account_id IS NOT NULL;
