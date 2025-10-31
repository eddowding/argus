-- Fix circular RLS policy on family_members table
-- The issue: recursive subquery on the same table causes 500 errors
-- Solution: Use a simpler policy that leverages PostgreSQL's ability to handle self-joins

-- Drop the problematic policies
DROP POLICY IF EXISTS "Users can see family members in their family" ON family_members;
DROP POLICY IF EXISTS "Family admins can manage family members" ON family_members;

-- Simple SELECT policy: users can see themselves
CREATE POLICY "Users can view their own family member record"
  ON family_members FOR SELECT
  USING (user_id = auth.uid());

-- Simple INSERT policy: authenticated users can insert themselves
CREATE POLICY "Users can insert their own family member record"
  ON family_members FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- UPDATE/DELETE: Only family account creator (admin) can modify
CREATE POLICY "Family creators can manage all family members"
  ON family_members FOR ALL
  USING (
    family_account_id IN (
      SELECT id FROM family_accounts WHERE created_by = auth.uid()
    )
  );
