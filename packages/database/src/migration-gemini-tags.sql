-- Migration: Add Gemini AI tagging support
-- Description: Adds message_tags table and updates message_analysis for LLM-powered classification
-- Date: 2025-01-27

-- Step 1: Create canonical tag taxonomy table
CREATE TABLE IF NOT EXISTS message_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_name TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL, -- 'activity', 'medical', 'emotional', 'developmental', 'general'
  examples TEXT[], -- Example phrases that should trigger this tag
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Step 2: Add new columns to message_analysis
ALTER TABLE message_analysis
  ADD COLUMN IF NOT EXISTS confidence_score FLOAT,
  ADD COLUMN IF NOT EXISTS llm_model TEXT;

-- Step 3: Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_analysis_confidence ON message_analysis(confidence_score);
CREATE INDEX IF NOT EXISTS idx_tags_active ON message_tags(is_active);
CREATE INDEX IF NOT EXISTS idx_tags_category ON message_tags(category);

-- Step 4: Enable RLS on message_tags
ALTER TABLE message_tags ENABLE ROW LEVEL SECURITY;

-- Step 5: Create RLS policies for message_tags
-- Tags are readable by all authenticated users, writable by service role only
CREATE POLICY IF NOT EXISTS "All users can view tags"
  ON message_tags FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY IF NOT EXISTS "Service role can manage tags"
  ON message_tags FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Step 6: Add trigger for updated_at on message_tags
CREATE TRIGGER IF NOT EXISTS update_message_tags_updated_at
  BEFORE UPDATE ON message_tags
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Step 7: Seed initial tag taxonomy
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
  -- Developmental milestones
  ('milestone', 'Significant developmental achievements or firsts', 'developmental', ARRAY[
    'first word', 'first step', 'started walking', 'said mama', 'learned to crawl'
  ]),

  -- Medical & health
  ('medical', 'Health-related events, appointments, or concerns', 'medical', ARRAY[
    'doctor appointment', 'vaccination', 'fever', 'checkup', 'medicine', 'sick'
  ]),

  ('wellness', 'General health and wellness observations', 'medical', ARRAY[
    'sleeping well', 'eating healthy', 'growing', 'active', 'energetic'
  ]),

  -- Daily activities
  ('eating', 'Meals, feeding, food-related activities', 'activity', ARRAY[
    'had lunch', 'tried new food', 'breakfast', 'dinner', 'snack'
  ]),

  ('sleeping', 'Sleep, naps, bedtime routines', 'activity', ARRAY[
    'nap time', 'slept through night', 'bedtime', 'woke up'
  ]),

  ('playing', 'Play activities, toys, games', 'activity', ARRAY[
    'playing with blocks', 'at the park', 'toy time', 'playdate'
  ]),

  -- Emotional & behavioral
  ('happy', 'Expressions of joy, happiness, positive emotions', 'emotional', ARRAY[
    'so happy', 'laughing', 'smiling', 'excited', 'love this'
  ]),

  ('upset', 'Expressions of distress, frustration, negative emotions', 'emotional', ARRAY[
    'crying', 'tantrum', 'frustrated', 'upset', 'difficult'
  ]),

  ('worried', 'Parental concerns or worries', 'emotional', ARRAY[
    'worried about', 'concerned', 'not sure', 'should I be worried'
  ]),

  -- Learning & education
  ('learning', 'Educational activities, new skills', 'developmental', ARRAY[
    'learning colors', 'counting', 'reading books', 'practicing'
  ]),

  -- Social & interaction
  ('social', 'Interactions with others, social development', 'developmental', ARRAY[
    'playing with friends', 'sharing', 'at daycare', 'with grandparents'
  ]),

  -- Questions
  ('question', 'Messages asking for advice or information', 'general', ARRAY[
    'should I', 'what do you think', 'is this normal', 'how do I'
  ]),

  -- Planning & logistics
  ('planning', 'Scheduling, coordinating activities', 'general', ARRAY[
    'can you pick up', 'tomorrow at', 'planning to', 'schedule'
  ]),

  -- Photos & media
  ('photo', 'Messages about or containing photos/videos', 'general', ARRAY[
    'look at this picture', 'sending photo', 'see the video', 'cute photo'
  ]),

  -- Achievements & pride
  ('achievement', 'Accomplishments worth celebrating', 'developmental', ARRAY[
    'so proud', 'did it all by herself', 'first time', 'finally'
  ])
ON CONFLICT (tag_name) DO NOTHING;

-- Migration complete
