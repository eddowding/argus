# Database Migrations

This directory contains all database schema migrations for PocketPoppins/ParentLog.

## Migration Order (Applied to Production)

Migrations are applied in numerical order. The following have been applied to production:

| # | File | Description | Status |
|---|------|-------------|--------|
| 001 | `001_parentlog_family_architecture.sql` | Core family architecture (family_accounts, child_profiles, family_members) | ✅ Applied |
| 002 | `002_system_config.sql` | System configuration table for feature flags | ✅ Applied |
| 003 | `003_family_invitations.sql` | Family invitation system | ✅ Applied |
| 004 | `004_add_location_support.sql` | Location sharing in messages | ✅ Applied |
| 005 | `005_phone_first_invitations.sql` | Phone-based invitation flow | ✅ Applied |
| 006 | `006_add_name_to_family_members.sql` | Add name column to family_members | ✅ Applied |

## Pending Migrations

| # | File | Description | Status |
|---|------|-------------|--------|
| 007 | `007_message_classification_and_prompts.sql` | AI question-answering system | ⏳ Ready to apply |

## Files Not in Sequence

- `000_REFERENCE_add_invitation_columns.sql` - Historical reference (was applied via manual SQL)
- `004_enable_realtime_verification.sql` - Alternative version, NOT used in production

## Naming Convention

```
XXX_descriptive_name.sql
 ↑       ↑
 |       |
 #    snake_case description
```

- **XXX**: Three-digit number (001, 002, etc.)
- **Description**: Clear, concise description in snake_case
- Apply migrations in numerical order

## How to Apply Migrations

### To Production (Supabase)

**Option 1: Via Supabase Dashboard**
1. Go to SQL Editor
2. Copy contents of migration file
3. Execute

**Option 2: Via Supabase CLI**
```bash
supabase db execute --file packages/database/migrations/XXX_filename.sql
```

**Option 3: Via psql**
```bash
psql "postgresql://postgres:[PASSWORD]@db.xxx.supabase.co:5432/postgres" \
  -f packages/database/migrations/XXX_filename.sql
```

### Verify Applied Migrations

Check Supabase's migration tracking:
```bash
supabase migration list
```

Or query directly:
```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version;
```

## Migration Guidelines

### Creating New Migrations

1. **Increment number**: Use next sequential number (008, 009, etc.)

2. **Use descriptive name**:
   - ✅ `008_add_notification_preferences.sql`
   - ❌ `008_update.sql`

3. **Include comments**:
   ```sql
   -- Migration 008: Add Notification Preferences
   -- Allows users to configure notification settings

   CREATE TABLE notification_preferences (
     ...
   );
   ```

4. **Make idempotent when possible**:
   ```sql
   CREATE TABLE IF NOT EXISTS table_name (...);
   ALTER TABLE IF EXISTS table_name ADD COLUMN IF NOT EXISTS column_name TYPE;
   ```

5. **Include rollback notes**:
   ```sql
   -- ROLLBACK:
   -- DROP TABLE notification_preferences;
   ```

### Testing Migrations

1. **Test on dev database first**
2. **Check for conflicts** with existing schema
3. **Verify RLS policies** still work
4. **Test data access** from application code

### Common Issues

**"Relation already exists"**
- Check if migration was partially applied
- Use `IF NOT EXISTS` clauses

**RLS policy conflicts**
- Drop old policies before creating new ones:
  ```sql
  DROP POLICY IF EXISTS "old_policy" ON table_name;
  ```

**Foreign key errors**
- Ensure referenced tables exist
- Apply migrations in correct order

## Schema Snapshot

Current production schema (as of migration 006):

**Tables:**
- profiles
- whatsapp_sessions
- messages (with family_account_id, child_id, location columns)
- message_analysis
- message_media
- message_tags
- family_accounts
- child_profiles
- family_members (with name column)
- family_invitations (with phone_number, magic_token)
- verification_codes
- system_config
- cms_pages

**Key Functions:**
- `find_family_member_by_phone(phone TEXT)`
- `create_family_account(user_id UUID, child_name TEXT, child_birth_date DATE, user_phone TEXT)`
- `update_updated_at_column()` (trigger function)

**See `DATABASE_SETUP.md` for complete schema documentation.**

## History

This directory consolidates all migrations that were previously scattered across:
- `/parentlog/migrations/` (legacy location)
- `/parentlog/packages/database/migrations/` (current location)

All production migrations are now tracked here in numerical order.
