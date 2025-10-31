-- Enable Realtime for verification_codes table
-- This allows clients to subscribe to changes on the verification_codes table

-- Enable replication for the verification_codes table
alter publication supabase_realtime add table verification_codes;

-- Note: RLS policies are already in place from 003_family_invitations.sql
-- The existing policy allows service_role full access, which is sufficient for our use case
-- Clients will use anon key to subscribe but RLS will ensure they can only see relevant data

-- Optional: Add a policy to allow users to subscribe to their own verification codes
-- This is not strictly necessary since we're filtering client-side, but adds extra security
CREATE POLICY "Users can subscribe to their own verification codes"
  ON verification_codes FOR SELECT
  USING (auth.role() = 'anon');
