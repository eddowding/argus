-- Phone-first invitation system migration
-- Adds phone number as primary identifier and magic tokens for one-click acceptance

-- Add new columns to family_invitations
ALTER TABLE family_invitations
  ADD COLUMN IF NOT EXISTS phone_number TEXT,
  ADD COLUMN IF NOT EXISTS magic_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS invited_by UUID REFERENCES auth.users(id);

-- Make email optional (for notifications only)
ALTER TABLE family_invitations
  ALTER COLUMN email DROP NOT NULL;

-- Update status enum to include new states
ALTER TABLE family_invitations
  DROP CONSTRAINT IF EXISTS family_invitations_status_check;

ALTER TABLE family_invitations
  ADD CONSTRAINT family_invitations_status_check
  CHECK (status IN ('pending', 'sent', 'accepted', 'expired', 'cancelled'));

-- Create index for phone-based lookups
CREATE INDEX IF NOT EXISTS idx_family_invitations_phone ON family_invitations(phone_number);
CREATE INDEX IF NOT EXISTS idx_family_invitations_magic_token ON family_invitations(magic_token);

-- Ensure only one pending invitation per phone per family
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_invitation
  ON family_invitations(phone_number, family_account_id)
  WHERE status IN ('pending', 'sent');

-- Function to generate magic tokens (URL-safe)
CREATE OR REPLACE FUNCTION generate_magic_token() RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..32 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Function to verify magic token
CREATE OR REPLACE FUNCTION verify_magic_token(token_param TEXT)
RETURNS TABLE(
  family_account_id UUID,
  phone_number TEXT,
  email TEXT,
  name TEXT,
  role TEXT,
  invited_by UUID,
  inviter_name TEXT,
  child_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    fi.family_account_id,
    fi.phone_number,
    fi.email,
    fi.name,
    fi.role,
    fi.invited_by,
    p.full_name as inviter_name,
    c.name as child_name
  FROM family_invitations fi
  LEFT JOIN profiles p ON fi.invited_by = p.id
  LEFT JOIN child_profiles c ON fi.family_account_id = c.family_account_id
  WHERE fi.magic_token = token_param
    AND fi.expires_at > NOW()
    AND fi.used_at IS NULL
    AND fi.status IN ('pending', 'sent')
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark magic token as used
CREATE OR REPLACE FUNCTION use_magic_token(token_param TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE family_invitations
  SET used_at = NOW(),
      status = 'accepted',
      updated_at = NOW()
  WHERE magic_token = token_param
    AND expires_at > NOW()
    AND used_at IS NULL;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
