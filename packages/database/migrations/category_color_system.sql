-- Enhanced Tag System with Color-Coded Categories
-- Categories are rigid, tags within them are flexible

-- 1. Create tag_categories table (8 fixed categories with colors)
CREATE TABLE IF NOT EXISTS tag_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_key TEXT UNIQUE NOT NULL, -- e.g., 'developmental_stage'
  display_name TEXT NOT NULL, -- e.g., 'Development'
  description TEXT NOT NULL,
  color_hex TEXT NOT NULL, -- For UI color-coding
  icon TEXT, -- Optional emoji or icon name
  display_order INTEGER NOT NULL, -- Order in UI
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add category_id foreign key to message_tags
ALTER TABLE message_tags
  DROP COLUMN IF EXISTS category,
  ADD COLUMN category_id UUID REFERENCES tag_categories(id);

-- 3. Populate the 8 rigid top-level categories
INSERT INTO tag_categories (category_key, display_name, description, color_hex, icon, display_order) VALUES
  ('developmental_stage', 'Development', 'Milestones, learning, and skill development throughout childhood', '#8B5CF6', '🌱', 1),
  ('health_wellness', 'Health & Wellness', 'Physical health, sleep, eating, and medical care', '#10B981', '💚', 2),
  ('emotional_state', 'Emotions', 'Emotional experiences and states', '#F59E0B', '💛', 3),
  ('behavior_pattern', 'Behavior', 'Behavioral patterns, changes, and notable behaviors', '#EF4444', '🎭', 4),
  ('activity', 'Activities', 'Play, learning, social, and recreational activities', '#3B82F6', '⚽', 5),
  ('content_type', 'Content', 'Type of message or media shared', '#6366F1', '📎', 6),
  ('communication_intent', 'Intent', 'Purpose or intent of the communication', '#EC4899', '💬', 7),
  ('context', 'Context', 'Where and when events occurred', '#14B8A6', '📍', 8);

-- 4. Update message_tags to reference categories by ID
UPDATE message_tags mt
SET category_id = (
  SELECT id FROM tag_categories tc
  WHERE tc.category_key =
    CASE
      -- Map old string categories to new category_key
      WHEN mt.category = 'developmental_stage' THEN 'developmental_stage'
      WHEN mt.category = 'health_wellness' THEN 'health_wellness'
      WHEN mt.category = 'emotional_state' THEN 'emotional_state'
      WHEN mt.category = 'behavior_pattern' THEN 'behavior_pattern'
      WHEN mt.category = 'activity' THEN 'activity'
      WHEN mt.category = 'content_type' THEN 'content_type'
      WHEN mt.category = 'communication_intent' THEN 'communication_intent'
      WHEN mt.category = 'context' THEN 'context'
      ELSE 'context' -- Default fallback
    END
);

-- 5. Create view for easy querying with category colors
CREATE OR REPLACE VIEW tags_with_categories AS
SELECT
  mt.id,
  mt.tag_name,
  mt.description,
  mt.examples,
  mt.is_active,
  tc.category_key,
  tc.display_name as category_name,
  tc.color_hex as category_color,
  tc.icon as category_icon,
  tc.display_order as category_order
FROM message_tags mt
JOIN tag_categories tc ON mt.category_id = tc.id
WHERE mt.is_active = true
ORDER BY tc.display_order, mt.tag_name;

-- 6. Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_message_tags_category_id ON message_tags(category_id);
CREATE INDEX IF NOT EXISTS idx_tag_categories_key ON tag_categories(category_key);

-- 7. Add RLS policies for tag_categories (read-only for all authenticated users)
ALTER TABLE tag_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tag categories are viewable by all authenticated users"
  ON tag_categories FOR SELECT
  TO authenticated
  USING (true);

-- 8. Helper function to get tags grouped by category
CREATE OR REPLACE FUNCTION get_tags_by_category()
RETURNS TABLE (
  category_key TEXT,
  category_name TEXT,
  category_color TEXT,
  category_icon TEXT,
  category_order INTEGER,
  tags JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    tc.category_key,
    tc.display_name,
    tc.color_hex,
    tc.icon,
    tc.display_order,
    jsonb_agg(
      jsonb_build_object(
        'tag_name', mt.tag_name,
        'description', mt.description,
        'examples', mt.examples
      ) ORDER BY mt.tag_name
    ) as tags
  FROM tag_categories tc
  LEFT JOIN message_tags mt ON tc.id = mt.category_id AND mt.is_active = true
  GROUP BY tc.id, tc.category_key, tc.display_name, tc.color_hex, tc.icon, tc.display_order
  ORDER BY tc.display_order;
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE tag_categories IS 'Fixed top-level categories for message tags. These 8 categories span the entire childhood journey (0-18 years). Tags within categories are flexible and can be added as children grow.';
COMMENT ON TABLE message_tags IS 'Flexible tags within fixed categories. Add/remove tags as needed for different childhood stages while maintaining category structure.';
COMMENT ON VIEW tags_with_categories IS 'Denormalized view of tags with their category information including colors for UI rendering.';
