# Data Architecture - PocketPoppins

## Overview

PocketPoppins uses PostgreSQL (via Supabase) as its primary data store. The data model is designed around **family-based multi-tenancy**, where each family account owns children, members, and messages.

## Entity Relationship Diagram

```mermaid
erDiagram
    auth_users ||--o{ profiles : "has"
    auth_users ||--o{ family_accounts : "creates"
    auth_users ||--o{ family_members : "belongs_to"

    family_accounts ||--|{ child_profiles : "owns"
    family_accounts ||--|{ family_members : "has"
    family_accounts ||--|{ messages : "owns"
    family_accounts ||--|{ family_invitations : "has"

    child_profiles ||--o{ messages : "about"
    family_members ||--o{ messages : "sends"

    messages ||--|| message_analysis : "has"
    messages ||--o{ message_media : "has"

    profiles ||--|| whatsapp_sessions : "has"

    auth_users {
        uuid id PK
        string email
        timestamp created_at
    }

    profiles {
        uuid id PK,FK
        boolean whatsapp_connected
        timestamp created_at
    }

    family_accounts {
        uuid id PK
        uuid created_by FK
        string subscription_status
        string billing_email
        timestamp created_at
    }

    child_profiles {
        uuid id PK
        uuid family_account_id FK
        string name
        date birth_date
        string photo_url
        timestamp created_at
    }

    family_members {
        uuid id PK
        uuid family_account_id FK
        uuid user_id FK
        string whatsapp_phone
        string role
        jsonb permissions
        uuid invited_by FK
        timestamp joined_at
    }

    family_invitations {
        uuid id PK
        uuid family_account_id FK
        string phone_number
        uuid invited_by FK
        string status
        timestamp created_at
    }

    messages {
        text id PK
        uuid family_account_id FK
        uuid child_id FK
        uuid sender_user_id FK
        string sender
        string recipient
        text content
        string message_type
        jsonb metadata
        timestamp timestamp
    }

    message_analysis {
        text message_id PK,FK
        uuid family_account_id FK
        uuid child_id FK
        string[] classification
        jsonb sentiment
        jsonb metadata
    }

    message_media {
        uuid id PK
        text message_id FK
        uuid family_account_id FK
        uuid child_id FK
        string media_type
        string storage_path
        timestamp created_at
    }

    whatsapp_sessions {
        uuid user_id PK,FK
        jsonb credentials
        jsonb keys
        timestamp updated_at
    }
```

## Core Tables

### auth.users

**Purpose**: Supabase Auth table (managed by Supabase)

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key (auto-generated) |
| email | TEXT | User's email address |
| encrypted_password | TEXT | Bcrypt-hashed password |
| email_confirmed_at | TIMESTAMPTZ | Email verification timestamp |
| created_at | TIMESTAMPTZ | Account creation timestamp |

**RLS**: Managed by Supabase Auth

### profiles

**Purpose**: Extended user profile information

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key (references auth.users) |
| whatsapp_connected | BOOLEAN | Whether user has connected WhatsApp |
| created_at | TIMESTAMPTZ | Profile creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

**RLS Policy**:
```sql
CREATE POLICY "Users can view/update own profile"
  ON profiles FOR ALL
  USING (auth.uid() = id);
```

**Indexes**:
- Primary key on `id`

### family_accounts

**Purpose**: Represents a family subscription (billing entity)

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| created_by | UUID | User who created the family (FK → auth.users) |
| subscription_status | TEXT | 'free', 'premium', 'canceled' |
| billing_email | TEXT | Email for billing notifications |
| created_at | TIMESTAMPTZ | Family creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

**RLS Policy**:
```sql
CREATE POLICY "Family members can view their family account"
  ON family_accounts FOR SELECT
  USING (
    id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can update their family account"
  ON family_accounts FOR UPDATE
  USING (
    id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `created_by`

### child_profiles

**Purpose**: Information about children in the family

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| family_account_id | UUID | FK → family_accounts |
| name | TEXT | Child's name |
| birth_date | DATE | Child's date of birth |
| photo_url | TEXT | Profile photo URL (optional) |
| created_at | TIMESTAMPTZ | Profile creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

**RLS Policy**:
```sql
CREATE POLICY "Family members can view child profiles"
  ON child_profiles FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can manage child profiles"
  ON child_profiles FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `family_account_id`

### family_members

**Purpose**: Links users to families with roles and permissions

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| family_account_id | UUID | FK → family_accounts |
| user_id | UUID | FK → auth.users |
| whatsapp_phone | TEXT | Member's personal WhatsApp number (unique) |
| role | TEXT | 'admin' or 'contributor' |
| permissions | JSONB | `{"read_all": false, "write": true}` |
| invited_by | UUID | User who sent invitation (FK → auth.users) |
| joined_at | TIMESTAMPTZ | When user accepted invitation |
| created_at | TIMESTAMPTZ | Invitation creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |

**Roles**:
- **admin**: Can view all messages, invite members, manage family
- **contributor**: Can send messages, view own messages + milestones

**RLS Policy**:
```sql
CREATE POLICY "Family members can view family member list"
  ON family_members FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Family admins can manage family members"
  ON family_members FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `family_account_id`
- Index on `user_id`
- Index on `whatsapp_phone` (unique)
- Unique constraint on `(family_account_id, user_id)`

### messages

**Purpose**: Captured WhatsApp messages

| Column | Type | Description |
|--------|------|-------------|
| id | TEXT | Primary key (WhatsApp message ID) |
| family_account_id | UUID | FK → family_accounts |
| child_id | UUID | FK → child_profiles (nullable) |
| sender_user_id | UUID | FK → auth.users (nullable) |
| sender | TEXT | Sender phone number |
| recipient | TEXT | Recipient phone number |
| content | TEXT | Message content (nullable for media) |
| message_type | TEXT | 'text', 'image', 'video', etc. |
| metadata | JSONB | Additional metadata |
| timestamp | TIMESTAMPTZ | When message was sent |
| created_at | TIMESTAMPTZ | When captured by system |

**RLS Policy** (permission-based):
```sql
CREATE POLICY "Family message access" ON messages
  FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
      AND (
        role = 'admin'
        OR (role = 'contributor' AND messages.sender_user_id = auth.uid())
        OR (role = 'contributor' AND messages.classification @> '["milestone"]')
      )
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `(family_account_id, timestamp DESC)` (timeline queries)
- Index on `(child_id, timestamp DESC)` (per-child timeline)
- Index on `sender_user_id`

### message_analysis

**Purpose**: Classification and sentiment analysis results

| Column | Type | Description |
|--------|------|-------------|
| message_id | TEXT | Primary key, FK → messages |
| family_account_id | UUID | FK → family_accounts |
| child_id | UUID | FK → child_profiles (nullable) |
| classification | TEXT[] | Array: ['milestone', 'medical', 'activity', 'question'] |
| sentiment | JSONB | `{"score": 0.92, "label": "positive"}` |
| metadata | JSONB | Additional analysis metadata |
| created_at | TIMESTAMPTZ | When analysis was performed |

**Classification Types**:
- **milestone**: First words, steps, birthdays, achievements
- **medical**: Doctor visits, symptoms, medications, health events
- **activity**: Daily events, outings, play, school
- **question**: Messages ending with "?"
- **link**: Messages containing URLs

**Sentiment Structure**:
```json
{
  "score": 0.92,        // -1 (negative) to +1 (positive)
  "label": "positive",  // "positive", "neutral", "negative"
  "confidence": 0.85    // 0 to 1
}
```

**RLS Policy**:
```sql
CREATE POLICY "Family analysis access" ON message_analysis
  FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );
```

**Indexes**:
- Primary key on `message_id`
- Index on `family_account_id`
- GIN index on `classification` (array containment queries)

### message_media

**Purpose**: Media attachments (images, videos, audio)

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| message_id | TEXT | FK → messages |
| family_account_id | UUID | FK → family_accounts |
| child_id | UUID | FK → child_profiles (nullable) |
| media_type | TEXT | 'image', 'video', 'audio', 'document' |
| storage_path | TEXT | Supabase Storage path |
| thumbnail_path | TEXT | Thumbnail path (images/videos) |
| file_size | BIGINT | File size in bytes |
| mime_type | TEXT | MIME type (e.g., 'image/jpeg') |
| created_at | TIMESTAMPTZ | Upload timestamp |

**RLS Policy**:
```sql
CREATE POLICY "Family media access" ON message_media
  FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `message_id`
- Index on `family_account_id`

### family_invitations

**Purpose**: Pending invitations to join family

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| family_account_id | UUID | FK → family_accounts |
| phone_number | TEXT | Invitee's phone number |
| invited_by | UUID | FK → auth.users |
| status | TEXT | 'pending', 'accepted', 'expired' |
| token | TEXT | Unique invitation token (UUID) |
| expires_at | TIMESTAMPTZ | Expiration timestamp (7 days) |
| created_at | TIMESTAMPTZ | Invitation creation timestamp |

**RLS Policy** (uses service role for creation):
```sql
CREATE POLICY "Service role manages invitations"
  ON family_invitations FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Users can view invitations sent to them"
  ON family_invitations FOR SELECT
  USING (
    phone_number = (
      SELECT whatsapp_phone FROM family_members
      WHERE user_id = auth.uid()
      LIMIT 1
    )
  );
```

**Indexes**:
- Primary key on `id`
- Index on `family_account_id`
- Index on `token` (unique)
- Index on `phone_number`

### whatsapp_sessions

**Purpose**: Persist Baileys WhatsApp connection credentials

| Column | Type | Description |
|--------|------|-------------|
| user_id | UUID | Primary key, FK → auth.users |
| credentials | JSONB | Baileys authentication credentials |
| keys | JSONB | Baileys encryption keys |
| updated_at | TIMESTAMPTZ | Last session update |

**Credentials Structure**:
```json
{
  "creds": {
    "noiseKey": {...},
    "signedIdentityKey": {...},
    "signedPreKey": {...},
    "registrationId": 12345,
    "advSecretKey": "...",
    "me": {
      "id": "1234567890:1@s.whatsapp.net",
      "name": "PocketPoppins User"
    }
  }
}
```

**RLS Policy**:
```sql
CREATE POLICY "Users can access own session"
  ON whatsapp_sessions FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Service role has full access"
  ON whatsapp_sessions FOR ALL
  USING (auth.role() = 'service_role');
```

**Indexes**:
- Primary key on `user_id`

## Data Access Patterns

### Timeline Query (Most Common)

```sql
-- Get family timeline with analysis
SELECT
  m.id,
  m.content,
  m.timestamp,
  m.sender,
  c.name as child_name,
  a.classification,
  a.sentiment
FROM messages m
LEFT JOIN child_profiles c ON m.child_id = c.id
LEFT JOIN message_analysis a ON m.id = a.message_id
WHERE m.family_account_id = $1
ORDER BY m.timestamp DESC
LIMIT 50 OFFSET $2;
```

**Optimization**:
- Index on `(family_account_id, timestamp DESC)` enables fast sorting
- Pagination via LIMIT/OFFSET
- RLS automatically filters by family

### Message Classification Filter

```sql
-- Get only milestone messages
SELECT m.*
FROM messages m
JOIN message_analysis a ON m.id = a.message_id
WHERE m.family_account_id = $1
  AND a.classification @> ARRAY['milestone']::text[]
ORDER BY m.timestamp DESC;
```

**Optimization**:
- GIN index on `classification` array for containment queries

### Per-Child Timeline

```sql
-- Get all messages about specific child
SELECT m.*, a.classification, a.sentiment
FROM messages m
LEFT JOIN message_analysis a ON m.id = a.message_id
WHERE m.child_id = $1
ORDER BY m.timestamp DESC;
```

**Optimization**:
- Index on `(child_id, timestamp DESC)`

## Data Retention and Cleanup

### Session Cleanup

```sql
-- Delete expired WhatsApp sessions (older than 30 days)
DELETE FROM whatsapp_sessions
WHERE updated_at < NOW() - INTERVAL '30 days';
```

### Invitation Expiration

```sql
-- Mark expired invitations
UPDATE family_invitations
SET status = 'expired'
WHERE status = 'pending'
  AND expires_at < NOW();
```

## Database Functions

### create_family_account

**Purpose**: Create family account + first child + admin member in one transaction

```sql
CREATE OR REPLACE FUNCTION create_family_account(
  user_id UUID,
  child_name TEXT,
  child_birth_date DATE,
  user_phone TEXT
)
RETURNS UUID AS $$
DECLARE
  family_id UUID;
  child_id UUID;
BEGIN
  -- Create family account
  INSERT INTO family_accounts (created_by)
  VALUES (user_id)
  RETURNING id INTO family_id;

  -- Create child profile
  INSERT INTO child_profiles (family_account_id, name, birth_date)
  VALUES (family_id, child_name, child_birth_date)
  RETURNING id INTO child_id;

  -- Add user as admin
  INSERT INTO family_members (
    family_account_id,
    user_id,
    whatsapp_phone,
    role,
    joined_at
  )
  VALUES (family_id, user_id, user_phone, 'admin', NOW());

  RETURN family_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### find_family_member_by_phone

**Purpose**: Look up family membership by WhatsApp phone number

```sql
CREATE OR REPLACE FUNCTION find_family_member_by_phone(phone TEXT)
RETURNS TABLE(family_account_id UUID, user_id UUID, role TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT fm.family_account_id, fm.user_id, fm.role
  FROM family_members fm
  WHERE fm.whatsapp_phone = phone
    AND fm.joined_at IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## Data Migration Strategy

### Adding New Tables

1. Create table with RLS enabled
2. Add appropriate RLS policies
3. Add indexes for common queries
4. Test with multiple users
5. Deploy migration script

### Schema Changes

1. Test in local Supabase project
2. Export migration SQL
3. Review RLS impact
4. Apply to production via SQL Editor
5. Verify data integrity

## Backup and Recovery

**Supabase Automatic Backups:**
- Daily backups retained for 7 days (free tier)
- Point-in-time recovery available (paid tiers)

**Manual Export:**
```bash
# Export entire database
pg_dump --host=db.rnoggyahpvzcyshpbrcp.supabase.co \
        --username=postgres \
        --format=custom \
        --file=parentlog_backup.dump
```

## Performance Considerations

### Index Strategy

- **Primary keys**: All tables have UUID primary keys
- **Foreign keys**: Indexed for join performance
- **Timeline queries**: Composite index on `(family_account_id, timestamp DESC)`
- **Classification**: GIN index on array columns
- **Phone lookup**: Unique index on `whatsapp_phone`

### Query Optimization

- Use `LIMIT` for pagination
- Avoid `COUNT(*)` on large tables (use estimates)
- Leverage RLS for automatic filtering (no need to repeat WHERE clauses)
- Use `EXPLAIN ANALYZE` to debug slow queries

### Connection Pooling

Supabase provides built-in connection pooling:
- **Session mode**: For long-lived connections (worker)
- **Transaction mode**: For short-lived queries (web app)

## Data Privacy and Compliance

### PII Storage

Personal Identifiable Information stored:
- Email addresses (`auth.users`)
- Phone numbers (`family_members.whatsapp_phone`)
- Child names and birth dates (`child_profiles`)
- Message content (`messages.content`)

**Protection**:
- RLS enforces family-level isolation
- Encrypted at rest (Supabase)
- Encrypted in transit (HTTPS)
- Service role key protected (server-only)

### Data Deletion

**User Account Deletion**:
```sql
-- Cascade delete all user data
DELETE FROM family_members WHERE user_id = $1;
DELETE FROM profiles WHERE id = $1;
DELETE FROM auth.users WHERE id = $1;
```

**Family Account Deletion**:
```sql
-- Cascade delete all family data
DELETE FROM messages WHERE family_account_id = $1;
DELETE FROM message_analysis WHERE family_account_id = $1;
DELETE FROM child_profiles WHERE family_account_id = $1;
DELETE FROM family_members WHERE family_account_id = $1;
DELETE FROM family_accounts WHERE id = $1;
```

## Future Enhancements

### Planned Schema Changes

1. **Media Support**
   - Add `message_media` table
   - Integrate Supabase Storage

2. **Tagging System**
   - `message_tags` table
   - User-defined tags

3. **Search**
   - Full-text search index on `messages.content`
   - PostgreSQL `tsvector` column

4. **Analytics**
   - Aggregate tables for dashboard stats
   - Materialized views for performance
