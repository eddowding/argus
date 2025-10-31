-- Enhanced Tag Taxonomy for ParentLog
-- Multi-tier categorization for richer message analysis

-- First, clear existing tags
TRUNCATE TABLE message_tags CASCADE;

-- DEVELOPMENTAL_STAGE TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('milestone', 'Major developmental milestone achieved', 'developmental_stage', ARRAY['first word', 'first step', 'potty trained', 'first day of school']),
('learning', 'Learning new skills or concepts', 'developmental_stage', ARRAY['learning colors', 'counting', 'learning alphabet', 'problem solving']),
('language', 'Language development and communication', 'developmental_stage', ARRAY['new words', 'sentences', 'speaking', 'vocabulary']),
('motor_skill', 'Physical motor skill development', 'developmental_stage', ARRAY['walking', 'running', 'climbing', 'fine motor skills', 'coordination']),
('cognitive', 'Cognitive and thinking development', 'developmental_stage', ARRAY['problem solving', 'memory', 'understanding concepts', 'reasoning']),
('social_skill', 'Social interaction and relationship skills', 'developmental_stage', ARRAY['sharing', 'turn taking', 'making friends', 'empathy', 'cooperation']);

-- HEALTH_WELLNESS TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('illness', 'Child is sick or showing symptoms', 'health_wellness', ARRAY['fever', 'cold', 'flu', 'cough', 'sick']),
('injury', 'Physical injury or accident', 'health_wellness', ARRAY['fell', 'bump', 'bruise', 'cut', 'hurt']),
('medical', 'Medical appointments or healthcare', 'health_wellness', ARRAY['doctor appointment', 'checkup', 'pediatrician', 'hospital visit']),
('medication', 'Medicine or treatment', 'health_wellness', ARRAY['medicine', 'dose', 'prescription', 'ibuprofen', 'treatment']),
('vaccination', 'Immunizations and vaccines', 'health_wellness', ARRAY['vaccine', 'shot', 'immunization', 'jab']),
('wellness', 'General health and wellness activities', 'health_wellness', ARRAY['poo', 'pee', 'bathroom', 'nap time', 'rest']),
('sleep', 'Sleep-related information', 'health_wellness', ARRAY['bedtime', 'nap', 'sleeping', 'woke up', 'nighttime']),
('sleep_disruption', 'Sleep problems or disturbances', 'health_wellness', ARRAY['woke up crying', 'trouble sleeping', 'restless', 'nightmares']),
('eating', 'Eating and meals', 'health_wellness', ARRAY['lunch', 'breakfast', 'dinner', 'snack', 'food', 'hungry']);

-- EMOTIONAL_STATE TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('happy', 'Positive, joyful emotion', 'emotional_state', ARRAY['happy', 'joyful', 'excited', 'laughing', 'smiling']),
('excited', 'High-energy positive emotion', 'emotional_state', ARRAY['excited', 'thrilled', 'cant wait', 'eager']),
('worried', 'Concern or worry', 'emotional_state', ARRAY['worried', 'concerned', 'anxious', 'nervous']),
('upset', 'Distressed or unhappy', 'emotional_state', ARRAY['crying', 'upset', 'sad', 'distressed', 'unhappy']),
('frustrated', 'Frustration or difficulty', 'emotional_state', ARRAY['frustrated', 'struggling', 'having trouble', 'difficult']),
('scared', 'Fear or being frightened', 'emotional_state', ARRAY['scared', 'afraid', 'frightened', 'fear']),
('clingy', 'Seeking closeness or attachment', 'emotional_state', ARRAY['clingy', 'wants holding', 'wont let go', 'attached']),
('independent', 'Showing independence', 'emotional_state', ARRAY['independent', 'by myself', 'alone', 'self-sufficient']),
('calm', 'Peaceful, relaxed state', 'emotional_state', ARRAY['calm', 'relaxed', 'peaceful', 'content', 'settled']);

-- BEHAVIOR_PATTERN TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('tantrum', 'Tantrum or meltdown behavior', 'behavior_pattern', ARRAY['tantrum', 'meltdown', 'screaming', 'throwing']),
('behavior_change', 'Notable change in behavior', 'behavior_pattern', ARRAY['acting differently', 'behavior change', 'unusual', 'not typical']),
('breakthrough', 'Positive behavioral breakthrough', 'behavior_pattern', ARRAY['first time', 'finally', 'breakthrough', 'success']),
('regression', 'Developmental regression', 'behavior_pattern', ARRAY['regressing', 'going backwards', 'lost skill']),
('separation_anxiety', 'Difficulty with separation', 'behavior_pattern', ARRAY['separation', 'wants mama', 'wont leave', 'clingy when leaving']),
('attachment_seeking', 'Seeking comfort and attachment', 'behavior_pattern', ARRAY['wants comfort', 'needs holding', 'wants presence']);

-- ACTIVITY TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('playing', 'Play activities', 'activity', ARRAY['playing', 'play time', 'toys', 'games']),
('exploration', 'Exploring and discovering', 'activity', ARRAY['exploring', 'discovering', 'checking out', 'investigating']),
('creative', 'Creative activities', 'activity', ARRAY['drawing', 'painting', 'crafts', 'art', 'building']),
('outdoor', 'Outdoor activities', 'activity', ARRAY['outside', 'park', 'garden', 'playground', 'nature']),
('educational', 'Educational activities', 'activity', ARRAY['learning', 'lesson', 'teaching', 'educational']),
('social', 'Social interaction with others', 'activity', ARRAY['playdate', 'friends', 'other children', 'socializing']),
('reading', 'Reading and books', 'activity', ARRAY['reading', 'book', 'story time', 'stories']),
('music', 'Music and singing', 'activity', ARRAY['singing', 'music', 'songs', 'dancing']),
('screen_time', 'Screen time or media consumption', 'activity', ARRAY['tv', 'tablet', 'video', 'screen', 'watching']);

-- CONTENT_TYPE TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('photo', 'Photo or image shared', 'content_type', ARRAY['photo', 'picture', 'image', 'see attached']),
('video', 'Video content', 'content_type', ARRAY['video', 'recorded', 'clip']),
('voice_note', 'Audio message or voice recording', 'content_type', ARRAY['audio', 'voice note', 'recording']),
('observation', 'Observational report', 'content_type', ARRAY['I noticed', 'observed', 'watching']),
('update', 'Status update', 'content_type', ARRAY['update', 'FYI', 'just to let you know']),
('question', 'Asking a question', 'content_type', ARRAY['?', 'how', 'what', 'when', 'where', 'why', 'should I']),
('professional_update', 'Update from nursery/school/professional', 'content_type', ARRAY['nursery', 'school', 'teacher', 'staff']),
('reminder', 'Reminder or schedule item', 'content_type', ARRAY['reminder', 'dont forget', 'remember', 'tomorrow']);

-- COMMUNICATION_INTENT TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('sharing_moment', 'Sharing a special moment', 'communication_intent', ARRAY['check this out', 'look at', 'so cute', 'amazing']),
('seeking_advice', 'Asking for help or advice', 'communication_intent', ARRAY['should I', 'what do you think', 'help', 'advice', 'worried about']),
('documentation', 'Recording for memory/records', 'communication_intent', ARRAY['for the record', 'documenting', 'noting']),
('celebration', 'Celebrating an achievement', 'communication_intent', ARRAY['yay', 'so proud', 'achieved', 'success', 'hooray']),
('concern', 'Expressing concern', 'communication_intent', ARRAY['worried', 'concerned', 'not sure', 'problem']),
('planning', 'Planning or coordination', 'communication_intent', ARRAY['planning', 'schedule', 'when', 'pick up', 'appointment']),
('achievement', 'Recording an achievement', 'communication_intent', ARRAY['first time', 'achieved', 'did it', 'accomplished', 'finally']);

-- CONTEXT TAGS
INSERT INTO message_tags (tag_name, description, category, examples) VALUES
('nursery', 'At nursery or childcare', 'context', ARRAY['at nursery', 'daycare', 'childcare', 'preschool']),
('home', 'At home', 'context', ARRAY['at home', 'house']),
('outing', 'Out and about', 'context', ARRAY['out', 'trip', 'outing', 'visiting']),
('routine', 'Routine activity', 'context', ARRAY['usual', 'normal', 'routine', 'regular']),
('exceptional', 'Unusual or special event', 'context', ARRAY['unusual', 'special', 'different', 'exception']);

-- Add timestamp
UPDATE message_tags SET updated_at = NOW();
