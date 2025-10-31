-- Migration: Password Reset Tokens Table
-- Purpose: Store secure password reset tokens independent of Supabase auth
-- Date: 2025-10-18

-- Create password_reset_tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address TEXT,
  user_agent TEXT
);

-- Create index on token for fast lookups
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);

-- Create index on user_id for cleanup
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);

-- Create index on expires_at for cleanup queries
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

-- RLS Policies (service role only - users shouldn't access this directly)
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;

-- Service role can do everything
CREATE POLICY "Service role has full access to password_reset_tokens"
  ON password_reset_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Function to clean up expired tokens (run periodically)
CREATE OR REPLACE FUNCTION cleanup_expired_password_reset_tokens()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM password_reset_tokens
  WHERE expires_at < NOW()
    OR used_at IS NOT NULL AND used_at < NOW() - INTERVAL '24 hours';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create a password reset token
CREATE OR REPLACE FUNCTION create_password_reset_token(
  p_email TEXT,
  p_token TEXT,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS TABLE (
  token_id UUID,
  user_id UUID,
  expires_at TIMESTAMPTZ
) AS $$
DECLARE
  v_user_id UUID;
  v_token_id UUID;
  v_expires_at TIMESTAMPTZ;
BEGIN
  -- Find user by email
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = p_email
  LIMIT 1;

  -- If user doesn't exist, return empty (don't reveal this to caller for security)
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Set expiration to 60 minutes from now
  v_expires_at := NOW() + INTERVAL '60 minutes';

  -- Invalidate any existing unused tokens for this user
  UPDATE password_reset_tokens
  SET used_at = NOW()
  WHERE user_id = v_user_id
    AND used_at IS NULL
    AND expires_at > NOW();

  -- Create new token
  INSERT INTO password_reset_tokens (
    user_id,
    email,
    token,
    expires_at,
    ip_address,
    user_agent
  ) VALUES (
    v_user_id,
    p_email,
    p_token,
    v_expires_at,
    p_ip_address,
    p_user_agent
  )
  RETURNING id, user_id, expires_at
  INTO v_token_id, v_user_id, v_expires_at;

  RETURN QUERY SELECT v_token_id, v_user_id, v_expires_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to verify and consume a password reset token
CREATE OR REPLACE FUNCTION verify_password_reset_token(
  p_token TEXT
)
RETURNS TABLE (
  is_valid BOOLEAN,
  user_id UUID,
  email TEXT
) AS $$
DECLARE
  v_token_record RECORD;
BEGIN
  -- Find the token
  SELECT
    prt.id,
    prt.user_id,
    prt.email,
    prt.expires_at,
    prt.used_at
  INTO v_token_record
  FROM password_reset_tokens prt
  WHERE prt.token = p_token;

  -- Token doesn't exist
  IF v_token_record IS NULL THEN
    RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  -- Token already used
  IF v_token_record.used_at IS NOT NULL THEN
    RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  -- Token expired
  IF v_token_record.expires_at < NOW() THEN
    RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  -- Token is valid - mark as used
  UPDATE password_reset_tokens
  SET used_at = NOW()
  WHERE id = v_token_record.id;

  -- Return success
  RETURN QUERY SELECT TRUE, v_token_record.user_id, v_token_record.email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions to service role
GRANT EXECUTE ON FUNCTION cleanup_expired_password_reset_tokens() TO service_role;
GRANT EXECUTE ON FUNCTION create_password_reset_token(TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION verify_password_reset_token(TEXT) TO service_role;

-- Add comment
COMMENT ON TABLE password_reset_tokens IS 'Stores secure password reset tokens independent of Supabase auth system';
COMMENT ON FUNCTION create_password_reset_token IS 'Creates a new password reset token for a user, invalidating any existing unused tokens';
COMMENT ON FUNCTION verify_password_reset_token IS 'Verifies a password reset token and marks it as used if valid';
COMMENT ON FUNCTION cleanup_expired_password_reset_tokens IS 'Cleans up expired and used password reset tokens';
