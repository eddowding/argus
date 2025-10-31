-- Add name column to family_members as denormalized cache
-- Source of truth: auth.users.user_metadata.full_name
-- This cache enables fast client-side queries without auth.admin calls

ALTER TABLE family_members
  ADD COLUMN IF NOT EXISTS name TEXT;

-- Backfill names from auth.users.user_metadata.full_name
-- Note: This requires manual execution with auth.admin API access
-- Run this SQL then execute the backfill script below

-- Create index for name searches
CREATE INDEX IF NOT EXISTS idx_family_members_name ON family_members(name);

-- To backfill existing names, run this in Supabase SQL Editor:
-- You'll need to manually fetch user_metadata for each user_id and update
-- Or run the provided Node.js backfill script

/*
BACKFILL SCRIPT (Node.js with Supabase Admin):

const { createClient } = require('@supabase/supabase-js')

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function backfillNames() {
  const { data: members } = await supabase
    .from('family_members')
    .select('id, user_id')

  for (const member of members) {
    const { data: user } = await supabase.auth.admin.getUserById(member.user_id)
    const name = user?.user?.user_metadata?.full_name

    if (name) {
      await supabase
        .from('family_members')
        .update({ name })
        .eq('id', member.id)

      console.log(`Updated ${member.id} with name: ${name}`)
    }
  }
}

backfillNames()
*/
