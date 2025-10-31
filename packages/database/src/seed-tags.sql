-- Seed initial tag taxonomy for PocketPoppins
-- These tags will be used by Gemini for consistent message classification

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
