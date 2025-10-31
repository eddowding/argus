# Superadmin User Management Guide

This guide explains how to use the superadmin functionality to manage users in ParentLog/PocketPoppins.

## Overview

The superadmin system provides comprehensive user management capabilities, including:

- **User Suspension**: Temporarily block user access while preserving data
- **User Deletion**: Soft delete (mark as deleted) or hard delete (permanently remove all data)
- **Audit Trail**: Complete history of all administrative actions
- **Granular Control**: Different actions for different scenarios

## Setup

### 1. Apply Database Migration

First, apply the superadmin migration to your Supabase database:

```bash
# Navigate to the parentlog directory
cd parentlog

# Apply the migration using Supabase CLI
supabase db push --include-migrations packages/database/migrations/008_superadmin_user_management.sql
```

Or manually apply it via Supabase Dashboard:
1. Go to your Supabase project
2. Navigate to SQL Editor
3. Copy and paste the contents of `packages/database/migrations/008_superadmin_user_management.sql`
4. Execute the SQL

### 2. Configure Admin Email

Set the admin email in your environment variables:

```bash
# In your .env.local or deployment environment
SYSTEM_ADMIN_EMAIL=admin@yourdomain.com
# or
NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL=admin@yourdomain.com
```

Only the user with this email will have access to admin features.

## Features

### User Suspension

**Use Case**: Temporarily block a user's access (e.g., policy violation, payment issues)

**What Happens**:
- User cannot log in or access their data
- All data is preserved
- Can be reversed at any time
- Audit log entry is created

**How To**:
1. Go to Admin → Users
2. Click "Manage" on the user row
3. Select "Suspend User"
4. Optionally provide a reason
5. Confirm the action

### User Unsuspension

**Use Case**: Restore access for a previously suspended user

**What Happens**:
- User regains full access
- All their data remains intact
- Audit log entry is created

**How To**:
1. Go to Admin → Users
2. Click "Manage" on a suspended user
3. Select "Unsuspend User"
4. Confirm the action

### Soft Delete

**Use Case**: Remove a user but keep their data for legal/compliance reasons

**What Happens**:
- User account is marked as deleted
- User cannot log in or access data
- All data is preserved in the database
- Can potentially be reversed if needed
- Audit log entry is created

**How To**:
1. Go to Admin → Users
2. Click "Manage" on the user row
3. Select "Delete User (Soft)"
4. Type "DELETE" to confirm
5. Optionally provide a reason
6. Confirm the action

### Hard Delete (Permanent)

**Use Case**: Completely remove a user and all their data (e.g., GDPR right to erasure)

**What Happens**:
- User account is permanently deleted from auth.users
- ALL associated data is deleted:
  - Messages
  - Message analysis
  - Media files
  - WhatsApp sessions
  - Family memberships
  - Family accounts (if they created them)
  - Profile
- **THIS CANNOT BE UNDONE**
- Audit log entry is created with deletion counts

**How To**:
1. Go to Admin → Users
2. Click "Manage" on the user row
3. Select "Permanently Delete User"
4. Type "PERMANENTLY DELETE" to confirm
5. **MUST** provide a reason
6. Confirm the action

**⚠️ WARNING**: This action is irreversible. Double-check before confirming.

## Audit Log

All administrative actions are logged for accountability and compliance.

**Access**: Admin → Audit Log

**Information Tracked**:
- Timestamp of action
- Admin who performed the action
- Action type (suspend, unsuspend, delete, etc.)
- Target user
- Reason provided (if any)
- Metadata (e.g., counts of deleted records for hard deletes)

**Use Cases**:
- Compliance audits
- Tracking admin activity
- Investigating user issues
- Legal discovery

## Database Functions

The migration adds several PostgreSQL functions:

### `suspend_user(target_user_id, admin_id, reason)`
Suspends a user account.

### `unsuspend_user(target_user_id, admin_id)`
Reactivates a suspended user account.

### `soft_delete_user(target_user_id, admin_id, reason)`
Marks a user as deleted without removing data.

### `hard_delete_user(target_user_id, admin_id, reason)`
Permanently deletes a user and all associated data. Returns counts of deleted records.

### `get_user_admin_stats(target_user_id)`
Returns statistics about a user (message count, media count, etc.).

## Row Level Security (RLS)

The migration updates RLS policies to ensure:

- Suspended users cannot access their data
- Deleted users cannot access their data
- Service role (backend) can still access all data
- Normal users can only access their own active data

## API Endpoints

The following API endpoints are available (admin auth required):

- `POST /api/admin/users/suspend` - Suspend a user
- `POST /api/admin/users/unsuspend` - Unsuspend a user
- `POST /api/admin/users/delete` - Delete a user (soft or hard)
- `GET /api/admin/users/stats?userId=xxx` - Get user statistics
- `GET /api/admin/audit-log` - Get audit log entries

## Best Practices

1. **Always provide reasons**: Especially for deletions, document why the action was taken
2. **Use soft delete first**: Unless there's a specific legal requirement, prefer soft delete
3. **Review audit log regularly**: Monitor for unusual activity
4. **Hard delete only when necessary**: Only use for GDPR requests or similar legal requirements
5. **Backup before hard deletes**: Consider taking a backup before permanently deleting users
6. **Test in staging first**: Test admin actions in a staging environment before production

## Troubleshooting

### "Forbidden - Admin access required"
- Verify `SYSTEM_ADMIN_EMAIL` is set correctly
- Ensure you're logged in with the admin email
- Check environment variables are loaded

### User can still log in after suspension
- Check if the migration was applied correctly
- Verify RLS policies are enabled
- Check the user's profile status in the database

### Hard delete fails
- Check for foreign key constraints
- Verify service role key has proper permissions
- Check database logs for specific errors

### Audit log is empty
- Verify the `admin_audit_log` table exists
- Check if RLS policies allow service role access
- Ensure API calls are using service role client

## Database Schema

### New Columns on `profiles` Table

```sql
status TEXT DEFAULT 'active' -- 'active', 'suspended', 'deleted'
suspended_at TIMESTAMPTZ
suspended_by UUID
suspension_reason TEXT
deleted_at TIMESTAMPTZ
deleted_by UUID
```

### New Table: `admin_audit_log`

```sql
id UUID PRIMARY KEY
admin_user_id UUID REFERENCES auth.users
admin_email TEXT
action TEXT -- 'suspend_user', 'unsuspend_user', etc.
target_user_id UUID REFERENCES auth.users
target_email TEXT
reason TEXT
metadata JSONB
created_at TIMESTAMPTZ
```

## Security Considerations

1. **Admin access is restricted**: Only email matching `SYSTEM_ADMIN_EMAIL` can access admin features
2. **Service role key required**: Hard deletes require service role permissions
3. **Audit trail**: All actions are logged and cannot be deleted
4. **RLS enforcement**: Suspended/deleted users are blocked by database policies
5. **Confirmation required**: Dangerous actions require typing confirmation phrases

## Future Enhancements

Potential improvements for future versions:

- Multiple admin roles (superadmin, moderator, support)
- Bulk user operations
- Scheduled deletions (30-day grace period)
- Email notifications to users on suspension/deletion
- Export user data before deletion
- Admin activity alerts
- IP logging for admin actions
