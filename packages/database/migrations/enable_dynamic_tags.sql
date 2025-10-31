-- Enable AI to create tags dynamically within fixed categories
-- Categories remain rigid (8), tags become flexible and AI-generated

-- 1. Add column to track AI-generated tags
ALTER TABLE message_tags
  ADD COLUMN IF NOT EXISTS is_ai_generated BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS first_used_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_count INTEGER DEFAULT 0;

-- 2. Create index for AI-generated tags (for review)
CREATE INDEX IF NOT EXISTS idx_message_tags_ai_generated ON message_tags(is_ai_generated, is_active);

-- 3. Update existing tags to mark as human-curated
UPDATE message_tags SET is_ai_generated = FALSE WHERE is_ai_generated IS NULL;

-- 4. Create function to insert new tag if it doesn't exist
CREATE OR REPLACE FUNCTION upsert_tag(
  p_tag_name TEXT,
  p_description TEXT,
  p_category_key TEXT,
  p_examples TEXT[]
)
RETURNS UUID AS $$
DECLARE
  v_tag_id UUID;
  v_category_id UUID;
BEGIN
  -- Get category ID
  SELECT id INTO v_category_id
  FROM tag_categories
  WHERE category_key = p_category_key;

  IF v_category_id IS NULL THEN
    RAISE EXCEPTION 'Invalid category_key: %', p_category_key;
  END IF;

  -- Check if tag exists
  SELECT id INTO v_tag_id
  FROM message_tags
  WHERE tag_name = p_tag_name;

  IF v_tag_id IS NULL THEN
    -- Insert new tag
    INSERT INTO message_tags (
      tag_name,
      description,
      category_id,
      examples,
      is_ai_generated,
      is_active,
      first_used_at,
      usage_count
    )
    VALUES (
      p_tag_name,
      p_description,
      v_category_id,
      p_examples,
      TRUE,
      TRUE,
      NOW(),
      1
    )
    RETURNING id INTO v_tag_id;
  ELSE
    -- Update usage count
    UPDATE message_tags
    SET usage_count = usage_count + 1,
        updated_at = NOW()
    WHERE id = v_tag_id;
  END IF;

  RETURN v_tag_id;
END;
$$ LANGUAGE plpgsql;

-- 5. Create view for AI-generated tags (for admin review)
CREATE OR REPLACE VIEW ai_generated_tags AS
SELECT
  mt.id,
  mt.tag_name,
  mt.description,
  mt.usage_count,
  mt.first_used_at,
  mt.is_active,
  tc.category_key,
  tc.display_name as category_name,
  tc.color_hex as category_color
FROM message_tags mt
JOIN tag_categories tc ON mt.category_id = tc.id
WHERE mt.is_ai_generated = TRUE
ORDER BY mt.usage_count DESC, mt.first_used_at DESC;

-- 6. Function to approve AI-generated tag (marks as human-reviewed)
CREATE OR REPLACE FUNCTION approve_ai_tag(p_tag_name TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE message_tags
  SET is_ai_generated = FALSE,
      updated_at = NOW()
  WHERE tag_name = p_tag_name
    AND is_ai_generated = TRUE;
END;
$$ LANGUAGE plpgsql;

-- 7. Function to reject AI-generated tag (deactivates)
CREATE OR REPLACE FUNCTION reject_ai_tag(p_tag_name TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE message_tags
  SET is_active = FALSE,
      updated_at = NOW()
  WHERE tag_name = p_tag_name
    AND is_ai_generated = TRUE;
END;
$$ LANGUAGE plpgsql;

-- 8. Add RLS policy for upsert_tag function
-- Note: This is called by the worker (service role), not by users directly

COMMENT ON COLUMN message_tags.is_ai_generated IS 'TRUE if this tag was created by AI, FALSE if human-curated. AI tags can be reviewed and approved by admins.';
COMMENT ON COLUMN message_tags.usage_count IS 'Number of times this tag has been used in message analysis.';
COMMENT ON COLUMN message_tags.first_used_at IS 'Timestamp when this tag was first used/created.';
COMMENT ON FUNCTION upsert_tag IS 'Insert a new tag if it doesn''t exist, or increment usage count if it does. Used by AI to create tags dynamically.';
COMMENT ON VIEW ai_generated_tags IS 'View of all AI-generated tags for admin review and approval.';
