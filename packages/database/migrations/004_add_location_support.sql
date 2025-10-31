-- Add location support to messages table
-- Stores GPS coordinates when users share their location via WhatsApp

-- Add location columns to messages table
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS location_latitude DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS location_longitude DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS location_name TEXT,
ADD COLUMN IF NOT EXISTS location_address TEXT;

-- Create index for location queries (useful for "messages near this location")
CREATE INDEX IF NOT EXISTS idx_messages_location ON messages(location_latitude, location_longitude)
WHERE location_latitude IS NOT NULL AND location_longitude IS NOT NULL;

-- Add helpful comments
COMMENT ON COLUMN messages.location_latitude IS 'Latitude coordinate when user shares location (e.g., 51.5074)';
COMMENT ON COLUMN messages.location_longitude IS 'Longitude coordinate when user shares location (e.g., -0.1278)';
COMMENT ON COLUMN messages.location_name IS 'Optional location name from WhatsApp (e.g., "Hyde Park")';
COMMENT ON COLUMN messages.location_address IS 'Optional address from WhatsApp location data';
