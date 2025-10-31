-- Add missing columns to family_invitations table

-- Add invited_by column to track who sent the invitation
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS invited_by UUID REFERENCES auth.users(id);

-- Add status column to track invitation state
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'accepted', 'expired', 'cancelled'));

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_family_invitations_email ON family_invitations(email);
CREATE INDEX IF NOT EXISTS idx_family_invitations_family_account ON family_invitations(family_account_id);
CREATE INDEX IF NOT EXISTS idx_family_invitations_status ON family_invitations(status);

-- Update existing records to have 'pending' status if null
UPDATE family_invitations SET status = 'pending' WHERE status IS NULL;

COMMENT ON COLUMN family_invitations.invited_by IS 'User ID of the family member who sent the invitation';
COMMENT ON COLUMN family_invitations.status IS 'Current status of the invitation (pending, sent, accepted, expired, cancelled)';