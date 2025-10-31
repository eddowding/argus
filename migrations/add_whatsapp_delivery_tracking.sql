-- Add WhatsApp delivery tracking to family_invitations table
-- Track whether the WhatsApp message was successfully sent

-- Add whatsapp_sent boolean to track if message was delivered
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS whatsapp_sent BOOLEAN DEFAULT false;

-- Add whatsapp_error to store any error messages
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS whatsapp_error TEXT;

-- Add whatsapp_sent_at timestamp
ALTER TABLE family_invitations
ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ;

-- Create index for faster filtering by delivery status
CREATE INDEX IF NOT EXISTS idx_family_invitations_whatsapp_sent
ON family_invitations(whatsapp_sent);

COMMENT ON COLUMN family_invitations.whatsapp_sent IS 'Whether the WhatsApp invitation message was successfully sent';
COMMENT ON COLUMN family_invitations.whatsapp_error IS 'Error message if WhatsApp delivery failed';
COMMENT ON COLUMN family_invitations.whatsapp_sent_at IS 'Timestamp when WhatsApp message was sent';
