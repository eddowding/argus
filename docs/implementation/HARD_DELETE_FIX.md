# Hard Delete Fix - Foreign Key Constraint Issue

## Problem

When attempting to hard delete a user, the system encountered a "Database error deleting user" from Supabase's `auth.admin.deleteUser()` API.

### Root Cause

PostgreSQL foreign key constraints with `NO ACTION` delete rules were blocking the deletion of users from `auth.users` when dependent records still existed in other tables.

The constraint analysis revealed:

```sql
-- Tables with NO ACTION constraints (blocking auth.users deletion):
- profiles (id, suspended_by, deleted_by)
- whatsapp_sessions (user_id)
- messages (user_id, sender_user_id)
- message_analysis (user_id)
- message_media (user_id)
- family_accounts (created_by)
- family_members (user_id, invited_by)
- family_invitations (invited_by)
- admin_audit_log (admin_user_id, target_user_id)
- cms_pages (created_by)
- system_prompts (created_by)

-- Tables with CASCADE (auto-delete when auth.user deleted):
- auth.identities
- auth.sessions
- auth.mfa_factors
- auth.one_time_tokens
- auth.oauth_consents
- auth.oauth_authorizations
```

## Solution

The fix required **reversing the deletion order**:

### Before (Broken)
1. Delete from `auth.users` → **FAILS** due to NO ACTION constraints
2. Clean up database records → Never reached

### After (Fixed)
1. Clean up all database records via `hard_delete_user()` function
2. Delete from `auth.users` → Now succeeds (no blocking FK references)

## Implementation Details

### 1. Updated API Endpoint
**File**: `apps/web/app/api/admin/users/delete/route.ts:27-63`

Changed order:
```typescript
// Step 1: Delete all database records FIRST
const { data: deletedCounts, error } = await serviceSupabase.rpc('hard_delete_user', {
  target_user_id: userId,
  admin_id: user.id,
  reason: reason || null
})

// Step 2: Delete from auth.users (no FK blocks now)
const { error: authError } = await serviceSupabase.auth.admin.deleteUser(userId)
```

### 2. Updated Database Function
**Migrations**: `008c_fix_hard_delete_final.sql`

The `hard_delete_user()` function now:
- Gets user email **before** any deletion (while user still exists in auth.users)
- Deletes records in correct order respecting foreign key dependencies
- Handles additional tables (family_invitations, cms_pages, system_prompts)
- Returns comprehensive deletion counts

**Deletion Order**:
```sql
1. message_media
2. message_analysis
3. messages
4. whatsapp_sessions
5. family_invitations
6. family_members
7. family_accounts
8. cms_pages
9. system_prompts
10. profiles (last, as it's referenced by auth.users)
```

### 3. Applied Migrations

Three migrations were applied:

1. **008_superadmin_user_management.sql** - Initial implementation
2. **008b_fix_hard_delete_cascade.sql** - First attempt (handled cascade deletion)
3. **008c_fix_hard_delete_final.sql** - Final fix (correct deletion order)

## Testing

To test the fix:

1. Log in as admin
2. Navigate to `/admin/users`
3. Click "Manage" on a test user
4. Select "Permanently Delete User"
5. Type "PERMANENTLY DELETE" to confirm
6. Provide a reason
7. Confirm deletion

**Expected Result**:
- User data deleted successfully
- Auth user removed
- Audit log entry created
- Success message displayed

## Key Learnings

1. **Foreign Key Delete Rules Matter**:
   - `CASCADE` = auto-deletes child records
   - `NO ACTION` = blocks parent deletion if children exist

2. **Deletion Order is Critical**:
   - Always delete dependent records before parent records
   - Respect foreign key constraints

3. **Supabase Auth Integration**:
   - `auth.users` is the parent table for most user data
   - Many tables reference `auth.users` with NO ACTION constraints
   - Must clean up public schema before deleting from auth schema

4. **Testing is Essential**:
   - Foreign key constraints aren't always obvious
   - Need to test actual deletion, not just query planning

## Monitoring

Check the audit log after deletions:

```sql
SELECT * FROM admin_audit_log
WHERE action = 'hard_delete_user'
ORDER BY created_at DESC
LIMIT 10;
```

This shows:
- Who performed the deletion
- What was deleted
- Counts of deleted records
- Reason provided

## Rollback Plan

If issues arise, you can:

1. **Restore from Supabase backup** (if available)
2. **Check audit log** for deletion details
3. **Contact affected users** (if email stored in audit log)

Note: Hard deletes are **irreversible** by design. Always use soft delete for testing.

## Future Improvements

1. **Add pre-deletion checks**:
   - Warn if user has important data
   - Show preview of what will be deleted

2. **Implement grace period**:
   - Soft delete first
   - Hard delete after 30 days

3. **Add data export**:
   - Export user data before deletion
   - Store archive for compliance

4. **Enhanced logging**:
   - Log individual record deletions
   - Track deletion duration
   - Alert on failures
