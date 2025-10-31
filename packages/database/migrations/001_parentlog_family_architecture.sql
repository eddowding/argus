-- PocketPoppins Family Architecture Migration
-- Transform single-user GroupBio to multi-family PocketPoppins

-- Family account (billing entity)
CREATE TABLE family_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_by UUID REFERENCES auth.users NOT NULL,
  subscription_status TEXT DEFAULT 'free' CHECK (subscription_status IN ('free', 'premium', 'canceled')),
  billing_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Child profiles (one per family for MVP)
CREATE TABLE child_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_account_id UUID REFERENCES family_accounts NOT NULL,
  name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Family members (text TO shared PocketPoppins number)
CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_account_id UUID REFERENCES family_accounts NOT NULL,
  user_id UUID REFERENCES auth.users NOT NULL,
  whatsapp_phone TEXT UNIQUE NOT NULL, -- Their personal WhatsApp number
  role TEXT NOT NULL DEFAULT 'contributor' CHECK (role IN ('admin', 'contributor')),
  permissions JSONB DEFAULT '{"read_all": false, "write": true}',
  invited_by UUID REFERENCES auth.users,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(family_account_id, user_id)
);

-- Update existing messages table to support families
ALTER TABLE messages ADD COLUMN family_account_id UUID REFERENCES family_accounts;
ALTER TABLE messages ADD COLUMN child_id UUID REFERENCES child_profiles;
ALTER TABLE messages ADD COLUMN sender_user_id UUID REFERENCES auth.users;

-- Update existing message_analysis table
ALTER TABLE message_analysis ADD COLUMN family_account_id UUID REFERENCES family_accounts;
ALTER TABLE message_analysis ADD COLUMN child_id UUID REFERENCES child_profiles;

-- Update existing message_media table
ALTER TABLE message_media ADD COLUMN family_account_id UUID REFERENCES family_accounts;
ALTER TABLE message_media ADD COLUMN child_id UUID REFERENCES child_profiles;

-- Create indexes for family-based queries
CREATE INDEX idx_family_accounts_created_by ON family_accounts(created_by);
CREATE INDEX idx_child_profiles_family ON child_profiles(family_account_id);
CREATE INDEX idx_family_members_family ON family_members(family_account_id);
CREATE INDEX idx_family_members_user ON family_members(user_id);
CREATE INDEX idx_family_members_phone ON family_members(whatsapp_phone);
CREATE INDEX idx_messages_family ON messages(family_account_id, timestamp DESC);
CREATE INDEX idx_messages_child ON messages(child_id, timestamp DESC);
CREATE INDEX idx_analysis_family ON message_analysis(family_account_id);
CREATE INDEX idx_media_family ON message_media(family_account_id);

-- Enable RLS on new tables
ALTER TABLE family_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

-- Family account RLS policies
CREATE POLICY "Family members can view their family account"
  ON family_accounts FOR SELECT
  USING (
    id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can update their family account"
  ON family_accounts FOR UPDATE
  USING (
    id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Child profiles RLS policies
CREATE POLICY "Family members can view their child profiles"
  ON child_profiles FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can manage child profiles"
  ON child_profiles FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Family members RLS policies
CREATE POLICY "Family members can view family member list"
  ON family_members FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members fm
      WHERE fm.user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can manage family members"
  ON family_members FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Updated message RLS policies (permission-based)
DROP POLICY IF EXISTS "Users can view own messages" ON messages;
CREATE POLICY "Family message access" ON messages
FOR SELECT TO authenticated
USING (
  family_account_id IN (
    SELECT family_account_id FROM family_members
    WHERE user_id = auth.uid()
    AND (
      role = 'admin'
      OR (role = 'contributor' AND messages.sender_user_id = auth.uid())
      OR (role = 'contributor' AND messages.classification @> '["milestone"]')
    )
  )
);

-- Updated analysis RLS policies
DROP POLICY IF EXISTS "Users can view own analysis" ON message_analysis;
CREATE POLICY "Family analysis access" ON message_analysis
FOR SELECT TO authenticated
USING (
  family_account_id IN (
    SELECT family_account_id FROM family_members
    WHERE user_id = auth.uid()
    AND (
      role = 'admin'
      OR (role = 'contributor' AND message_analysis.user_id = auth.uid())
    )
  )
);

-- Updated media RLS policies
DROP POLICY IF EXISTS "Users can view own media" ON message_media;
CREATE POLICY "Family media access" ON message_media
FOR SELECT TO authenticated
USING (
  family_account_id IN (
    SELECT family_account_id FROM family_members
    WHERE user_id = auth.uid()
    AND (
      role = 'admin'
      OR (role = 'contributor' AND message_media.user_id = auth.uid())
    )
  )
);

-- Service role policies for new tables
CREATE POLICY "Service role has full access to family_accounts"
  ON family_accounts FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to child_profiles"
  ON child_profiles FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to family_members"
  ON family_members FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Triggers for updated_at timestamps
CREATE TRIGGER update_family_accounts_updated_at BEFORE UPDATE ON family_accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_child_profiles_updated_at BEFORE UPDATE ON child_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_family_members_updated_at BEFORE UPDATE ON family_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to find family member by phone number
CREATE OR REPLACE FUNCTION find_family_member_by_phone(phone TEXT)
RETURNS TABLE(family_account_id UUID, user_id UUID, role TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT fm.family_account_id, fm.user_id, fm.role
  FROM family_members fm
  WHERE fm.whatsapp_phone = phone
  AND fm.joined_at IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create family account and first child profile
CREATE OR REPLACE FUNCTION create_family_account(
  user_id UUID,
  child_name TEXT,
  child_birth_date DATE,
  user_phone TEXT
)
RETURNS UUID AS $$
DECLARE
  family_id UUID;
  child_id UUID;
BEGIN
  -- Create family account
  INSERT INTO family_accounts (created_by)
  VALUES (user_id)
  RETURNING id INTO family_id;

  -- Create child profile
  INSERT INTO child_profiles (family_account_id, name, birth_date)
  VALUES (family_id, child_name, child_birth_date)
  RETURNING id INTO child_id;

  -- Add user as admin
  INSERT INTO family_members (family_account_id, user_id, whatsapp_phone, role, joined_at)
  VALUES (family_id, user_id, user_phone, 'admin', NOW());

  RETURN family_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;