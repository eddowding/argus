-- Final fix for hard_delete_user - handles being called BEFORE auth.users deletion
-- This is the correct order: delete data first, then delete from auth.users
-- Many tables have NO ACTION constraints that prevent auth deletion if records exist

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
  family_invitations_count INT;
  cms_pages_count INT;
BEGIN
  -- Get user email BEFORE any deletion (user still exists in auth.users)
  SELECT email INTO user_email FROM auth.users WHERE id = target_user_id;
  SELECT email INTO admin_email FROM auth.users WHERE id = admin_id;

  -- If user not found in auth, use placeholder
  IF user_email IS NULL THEN
    user_email := 'deleted-user-' || target_user_id::text;
  END IF;

  -- Count records before deletion
  SELECT COALESCE(COUNT(*), 0) INTO messages_count FROM messages WHERE user_id = target_user_id OR sender_user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO analysis_count FROM message_analysis WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO media_count FROM message_media WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO sessions_count FROM whatsapp_sessions WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO family_members_count FROM family_members WHERE user_id = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO family_invitations_count FROM family_invitations WHERE invited_by = target_user_id;
  SELECT COALESCE(COUNT(*), 0) INTO cms_pages_count FROM cms_pages WHERE created_by = target_user_id;

  -- Delete all associated data in correct order (respecting foreign keys)
  -- Start with tables that have no dependencies
  DELETE FROM message_media WHERE user_id = target_user_id;
  DELETE FROM message_analysis WHERE user_id = target_user_id;
  DELETE FROM messages WHERE user_id = target_user_id OR sender_user_id = target_user_id;
  DELETE FROM whatsapp_sessions WHERE user_id = target_user_id;

  -- Family-related tables
  DELETE FROM family_invitations WHERE invited_by = target_user_id;
  DELETE FROM family_members WHERE user_id = target_user_id OR invited_by = target_user_id;
  DELETE FROM family_accounts WHERE created_by = target_user_id;

  -- Other user-created content
  DELETE FROM cms_pages WHERE created_by = target_user_id;
  DELETE FROM system_prompts WHERE created_by = target_user_id;

  -- Finally delete the profile
  DELETE FROM profiles WHERE id = target_user_id;

  -- Build result object
  deleted_counts := jsonb_build_object(
    'messages', messages_count,
    'analysis', analysis_count,
    'media', media_count,
    'sessions', sessions_count,
    'family_members', family_members_count,
    'family_invitations', family_invitations_count,
    'cms_pages', cms_pages_count
  );

  -- Log the action
  INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_user_id, target_email, reason, metadata)
  VALUES (admin_id, admin_email, 'hard_delete_user', target_user_id, user_email, reason, deleted_counts);

  RETURN deleted_counts;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION hard_delete_user IS 'Permanently delete user and all associated data. Call this BEFORE deleting from auth.users.';
