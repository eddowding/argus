-- Fix message INSERT policy for authenticated users
-- Allow family members to insert messages into their family's message table

CREATE POLICY "Family members can insert messages"
ON messages
FOR INSERT TO authenticated
WITH CHECK (
  family_account_id IN (
    SELECT family_account_id
    FROM family_members
    WHERE user_id = auth.uid()
    AND (role = 'admin' OR role = 'contributor')
  )
);
