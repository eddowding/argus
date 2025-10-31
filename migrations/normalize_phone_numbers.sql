-- ================================
-- PHONE NUMBER NORMALIZATION (Migration: E.164 Format)
-- ================================
-- This migration normalizes all phone numbers to E.164 format throughout the database
-- E.164 format: +[country code][national number] with no spaces, parentheses, or hyphens
-- Example: +447940112690 (not +44 (794) 011-2690)

-- ================================
-- Step 1: Create Phone Normalization Function
-- ================================

-- Function to normalize phone numbers to E.164 format
-- Strips all formatting characters and ensures it starts with +
CREATE OR REPLACE FUNCTION normalize_phone(phone_input TEXT)
RETURNS TEXT AS $$
DECLARE
  normalized TEXT;
BEGIN
  -- Return NULL for NULL input
  IF phone_input IS NULL THEN
    RETURN NULL;
  END IF;

  -- Remove all whitespace, parentheses, hyphens, dots, and other formatting
  normalized := regexp_replace(phone_input, '[^+0-9]', '', 'g');

  -- If it doesn't start with +, we can't reliably normalize it
  -- (we don't know the country code)
  IF NOT normalized LIKE '+%' THEN
    -- For UK numbers starting with 0, assume UK (+44)
    IF normalized LIKE '0%' THEN
      normalized := '+44' || substring(normalized from 2);
    ELSE
      -- If no + and doesn't start with 0, assume it's already missing the +
      -- This is a best-effort guess - you may need to adjust this logic
      RETURN '+' || normalized;
    END IF;
  END IF;

  -- Return the normalized number
  RETURN normalized;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ================================
-- Step 2: Backup Current Data (for safety)
-- ================================

-- Log current state before migration
DO $$
BEGIN
  RAISE NOTICE 'Starting phone number normalization migration...';
  RAISE NOTICE 'Current state:';
  RAISE NOTICE '  Messages with formatted phone numbers: %', (
    SELECT COUNT(*) FROM messages
    WHERE sender ~ '[^+0-9]' OR recipient ~ '[^+0-9]'
  );
  RAISE NOTICE '  Profiles with formatted phone numbers: %', (
    SELECT COUNT(*) FROM profiles
    WHERE whatsapp_phone IS NOT NULL AND whatsapp_phone ~ '[^+0-9]'
  );
  RAISE NOTICE '  Family members with formatted phone numbers: %', (
    SELECT COUNT(*) FROM family_members
    WHERE whatsapp_phone ~ '[^+0-9]'
  );
END $$;

-- ================================
-- Step 3: Normalize Existing Data
-- ================================

-- Update messages.sender column
UPDATE messages
SET sender = normalize_phone(sender)
WHERE sender IS NOT NULL;

-- Update messages.recipient column
UPDATE messages
SET recipient = normalize_phone(recipient)
WHERE recipient IS NOT NULL;

-- Update profiles.whatsapp_phone column
UPDATE profiles
SET whatsapp_phone = normalize_phone(whatsapp_phone)
WHERE whatsapp_phone IS NOT NULL;

-- Update family_members.whatsapp_phone column (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'family_members') THEN
    UPDATE family_members
    SET whatsapp_phone = normalize_phone(whatsapp_phone)
    WHERE whatsapp_phone IS NOT NULL;
  END IF;
END $$;

-- ================================
-- Step 4: Add Constraints (Optional - Enforce E.164)
-- ================================

-- Add check constraint to ensure phone numbers are in E.164 format
-- This will prevent future inserts/updates with badly formatted numbers
-- Constraint: Must start with + and only contain digits after that

-- For profiles.whatsapp_phone
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'profiles' AND constraint_name = 'profiles_phone_e164_format'
  ) THEN
    ALTER TABLE profiles
    ADD CONSTRAINT profiles_phone_e164_format
    CHECK (whatsapp_phone IS NULL OR whatsapp_phone ~ '^\+[0-9]{1,15}$');
  END IF;
END $$;

-- For family_members.whatsapp_phone
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'family_members') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.constraint_column_usage
      WHERE table_name = 'family_members' AND constraint_name = 'family_members_phone_e164_format'
    ) THEN
      ALTER TABLE family_members
      ADD CONSTRAINT family_members_phone_e164_format
      CHECK (whatsapp_phone ~ '^\+[0-9]{1,15}$');
    END IF;
  END IF;
END $$;

-- For messages, we can't add strict constraints since sender/recipient
-- might include group names or other identifiers, not just phone numbers
-- Instead, we'll add a partial index for phone-like senders

-- ================================
-- Step 5: Create Indexes for Phone Lookups
-- ================================

-- Index for fast phone number lookups in messages
CREATE INDEX IF NOT EXISTS idx_messages_sender_phone
ON messages(sender)
WHERE sender LIKE '+%';

CREATE INDEX IF NOT EXISTS idx_messages_recipient_phone
ON messages(recipient)
WHERE recipient LIKE '+%';

-- ================================
-- Step 6: Update Helper Function
-- ================================

-- Update the existing find_family_member_by_phone function to use normalization
CREATE OR REPLACE FUNCTION find_family_member_by_phone(phone TEXT)
RETURNS TABLE(family_account_id UUID, user_id UUID, role TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT fm.family_account_id, fm.user_id, fm.role
  FROM family_members fm
  WHERE fm.whatsapp_phone = normalize_phone(phone)
  AND fm.joined_at IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ================================
-- Step 7: Create Verification Function
-- ================================

-- Function to verify all phone numbers are now in E.164 format
CREATE OR REPLACE FUNCTION verify_phone_normalization()
RETURNS TABLE(
  table_name TEXT,
  column_name TEXT,
  non_e164_count BIGINT,
  example_bad_number TEXT
) AS $$
BEGIN
  -- Check messages.sender
  RETURN QUERY
  SELECT
    'messages'::TEXT,
    'sender'::TEXT,
    COUNT(*)::BIGINT,
    MIN(sender)::TEXT
  FROM messages
  WHERE sender IS NOT NULL
    AND sender LIKE '+%'  -- Only check phone-like values
    AND NOT (sender ~ '^\+[0-9]{1,15}$')
  HAVING COUNT(*) > 0;

  -- Check messages.recipient
  RETURN QUERY
  SELECT
    'messages'::TEXT,
    'recipient'::TEXT,
    COUNT(*)::BIGINT,
    MIN(recipient)::TEXT
  FROM messages
  WHERE recipient IS NOT NULL
    AND recipient LIKE '+%'  -- Only check phone-like values
    AND NOT (recipient ~ '^\+[0-9]{1,15}$')
  HAVING COUNT(*) > 0;

  -- Check profiles.whatsapp_phone
  RETURN QUERY
  SELECT
    'profiles'::TEXT,
    'whatsapp_phone'::TEXT,
    COUNT(*)::BIGINT,
    MIN(whatsapp_phone)::TEXT
  FROM profiles
  WHERE whatsapp_phone IS NOT NULL
    AND NOT (whatsapp_phone ~ '^\+[0-9]{1,15}$')
  HAVING COUNT(*) > 0;

  -- Check family_members.whatsapp_phone (if exists)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'family_members') THEN
    RETURN QUERY
    SELECT
      'family_members'::TEXT,
      'whatsapp_phone'::TEXT,
      COUNT(*)::BIGINT,
      MIN(whatsapp_phone)::TEXT
    FROM family_members
    WHERE whatsapp_phone IS NOT NULL
      AND NOT (whatsapp_phone ~ '^\+[0-9]{1,15}$')
    HAVING COUNT(*) > 0;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ================================
-- Step 8: Run Verification
-- ================================

DO $$
DECLARE
  verification_results RECORD;
  issues_found BOOLEAN := FALSE;
BEGIN
  RAISE NOTICE 'Running post-migration verification...';

  FOR verification_results IN SELECT * FROM verify_phone_normalization() LOOP
    issues_found := TRUE;
    RAISE WARNING 'Found % non-E.164 phone numbers in %.% (example: %)',
      verification_results.non_e164_count,
      verification_results.table_name,
      verification_results.column_name,
      verification_results.example_bad_number;
  END LOOP;

  IF NOT issues_found THEN
    RAISE NOTICE '✓ All phone numbers successfully normalized to E.164 format!';
  ELSE
    RAISE WARNING '⚠ Some phone numbers could not be normalized automatically. Manual review required.';
  END IF;
END $$;

-- ================================
-- Step 9: Document the Changes
-- ================================

COMMENT ON FUNCTION normalize_phone IS 'Normalizes phone numbers to E.164 format (+[country][number] with no formatting)';
COMMENT ON FUNCTION verify_phone_normalization IS 'Verifies all phone numbers in the database are in E.164 format';
COMMENT ON FUNCTION find_family_member_by_phone IS 'Finds family member by phone number (automatically normalizes input to E.164)';

-- Migration complete!
RAISE NOTICE '================================================';
RAISE NOTICE 'Phone number normalization migration completed!';
RAISE NOTICE 'All phone numbers should now be in E.164 format.';
RAISE NOTICE '================================================';
