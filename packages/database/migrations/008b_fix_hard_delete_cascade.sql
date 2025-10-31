-- Fix hard_delete_user to handle cases where auth.users deletion already cascaded
-- This handles the case where deleting from auth.users CASCADE deletes the profile first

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
  profile_exists BOOLEAN;
BEGIN
  -- Get admin email (user may already be deleted from auth.users)
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  -- Check if profile still exists (may have been cascade deleted)
  SELECT EXISTS(SELECT 1 FROM profiles WHERE id = target_user_id) INTO profile_exists;

  -- If profile doesn't exist, try to get email from recent audit logs or set to 'unknown'
  IF profile_exists THEN
    SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
    IF user_email IS NULL THEN
      user_email := 'deleted-user-' || target_user_id::text;
    END IF;
  ELSE
    -- Profile already deleted (likely cascade from auth.users)
    user_email := 'deleted-user-' || target_user_id::text;
  END IF;

  -- Count records before deletion (these may already be 0 if cascade deleted)
  SELECT COALESCE(COUNT(*), 0) INTO messages_count FROM messages WHERE user_id = target_user_id OR sender_user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO analysis_count FROM message_analysis WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO media_count FROM message_media WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO sessions_count FROM whatsapp_sessions WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO family_members_count FROM family_members WHERE user_id = target_user_id;

  -- Delete all associated data (if not already deleted)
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
    'family_members', family_members_count,
    'profile_existed', profile_exists
  );

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email, reason, metadata)
  VALUES (admin_id, admin_email, 'hard_delete_user', target_user_id, user_email, reason, deleted_counts);

  RETURN deleted_counts;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION hard_delete_user IS 'Permanently delete user and all associated data. Handles cascade deletion from auth.users.';
