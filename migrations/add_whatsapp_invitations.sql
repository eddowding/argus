-- Add WhatsApp invitation support to family_invitations table
-- This allows invitations to be sent via WhatsApp without requiring email

-- Add phone column for WhatsApp invitations
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS phone TEXT;

-- Add invitation_type column to distinguish web vs WhatsApp invites
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS invitation_type TEXT DEFAULT 'web' CHECK (invitation_type IN ('web', 'whatsapp'));

-- Create index for phone lookups
CREATE INDEX IF NOT EXISTS idx_family_invitations_phone
ON family_invitations(phone);

-- Update email column to be nullable (not required for WhatsApp invites)
ALTER TABLE family_invitations
ALTER COLUMN email DROP NOT NULL;

COMMENT ON COLUMN family_invitations.phone IS 'Phone number for WhatsApp-only invitations (E.164 format)';
COMMENT ON COLUMN family_invitations.invitation_type IS 'Type of invitation: web (email) or whatsapp (phone)';
