# Family Member Role Management Feature

## Overview
Family admins can now change the roles of other family members between `admin` and `contributor`.

## Changes Made

### 1. Database Migration (`packages/database/migrations/009_family_member_role_management.sql`)

Created a new PostgreSQL function `change_family_member_role` that:
- Validates that the requesting user is a family admin
- Validates that the new role is either 'admin' or 'contributor'
- Prevents users from changing their own role
- Ensures at least one admin remains when demoting an admin to contributor
- Verifies both users are in the same family
- Updates the role and returns a JSONB response with success/error status

**Security Features:**
- Uses `SECURITY DEFINER` for proper permissions
- Validates all inputs
- Enforces business rules (e.g., must have at least one admin)

### 2. API Endpoint (`apps/web/app/api/family/change-role/route.ts`)

New POST endpoint `/api/family/change-role` that:
- Authenticates the requesting user
- Validates request payload (userIdToChange, newRole)
- Calls the database function via service role client
- Returns appropriate success/error responses

**Request Format:**
```json
{
  "userIdToChange": "uuid-of-member",
  "newRole": "admin" | "contributor"
}
```

**Response Format:**
```json
{
  "success": true,
  "message": "Role updated successfully",
  "oldRole": "contributor",
  "newRole": "admin"
}
```

### 3. UI Updates (`apps/web/components/FamilySettings.tsx`)

Added role management functionality:
- New `handleChangeRole` function to call the API
- Added "Make Admin" / "Make Contributor" button next to each member (for admins only)
- Button text changes based on current role
- Confirmation dialog before role changes
- Local state updates on successful role change
- Error handling and display

**UI Behavior:**
- Admins see two buttons for each non-admin member: role change + remove
- Button shows "Make Admin" for contributors, "Make Contributor" for admins
- Confirmation prompt describes the action clearly
- Current user cannot change their own role

## Business Rules Enforced

1. **Only admins can change roles** - Contributors cannot change anyone's role
2. **Users cannot change their own role** - Prevents privilege escalation
3. **At least one admin must exist** - Cannot demote the last admin to contributor
4. **Same family requirement** - Can only change roles for members in the same family
5. **Valid roles only** - Must be either 'admin' or 'contributor'

## Testing Instructions

1. **Apply the migration:**
   - Run the SQL in `packages/database/migrations/009_family_member_role_management.sql` in Supabase SQL Editor
   - Or use the migration system: visit `/api/apply-migrations` (if enabled)

2. **Test as family admin:**
   - Log in as a family admin
   - Go to Settings → Family Settings
   - Find a contributor member
   - Click "Make Admin" - should succeed and update the role badge
   - Try the reverse: click "Make Contributor" on that member
   - Try to demote yourself - should fail with error

3. **Test as contributor:**
   - Log in as a contributor
   - Go to Settings → Family Settings
   - Verify role change buttons are NOT visible for any members

4. **Test last admin protection:**
   - Ensure only one admin exists in family
   - Try to demote that admin to contributor
   - Should see error: "Cannot demote the last admin. Promote another member first"

## Files Changed

- ✅ `packages/database/migrations/009_family_member_role_management.sql` (new)
- ✅ `apps/web/app/api/family/change-role/route.ts` (new)
- ✅ `apps/web/components/FamilySettings.tsx` (modified)

## Migration Instructions

To apply this feature to your Supabase instance:

```sql
-- Run this in Supabase SQL Editor
-- Copy contents from packages/database/migrations/009_family_member_role_management.sql
```

Or if using the automated migration system, ensure the migration file is in the correct location and visit the migration endpoint.

## Future Enhancements

Potential improvements:
- Bulk role changes
- Role change audit log
- Email notifications when role is changed
- More granular permissions beyond admin/contributor
- Role change history in UI
