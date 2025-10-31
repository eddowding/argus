-- GroupBio Single User MVP Schema
-- Designed for individual WhatsApp message capture with RLS

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users extended profile
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users PRIMARY KEY,
  whatsapp_connected BOOLEAN DEFAULT FALSE,
  whatsapp_phone TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- WhatsApp session storage (one per user)
CREATE TABLE IF NOT EXISTS whatsapp_sessions (
  user_id UUID REFERENCES auth.users PRIMARY KEY,
  credentials JSONB,
  keys JSONB,
  connection_status TEXT DEFAULT 'disconnected' CHECK (connection_status IN ('disconnected', 'connecting', 'connected', 'qr_pending')),
  last_connected TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  content TEXT,
  message_type TEXT DEFAULT 'text',
  is_from_me BOOLEAN DEFAULT FALSE,
  timestamp TIMESTAMPTZ NOT NULL,
  raw_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Canonical tag taxonomy for consistent classification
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

-- Message analysis
CREATE TABLE IF NOT EXISTS message_analysis (
  message_id TEXT REFERENCES messages(id) PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  classification TEXT[], -- ['link', 'question', 'decision', 'action']
  sentiment JSONB, -- {score: 0.8, magnitude: 0.5, label: 'positive'}
  entities JSONB[], -- extracted entities
  metadata JSONB,
  confidence_score FLOAT, -- 0.0 to 1.0 confidence from LLM
  llm_model TEXT, -- Which model performed the analysis (e.g., 'gemini-2.0-flash')
  analyzed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Message media (for audio, video, images, documents)
CREATE TABLE IF NOT EXISTS message_media (
  message_id TEXT REFERENCES messages(id) PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  media_type TEXT NOT NULL, -- 'audio', 'video', 'image', 'document', 'sticker'
  file_path TEXT NOT NULL,
  mimetype TEXT,
  file_size BIGINT,
  caption TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_messages_user_timestamp ON messages(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender);
CREATE INDEX IF NOT EXISTS idx_messages_is_from_me ON messages(is_from_me);
CREATE INDEX IF NOT EXISTS idx_analysis_user ON message_analysis(user_id);
CREATE INDEX IF NOT EXISTS idx_analysis_classification ON message_analysis USING GIN(classification);
CREATE INDEX IF NOT EXISTS idx_analysis_confidence ON message_analysis(confidence_score);
CREATE INDEX IF NOT EXISTS idx_media_user ON message_media(user_id);
CREATE INDEX IF NOT EXISTS idx_media_type ON message_media(media_type);
CREATE INDEX IF NOT EXISTS idx_tags_active ON message_tags(is_active);
CREATE INDEX IF NOT EXISTS idx_tags_category ON message_tags(category);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_tags ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Users can only access their own data
CREATE POLICY "Users can view own profile"
  ON profiles FOR ALL
  USING (auth.uid() = id);

CREATE POLICY "Users can manage own sessions"
  ON whatsapp_sessions FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own messages"
  ON messages FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own analysis"
  ON message_analysis FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own media"
  ON message_media FOR ALL
  USING (auth.uid() = user_id);

-- Service role policies (for backend operations)
CREATE POLICY "Service role has full access to profiles"
  ON profiles FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to sessions"
  ON whatsapp_sessions FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to messages"
  ON messages FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to analysis"
  ON message_analysis FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to media"
  ON message_media FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Tags are readable by all authenticated users, writable by service role only
CREATE POLICY "All users can view tags"
  ON message_tags FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Service role can manage tags"
  ON message_tags FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_whatsapp_sessions_updated_at BEFORE UPDATE ON whatsapp_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_message_tags_updated_at BEFORE UPDATE ON message_tags
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id)
  VALUES (new.id);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- CMS Pages (for privacy, terms, and other content pages)
CREATE TABLE IF NOT EXISTS cms_pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL, -- Markdown content
  version INTEGER NOT NULL DEFAULT 1,
  created_by UUID REFERENCES auth.users,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT cms_pages_slug_version_unique UNIQUE(slug, version)
);

-- Indexes for CMS pages
CREATE INDEX IF NOT EXISTS idx_cms_pages_slug ON cms_pages(slug);
CREATE INDEX IF NOT EXISTS idx_cms_pages_slug_version ON cms_pages(slug, version DESC);
CREATE INDEX IF NOT EXISTS idx_cms_pages_created_at ON cms_pages(created_at DESC);

-- Enable RLS for CMS pages
ALTER TABLE cms_pages ENABLE ROW LEVEL SECURITY;

-- Anyone can read CMS pages (including anonymous users)
CREATE POLICY "Anyone can view cms pages"
  ON cms_pages FOR SELECT
  USING (true);

-- Only authenticated users can create/update CMS pages
CREATE POLICY "Authenticated users can manage cms pages"
  ON cms_pages FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Service role has full access
CREATE POLICY "Service role has full access to cms pages"
  ON cms_pages FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');