# Security Architecture - PocketPoppins

## Overview

PocketPoppins implements a defense-in-depth security strategy with multiple layers of protection to ensure family data privacy and system integrity.

## Security Principles

1. **Least Privilege**: Users and services have only the permissions they need
2. **Defense in Depth**: Multiple layers of security controls
3. **Secure by Default**: RLS enabled on all tables, HTTPS everywhere
4. **Fail Securely**: Errors don't expose sensitive information
5. **Separation of Concerns**: Clear boundaries between user/admin operations

## Security Layers

```
┌─────────────────────────────────────────────────────────┐
│                     User Layer                          │
│  - Authentication required                              │
│  - Email verification enforced                          │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│                  Application Layer                      │
│  - Input validation                                     │
│  - Rate limiting                                        │
│  - HTTPS only                                           │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│                   Database Layer                        │
│  - Row Level Security (RLS)                            │
│  - Foreign key constraints                              │
│  - Data encryption at rest                              │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│                Infrastructure Layer                     │
│  - Network isolation                                    │
│  - Secret management                                    │
│  - Audit logging                                        │
└─────────────────────────────────────────────────────────┘
```

## Authentication and Authorization

### Authentication Flow

```mermaid
sequenceDiagram
    participant User as User
    participant WebApp as Web App
    participant SupabaseAuth as Supabase Auth
    participant DB as Database

    User->>WebApp: Enter email + password
    WebApp->>SupabaseAuth: signUp() or signIn()
    SupabaseAuth->>SupabaseAuth: Bcrypt hash password
    SupabaseAuth->>DB: Verify credentials
    DB-->>SupabaseAuth: User record
    SupabaseAuth->>SupabaseAuth: Generate JWT token
    SupabaseAuth-->>WebApp: Return JWT (httpOnly cookie)
    WebApp->>User: Redirect to dashboard

    Note over WebApp,DB: Subsequent requests include JWT
    User->>WebApp: Request timeline
    WebApp->>DB: Query with JWT
    DB->>DB: Extract auth.uid() from JWT
    DB->>DB: Apply RLS policies
    DB-->>WebApp: Filtered results
```

### JWT Token Structure

```json
{
  "aud": "authenticated",
  "exp": 1727276400,
  "sub": "550e8400-e29b-41d4-a716-446655440000",
  "email": "parent@example.com",
  "phone": "",
  "app_metadata": {
    "provider": "email",
    "providers": ["email"]
  },
  "user_metadata": {},
  "role": "authenticated",
  "aal": "aal1",
  "session_id": "abc123..."
}
```

**Key Claims:**
- `sub`: User ID (used in RLS policies as `auth.uid()`)
- `exp`: Expiration timestamp
- `role`: "authenticated" or "anon" or "service_role"

### Authorization Model

**User Roles** (in `family_members` table):

| Role | Permissions |
|------|-------------|
| **admin** | View all family messages, invite members, manage family settings |
| **contributor** | Send messages, view own messages + milestones |

**Permission JSONB Structure**:
```json
{
  "read_all": false,      // Can view all family messages
  "write": true,          // Can send messages
  "manage_members": false // Can invite/remove members
}
```

## Row Level Security (RLS)

### RLS Policy Architecture

```
┌────────────────────────────────────────────────────────┐
│                  Database Query                        │
└────────────────────────────────────────────────────────┘
                         ↓
┌────────────────────────────────────────────────────────┐
│              Extract auth.uid() from JWT               │
└────────────────────────────────────────────────────────┘
                         ↓
┌────────────────────────────────────────────────────────┐
│         Apply RLS Policy (automatic WHERE clause)      │
│  WHERE family_account_id IN (                          │
│    SELECT family_account_id FROM family_members        │
│    WHERE user_id = auth.uid()                          │
│  )                                                      │
└────────────────────────────────────────────────────────┘
                         ↓
┌────────────────────────────────────────────────────────┐
│              Return Filtered Results                   │
└────────────────────────────────────────────────────────┘
```

### Critical RLS Policies

#### messages Table

```sql
-- SELECT: Permission-based access
CREATE POLICY "Family message access" ON messages
FOR SELECT TO authenticated
USING (
  family_account_id IN (
    SELECT family_account_id FROM family_members
    WHERE user_id = auth.uid()
    AND (
      -- Admins see everything
      role = 'admin'
      -- Contributors see own messages
      OR (role = 'contributor' AND messages.sender_user_id = auth.uid())
      -- Contributors see all milestones
      OR (role = 'contributor' AND
          messages.id IN (
            SELECT message_id FROM message_analysis
            WHERE classification @> ARRAY['milestone']
          ))
    )
  )
);

-- INSERT: Contributors can add messages
CREATE POLICY "Family members can insert messages"
  ON messages FOR INSERT
  WITH CHECK (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid()
    )
  );

-- DELETE: Only admins can delete
CREATE POLICY "Family admins can delete messages"
  ON messages FOR DELETE
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

#### family_members Table

```sql
-- SELECT: View family member list
CREATE POLICY "Family members can view family member list"
  ON family_members FOR SELECT
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members fm
      WHERE fm.user_id = auth.uid()
    )
  );

-- INSERT/UPDATE/DELETE: Only admins
CREATE POLICY "Family admins can manage family members"
  ON family_members FOR ALL
  USING (
    family_account_id IN (
      SELECT family_account_id FROM family_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

#### Service Role Bypass

```sql
-- All tables have service role policy for admin operations
CREATE POLICY "Service role has full access to {table}"
  ON {table} FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
```

### RLS Testing Strategy

**Test Cases:**

1. **Cross-Family Isolation**
   ```sql
   -- Test User A cannot see User B's messages
   SET request.jwt.claims.sub = 'user-a-id';
   SELECT COUNT(*) FROM messages WHERE family_account_id = 'family-b-id';
   -- Should return 0
   ```

2. **Admin vs Contributor**
   ```sql
   -- Admin sees all messages
   SET request.jwt.claims.sub = 'admin-user-id';
   SELECT COUNT(*) FROM messages;
   -- Should return all family messages

   -- Contributor sees only own + milestones
   SET request.jwt.claims.sub = 'contributor-user-id';
   SELECT COUNT(*) FROM messages;
   -- Should return subset
   ```

3. **Service Role Bypass**
   ```sql
   SET ROLE service_role;
   SELECT COUNT(*) FROM messages;
   -- Should return all messages across all families
   ```

## Data Encryption

### Encryption at Rest

**Supabase-Managed**:
- All database data encrypted with AES-256
- Encryption keys managed by Supabase
- Automatic backups also encrypted

**Application-Level** (sensitive fields):
- WhatsApp credentials in `whatsapp_sessions.credentials` (JSONB)
- Stored as-is (trusted to Supabase encryption)
- Future: Consider adding field-level encryption for extra security

### Encryption in Transit

**HTTPS Everywhere**:
- Web App → Database: HTTPS (TLS 1.3)
- Worker → Database: PostgreSQL SSL
- Browser → Web App: HTTPS (Vercel enforces)
- Worker → WhatsApp: Baileys protocol (encrypted)

**Certificate Management**:
- Vercel: Automatic SSL certificate (Let's Encrypt)
- Supabase: Managed certificates
- No manual certificate management required

## Secret Management

### Environment Variables

**Web App** (`apps/web/.env.local`):
```bash
# Public (exposed to browser)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Private (server-side only)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# URLs
NEXT_PUBLIC_APP_URL=https://parentlog.com
WORKER_URL=https://worker.railway.app
```

**Worker** (`apps/worker/.env`):
```bash
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
WORKER_PORT=3001
NODE_ENV=production
```

### Secret Rotation

**Supabase API Keys**:
1. Generate new service role key in Supabase dashboard
2. Update environment variables in Vercel and Railway
3. Restart services
4. Revoke old key

**JWT Secret**:
- Managed by Supabase
- Rotation handled automatically
- No manual intervention required

## Input Validation and Sanitization

### User Input Validation

**Client-Side** (Web App):
```typescript
// Zod schema for form validation
import { z } from 'zod'

const invitationSchema = z.object({
  phone: z.string()
    .regex(/^\+[1-9]\d{1,14}$/, 'Invalid phone number format'),
  role: z.enum(['admin', 'contributor'])
})

// Validate before submission
const result = invitationSchema.safeParse(formData)
if (!result.success) {
  // Show validation errors
  return
}
```

**Server-Side** (API Routes):
```typescript
// apps/web/app/api/invitations/route.ts
export async function POST(request: Request) {
  const body = await request.json()

  // Validate input
  const result = invitationSchema.safeParse(body)
  if (!result.success) {
    return new Response('Invalid input', { status: 400 })
  }

  // Sanitize phone number
  const cleanPhone = result.data.phone.replace(/\s/g, '')

  // Proceed with invitation creation...
}
```

### SQL Injection Prevention

**Parameterized Queries** (all Supabase queries):
```typescript
// ✅ SAFE: Parameterized
const { data } = await supabase
  .from('messages')
  .select('*')
  .eq('family_account_id', familyId) // Parameterized

// ❌ UNSAFE: String interpolation (never do this)
const { data } = await supabase.rpc('unsafe_query', {
  query: `SELECT * FROM messages WHERE content LIKE '%${userInput}%'`
})
```

**PostgREST Protection**:
- Supabase PostgREST automatically parameterizes queries
- No raw SQL execution from client
- Server-side RPC functions use prepared statements

### XSS Prevention

**React Automatic Escaping**:
```typescript
// ✅ SAFE: React escapes by default
<div>{message.content}</div>

// NOTE: The following is provided as an example of UNSAFE code.
// NEVER use this pattern without proper sanitization with DOMPurify or similar.
// <div dangerouslySetInnerHTML={{ __html: message.content }} />
```

**Content Security Policy** (CSP):
```typescript
// next.config.js
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: https:;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  upgrade-insecure-requests;
`

export default {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader.replace(/\n/g, ''),
          },
        ],
      },
    ]
  },
}
```

## Rate Limiting

### WhatsApp Message Rate Limit

**Worker Implementation**:
```typescript
// apps/worker/src/lib/rate-limiter.ts
class TokenBucketRateLimiter {
  private tokens: number
  private lastRefill: number
  private readonly maxTokens = 60 // 60 messages
  private readonly refillRate = 60000 // per minute

  async checkLimit(): Promise<boolean> {
    this.refill()

    if (this.tokens > 0) {
      this.tokens--
      return true // Allow
    }

    return false // Rate limited
  }

  private refill() {
    const now = Date.now()
    const timePassed = now - this.lastRefill
    const tokensToAdd = Math.floor(timePassed / this.refillRate) * this.maxTokens

    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd)
      this.lastRefill = now
    }
  }
}
```

**Rate Limit Response**:
- Log warning when limit hit
- Queue messages for later processing
- Notify user via UI (rate limit indicator)

### API Rate Limiting

**Vercel Edge Functions**:
```typescript
// apps/web/middleware.ts
import { Ratelimit } from '@upstash/ratelimit'
import { kv } from '@vercel/kv'

const ratelimit = new Ratelimit({
  redis: kv,
  limiter: Ratelimit.slidingWindow(10, '10 s'), // 10 requests per 10 seconds
})

export async function middleware(request: Request) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown'
  const { success } = await ratelimit.limit(ip)

  if (!success) {
    return new Response('Rate limit exceeded', { status: 429 })
  }

  return NextResponse.next()
}
```

## Audit Logging

### Database Trigger Logging

```sql
-- Create audit log table
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name TEXT NOT NULL,
  operation TEXT NOT NULL, -- INSERT, UPDATE, DELETE
  user_id UUID REFERENCES auth.users,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Example trigger for family_members
CREATE OR REPLACE FUNCTION audit_family_members()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_log (table_name, operation, user_id, new_data)
    VALUES ('family_members', 'INSERT', auth.uid(), row_to_json(NEW));
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO audit_log (table_name, operation, user_id, old_data, new_data)
    VALUES ('family_members', 'UPDATE', auth.uid(), row_to_json(OLD), row_to_json(NEW));
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO audit_log (table_name, operation, user_id, old_data)
    VALUES ('family_members', 'DELETE', auth.uid(), row_to_json(OLD));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER family_members_audit
AFTER INSERT OR UPDATE OR DELETE ON family_members
FOR EACH ROW EXECUTE FUNCTION audit_family_members();
```

### Application Logging

**Worker Logging**:
```typescript
// apps/worker/src/lib/logger.ts
import pino from 'pino'

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: ['credentials', 'keys'], // Redact sensitive fields
})

// Usage
logger.info({ event: 'whatsapp_connection', userId }, 'WhatsApp connected')
logger.warn({ event: 'rate_limit_hit', userId }, 'Rate limit exceeded')
logger.error({ event: 'connection_error', error }, 'Connection failed')
```

## Security Checklist

### Deployment Checklist

- [ ] All environment variables set correctly
- [ ] Service role key only on server-side
- [ ] HTTPS enabled (Vercel enforces automatically)
- [ ] RLS policies tested with multiple users
- [ ] Email verification enabled in Supabase Auth
- [ ] Rate limiting configured
- [ ] Audit logging enabled
- [ ] CSP headers configured
- [ ] No sensitive data in logs
- [ ] Database backups enabled

### Code Review Security Checklist

- [ ] No hardcoded secrets in code
- [ ] Input validation on all user inputs
- [ ] Service role client used only for admin operations
- [ ] No unsafe HTML rendering without sanitization
- [ ] SQL queries parameterized (no string interpolation)
- [ ] Sensitive data redacted in logs
- [ ] RLS policies cover all access patterns
- [ ] Error messages don't leak sensitive info

## Compliance and Privacy

### GDPR Compliance

**User Rights**:
- **Right to Access**: Export all user data via API
- **Right to Deletion**: Delete account and all associated data
- **Right to Portability**: Export data in machine-readable format (JSON)

**Data Export**:
```typescript
// apps/web/app/api/export/route.ts
export async function GET(request: Request) {
  const userId = await getCurrentUserId(request)
  const supabase = createClient()

  // Export all user data
  const [profile, messages, families] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('messages').select('*').eq('sender_user_id', userId),
    supabase.from('family_members').select('*').eq('user_id', userId),
  ])

  return Response.json({
    profile: profile.data,
    messages: messages.data,
    families: families.data,
    exported_at: new Date().toISOString()
  })
}
```

**Data Deletion**:
```typescript
// apps/web/app/api/delete-account/route.ts
export async function DELETE(request: Request) {
  const userId = await getCurrentUserId(request)
  const supabase = createServiceRoleClient()

  // Delete all user data (cascading)
  await supabase.from('family_members').delete().eq('user_id', userId)
  await supabase.from('profiles').delete().eq('id', userId)
  await supabase.auth.admin.deleteUser(userId)

  return new Response('Account deleted', { status: 200 })
}
```

### Data Retention

- **Messages**: Retained indefinitely (family memories)
- **Sessions**: Deleted after 30 days of inactivity
- **Invitations**: Deleted after expiration (7 days)
- **Audit Logs**: Retained for 90 days

## Security Roadmap

### Implemented ✅

- Row Level Security on all tables
- Supabase Auth with email verification
- HTTPS everywhere
- Service role pattern for admin operations
- Input validation
- Rate limiting (WhatsApp)

### Planned 🔜

- [ ] Two-factor authentication (2FA)
- [ ] Field-level encryption for sensitive data
- [ ] Automated security scanning (Dependabot)
- [ ] Penetration testing
- [ ] SOC 2 compliance
- [ ] Advanced threat detection
- [ ] DDoS protection (Cloudflare)
