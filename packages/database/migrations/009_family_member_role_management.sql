-- Migration: Family Member Role Management
-- Allow family admins to change member roles between admin and contributor

-- Function to change a family member's role
CREATE OR REPLACE FUNCTION change_family_member_role(
  p_target_user_id UUID,
  p_new_role TEXT,
  p_requesting_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_family_id UUID;
  v_requesting_role TEXT;
  v_admin_count INTEGER;
  v_target_current_role TEXT;
BEGIN
  -- Validate role value
  IF p_new_role NOT IN ('admin', 'contributor') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Invalid role. Must be either admin or contributor'
    );
  END IF;

  -- Get requesting user's membership and verify they're an admin
  SELECT family_account_id, role
  INTO v_family_id, v_requesting_role
  FROM family_members
  WHERE user_id = p_requesting_user_id;

  IF v_family_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Requesting user is not part of any family'
    );
  END IF;

  IF v_requesting_role != 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Only family admins can change member roles'
    );
  END IF;

  -- Get target user's current role and verify they're in the same family
  SELECT role
  INTO v_target_current_role
  FROM family_members
  WHERE user_id = p_target_user_id
    AND family_account_id = v_family_id;

  IF v_target_current_role IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Target user not found in your family'
    );
  END IF;

  -- Prevent users from changing their own role
  IF p_target_user_id = p_requesting_user_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'You cannot change your own role'
    );
  END IF;

  -- If trying to demote an admin to contributor, check there will be at least one admin remaining
  IF v_target_current_role = 'admin' AND p_new_role = 'contributor' THEN
    SELECT COUNT(*)
    INTO v_admin_count
    FROM family_members
    WHERE family_account_id = v_family_id
      AND role = 'admin';

    IF v_admin_count <= 1 THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Cannot demote the last admin. Promote another member first'
      );
    END IF;
  END IF;

  -- Update the role
  UPDATE family_members
  SET role = p_new_role,
      updated_at = NOW()
  WHERE user_id = p_target_user_id
    AND family_account_id = v_family_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Role updated successfully',
    'old_role', v_target_current_role,
    'new_role', p_new_role
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION change_family_member_role(UUID, TEXT, UUID) TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION change_family_member_role IS
'Allows family admins to change member roles between admin and contributor. Validates permissions and ensures at least one admin remains.';
