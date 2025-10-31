-- Fix admin_audit_log foreign key constraints to allow user deletion
-- The audit log should preserve records even after users are deleted
-- This was blocking auth.users deletion because the audit log we just created referenced the target user

-- Drop existing foreign key constraints
ALTER TABLE admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_admin_user_id_fkey;
ALTER TABLE admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_target_user_id_fkey;

-- Recreate with SET NULL on delete (preserve audit log even after user deletion)
ALTER TABLE admin_audit_log
ADD CONSTRAINT admin_audit_log_admin_user_id_fkey
FOREIGN KEY (admin_user_id) REFERENCES auth.users(id)
ON DELETE SET NULL;

ALTER TABLE admin_audit_log
ADD CONSTRAINT admin_audit_log_target_user_id_fkey
FOREIGN KEY (target_user_id) REFERENCES auth.users(id)
ON DELETE SET NULL;

COMMENT ON CONSTRAINT admin_audit_log_admin_user_id_fkey ON admin_audit_log IS 'Admin user reference - set to NULL if user is deleted to preserve audit trail';
COMMENT ON CONSTRAINT admin_audit_log_target_user_id_fkey ON admin_audit_log IS 'Target user reference - set to NULL if user is deleted to preserve audit trail';
