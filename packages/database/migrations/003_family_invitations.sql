-- Family invitations table for email-based invitation system

CREATE TABLE family_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_account_id UUID REFERENCES family_accounts NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'contributor')),
  verification_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Verification codes table for phone verification
CREATE TABLE verification_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_family_invitations_family ON family_invitations(family_account_id);
CREATE INDEX idx_family_invitations_email ON family_invitations(email);
CREATE INDEX idx_family_invitations_code ON family_invitations(verification_code);
CREATE INDEX idx_verification_codes_email ON verification_codes(email);
CREATE INDEX idx_verification_codes_phone ON verification_codes(phone);
CREATE INDEX idx_verification_codes_code ON verification_codes(code);

-- Enable RLS
ALTER TABLE family_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_codes ENABLE ROW LEVEL SECURITY;

-- RLS policies for family invitations
CREATE POLICY "Family admins can manage invitations"
  ON family_invitations FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Public access for verification (handled by service role)
CREATE POLICY "Service role has full access to family_invitations"
  ON family_invitations FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role has full access to verification_codes"
  ON verification_codes FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Triggers for updated_at
CREATE TRIGGER update_family_invitations_updated_at BEFORE UPDATE ON family_invitations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_verification_codes_updated_at BEFORE UPDATE ON verification_codes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to verify invitation code
CREATE OR REPLACE FUNCTION verify_invitation_code(
  email_param TEXT,
  code_param TEXT
)
RETURNS TABLE(family_account_id UUID, role TEXT, name TEXT, invited_by UUID) AS $$
BEGIN
  RETURN QUERY
  SELECT fi.family_account_id, fi.role, fi.name, fi.invited_by
  FROM family_invitations fi
  WHERE fi.email = email_param
    AND fi.verification_code = code_param
    AND fi.expires_at > NOW()
    AND fi.used_at IS NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark invitation as used
CREATE OR REPLACE FUNCTION use_invitation_code(
  email_param TEXT,
  code_param TEXT
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE family_invitations
  SET used_at = NOW(), updated_at = NOW()
  WHERE email = email_param
    AND verification_code = code_param
    AND expires_at > NOW()
    AND used_at IS NULL;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;