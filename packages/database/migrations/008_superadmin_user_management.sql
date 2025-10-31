-- Superadmin User Management Migration
-- Adds suspension functionality and cascade delete support

-- Add user status tracking to profiles
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted'));

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS suspended_by UUID REFERENCES auth.users;

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS suspension_reason TEXT;

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users;

-- Add index for status queries
CREATE INDEX IF NOT EXISTS idx_profiles_status ON profiles(status);

-- Add user metadata to auth.users (using user_metadata)
-- This is handled at the application level via auth.admin.updateUserById

-- Create admin audit log table
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_user_id UUID REFERENCES auth.users NOT NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL, -- 'suspend_user', 'unsuspend_user', 'delete_user', etc.
  target_user_id UUID REFERENCES auth.users,
  target_email TEXT,
  reason TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for audit queries
CREATE INDEX IF NOT EXISTS idx_audit_admin ON admin_audit_log(admin_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_target ON admin_audit_log(target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON admin_audit_log(action, created_at DESC);

-- Enable RLS on audit log
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Only service role can read/write audit logs (admins access via API)
CREATE POLICY "Service role has full access to audit log"
  ON admin_audit_log FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Function to suspend a user
CREATE OR REPLACE FUNCTION suspend_user(
  target_user_id UUID,
  admin_id UUID,
  reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  user_email TEXT;
  admin_email TEXT;
BEGIN
  -- Get user emails
  SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  IF user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Update profile
  UPDATE profiles
  SET
    status = 'suspended',
    suspended_at = NOW(),
    suspended_by = admin_id,
    suspension_reason = reason,
    updated_at = NOW()
  WHERE id = target_user_id;

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email, reason)
  VALUES (admin_id, admin_email, 'suspend_user', target_user_id, user_email, reason);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to unsuspend a user
CREATE OR REPLACE FUNCTION unsuspend_user(
  target_user_id UUID,
  admin_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  user_email TEXT;
  admin_email TEXT;
BEGIN
  -- Get user emails
  SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  IF user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Update profile
  UPDATE profiles
  SET
    status = 'active',
    suspended_at = NULL,
    suspended_by = NULL,
    suspension_reason = NULL,
    updated_at = NOW()
  WHERE id = target_user_id;

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email)
  VALUES (admin_id, admin_email, 'unsuspend_user', target_user_id, user_email);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to soft delete a user (marks as deleted but preserves data)
CREATE OR REPLACE FUNCTION soft_delete_user(
  target_user_id UUID,
  admin_id UUID,
  reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  user_email TEXT;
  admin_email TEXT;
BEGIN
  -- Get user emails
  SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  IF user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Update profile
  UPDATE profiles
  SET
    status = 'deleted',
    deleted_at = NOW(),
    deleted_by = admin_id,
    updated_at = NOW()
  WHERE id = target_user_id;

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email, reason)
  VALUES (admin_id, admin_email, 'soft_delete_user', target_user_id, user_email, reason);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to hard delete a user and all associated data (CASCADE)
CREATE OR REPLACE FUNCTION hard_delete_user(
  target_user_id UUID,
  admin_id UUID,
  reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  user_email TEXT;
  admin_email TEXT;
  deleted_counts JSONB;
  messages_count INT;
  analysis_count INT;
  media_count INT;
  sessions_count INT;
  family_members_count INT;
BEGIN
  -- Get user emails
  SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  IF user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Count records before deletion
  SELECT COUNT(*) INTO messages_count FROM messages WHERE user_id = target_user_id OR sender_user_id = target_user_id;
  SELECT COUNT(*) INTO analysis_count FROM message_analysis WHERE user_id = target_user_id;
  SELECT COUNT(*) INTO media_count FROM message_media WHERE user_id = target_user_id;
  SELECT COUNT(*) INTO sessions_count FROM whatsapp_sessions WHERE user_id = target_user_id;
  SELECT COUNT(*) INTO family_members_count FROM family_members WHERE user_id = target_user_id;

  -- Delete all associated data (cascading)
  DELETE FROM message_media WHERE user_id = target_user_id;
  DELETE FROM message_analysis WHERE user_id = target_user_id;
  DELETE FROM messages WHERE user_id = target_user_id OR sender_user_id = target_user_id;
  DELETE FROM whatsapp_sessions WHERE user_id = target_user_id;
  DELETE FROM family_members WHERE user_id = target_user_id;
  DELETE FROM family_accounts WHERE created_by = target_user_id;
  DELETE FROM profiles WHERE id = target_user_id;

  -- Build result object
  deleted_counts := jsonb_build_object(
    'messages', messages_count,
    'analysis', analysis_count,
    'media', media_count,
    'sessions', sessions_count,
    'family_members', family_members_count
  );

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email, reason, metadata)
  VALUES (admin_id, admin_email, 'hard_delete_user', target_user_id, user_email, reason, deleted_counts);

  RETURN deleted_counts;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user statistics for admin view
CREATE OR REPLACE FUNCTION get_user_admin_stats(target_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'messages_count', (SELECT COUNT(*) FROM messages WHERE user_id = target_user_id),
    'analysis_count', (SELECT COUNT(*) FROM message_analysis WHERE user_id = target_user_id),
    'media_count', (SELECT COUNT(*) FROM message_media WHERE user_id = target_user_id),
    'family_members_count', (SELECT COUNT(*) FROM family_members WHERE user_id = target_user_id),
    'last_message', (SELECT MAX(timestamp) FROM messages WHERE user_id = target_user_id)
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update RLS policies to exclude suspended/deleted users from normal operations
-- Users with suspended/deleted status cannot access their data
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id AND status = 'active');

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id AND status = 'active')
  WITH CHECK (auth.uid() = id AND status = 'active');

-- Messages: suspended/deleted users cannot access
DROP POLICY IF EXISTS "Users can view own messages" ON messages;
CREATE POLICY "Users can view own messages"
  ON messages FOR SELECT
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    )
  );

-- Analysis: suspended/deleted users cannot access
DROP POLICY IF EXISTS "Users can view own analysis" ON message_analysis;
CREATE POLICY "Users can view own analysis"
  ON message_analysis FOR SELECT
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    )
  );

-- Media: suspended/deleted users cannot access
DROP POLICY IF EXISTS "Users can view own media" ON message_media;
CREATE POLICY "Users can view own media"
  ON message_media FOR SELECT
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    )
  );

-- Sessions: suspended/deleted users cannot access
DROP POLICY IF EXISTS "Users can manage own sessions" ON whatsapp_sessions;
CREATE POLICY "Users can manage own sessions"
  ON whatsapp_sessions FOR ALL
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    )
  );

-- Add comments for documentation
COMMENT ON COLUMN profiles.status IS 'User account status: active, suspended, or deleted';
COMMENT ON COLUMN profiles.suspended_at IS 'Timestamp when user was suspended';
COMMENT ON COLUMN profiles.suspended_by IS 'Admin user who suspended this account';
COMMENT ON COLUMN profiles.suspension_reason IS 'Reason provided for suspension';
COMMENT ON TABLE admin_audit_log IS 'Audit trail of all administrative actions';
COMMENT ON FUNCTION suspend_user IS 'Suspend a user account (soft block)';
COMMENT ON FUNCTION unsuspend_user IS 'Reactivate a suspended user account';
COMMENT ON FUNCTION soft_delete_user IS 'Mark user as deleted without removing data';
COMMENT ON FUNCTION hard_delete_user IS 'Permanently delete user and all associated data';
