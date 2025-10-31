# Security Hub

Central hub for all security patterns, RLS guidelines, authentication, and compliance for PocketPoppins/ParentLog.

## See Also
- `../../DEVELOPER_GUIDELINES.md` - RLS guidelines, E.164 phone standards, service role patterns
- `architecture/04-security-architecture.md` - Security architecture documentation
- `architecture/adrs/004-row-level-security.md` - RLS architectural decision
- `architecture/adrs/005-service-role-for-admin.md` - Service role pattern decision
- `TROUBLESHOOTING_HUB.md` - Security-related troubleshooting

---

## Quick Navigation

**RLS Issues?** → [Row Level Security](#row-level-security-rls)
**Authentication Problems?** → [Authentication & Sessions](#authentication--sessions)
**Phone Number Validation?** → [E.164 Phone Standards](#e164-phone-number-standard)
**Admin Operations?** → [Service Role Pattern](#service-role-client-pattern)
**Data Leakage?** → [Common Security Pitfalls](#common-security-pitfalls)

---

## Security Principles

### Core Security Decisions

#### 1. Family-Based Multi-Tenancy

**Decision:** All data access is scoped by `family_id`
**Rationale:** Ensures complete data isolation between families
**Impact:** Every query must include family context
**Implementation:** RLS policies enforce family-scoped access

#### 2. Row Level Security (RLS) First

**Decision:** RLS enabled on all tables, no exceptions
**Rationale:** Defense in depth - even if application logic fails, database enforces security
**Impact:** All database queries automatically filtered by RLS
**Alternatives considered:** Application-level filtering (rejected - too error-prone)

#### 3. Phone-First Identity

**Decision:** E.164 phone numbers as primary identifier for invitations
**Rationale:** Matches WhatsApp's phone-based identity
**Impact:** All phone numbers must be normalized to E.164 before storage
**Alternatives considered:** Email-based (rejected - doesn't match WhatsApp UX)

#### 4. Service Role for System Operations

**Decision:** Service role client bypasses RLS for admin/system operations
**Rationale:** Necessary for cross-family queries and system tasks
**Impact:** Service role key must never be exposed client-side
**Alternatives considered:** Complex RLS policies for admin (rejected - too complex)

---

## Row Level Security (RLS)

### Understanding RLS

**What is RLS?**
Row Level Security is a PostgreSQL feature that filters database rows based on the current user's context. In Supabase, it integrates with authentication to automatically enforce data access rules.

**How It Works:**
```sql
-- User A queries messages
SELECT * FROM messages;
-- Automatically becomes:
SELECT * FROM messages WHERE family_id IN (
  SELECT family_id FROM family_members WHERE user_id = 'user-a-id'
);
```

### The Two Supabase Clients

#### 1. User-Authenticated Client (RLS Enforced)

**When to Use:**
- ✅ User viewing their own data
- ✅ User-initiated CRUD operations
- ✅ Client-side queries
- ✅ Most API endpoints

**Implementation:**
```typescript
// apps/web/lib/supabase/server.ts
import { createServerClient } from '@supabase/ssr'

export function createClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: /* ... */,
        set: /* ... */,
        remove: /* ... */
      }
    }
  )
}
```

**Example Usage:**
```typescript
// User viewing their own messages
const supabase = createClient()
const { data } = await supabase
  .from('messages')
  .select('*')
  .order('created_at', { ascending: false })
// RLS automatically filters to user's family
```

#### 2. Service Role Client (RLS Bypassed)

**When to Use:**
- ✅ Creating/managing family invitations
- ✅ Admin viewing all family members
- ✅ System-level operations (cleanup, migrations)
- ✅ Cross-user aggregations or reports
- ✅ Worker process (Baileys integration)

**⚠️ NEVER Use For:**
- ❌ Client-side queries
- ❌ User-initiated actions (unless specifically admin)
- ❌ Any code that could be exposed to browser

**Implementation:**
```typescript
// apps/web/lib/supabase/server.ts
import { createClient } from '@supabase/supabase-js' // Note: NOT from @supabase/ssr

export function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!, // Server-side only!
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}
```

**Example Usage:**
```typescript
// API route for family admin to view all members
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const supabase = createServiceRoleClient() // Bypasses RLS

  const { data } = await supabase
    .from('family_members')
    .select('*')
    .eq('family_id', familyId)
    // Returns ALL family members, not just current user

  return Response.json(data)
}
```

### Common RLS Pitfalls

#### Pitfall 1: Empty Results Despite Data Existing

**Symptoms:**
```typescript
const { data } = await supabase.from('messages').select('*')
console.log(data) // [] (empty array)

// But direct SQL shows data exists:
SELECT COUNT(*) FROM messages; -- Returns 100
```

**Cause:** Using user client when you need service role client

**Resolution:**
```typescript
// ❌ Wrong - Using user client for admin operation
const supabase = createClient() // RLS enforced
const { data } = await supabase.from('family_invitations').select('*')

// ✅ Correct - Using service role for admin operation
const supabase = createServiceRoleClient() // RLS bypassed
const { data } = await supabase.from('family_invitations').select('*')
```

#### Pitfall 2: Using createServerClient with Service Role Key

**Symptoms:**
- Service role key set but RLS still enforced
- Still getting empty results
- Expecting to bypass RLS but it doesn't work

**Cause:** Using `createServerClient` from `@supabase/ssr` instead of raw `createClient`

**Resolution:**
```typescript
// ❌ WRONG - Still respects RLS even with service role key
import { createServerClient } from '@supabase/ssr'

export function createServiceRoleClient() {
  return createServerClient( // Wrong function!
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { /* ... */ }
  )
}

// ✅ CORRECT - Bypasses RLS
import { createClient } from '@supabase/supabase-js' // Raw client

export function createServiceRoleClient() {
  return createClient( // Correct function!
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}
```

#### Pitfall 3: Cross-Family Data Access

**Symptoms:**
- Admin can't see other family members' data
- Invitations not visible to family admin
- System queries returning incomplete results

**Cause:** RLS restricts access to user's own family only

**Resolution:** Use service role client for cross-family queries

```typescript
// Viewing all families (admin dashboard)
const supabase = createServiceRoleClient()
const { data: families } = await supabase
  .from('family_accounts')
  .select('*, family_members(count)')
```

### Debugging RLS Issues

#### Step 1: Confirm Data Exists

```sql
-- Run in Supabase SQL Editor (bypasses RLS)
SELECT * FROM messages WHERE id = 'specific-message-id';
```

#### Step 2: Check Which Client Is Being Used

```typescript
console.log('Using key:', supabase.supabaseKey.substring(0, 20))
// Anon key starts with: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBh...
// Service role starts with: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBh... (different)
```

#### Step 3: Review RLS Policies

```sql
-- Check policies on table
SELECT * FROM pg_policies WHERE tablename = 'messages';
```

#### Step 4: Test with Service Role

```typescript
// Temporarily test with service role to isolate RLS issue
const serviceClient = createServiceRoleClient()
const { data } = await serviceClient.from('messages').select('*')

console.log('With service role:', data?.length)
// If this works but user client doesn't, it's an RLS policy issue
```

#### Step 5: Verify Environment Variables

```bash
# Ensure service role key is set
echo $SUPABASE_SERVICE_ROLE_KEY

# In production (Railway/Vercel dashboard)
# Check environment variables are set correctly
```

---

## E.164 Phone Number Standard

### Why E.164?

**The Problem:**
```typescript
// Same phone number, different formats:
"+44 7940 112690"
"+447940112690"
"07940112690"
"+44 (794) 011-2690"

// In database, these don't match!
// User profile lookup fails
// Invitation delivery broken
```

**The Solution: E.164**
- International standard for phone numbers
- Globally unique identifier
- Consistent string representation
- No formatting characters

### E.164 Format Requirements

**Structure:**
```
+[country code][national number]
```

**Rules:**
- ✅ Always starts with `+`
- ✅ Country code (1-3 digits)
- ✅ National number (subscriber + area code)
- ✅ Maximum 15 digits total
- ❌ **NO** spaces, parentheses, hyphens, or dots

**Examples:**
```typescript
// ✅ Correct E.164
"+447940112690"  // UK mobile
"+14155552671"   // US number
"+33612345678"   // French mobile

// ❌ Invalid (has formatting)
"+44 (794) 011-2690"
"+44 794 011 2690"
"07940112690"      // Missing + and country code
"(415) 555-2671"   // Missing + and country code
"+44-794-011-2690" // Has hyphens
```

### Implementation

#### Database Storage

```sql
-- All phone columns store E.164 only
CREATE TABLE profiles (
  whatsapp_phone TEXT, -- E.164: "+447940112690"
  ...
);

CREATE TABLE messages (
  sender_phone TEXT,    -- E.164: "+14155552671"
  recipient_phone TEXT, -- E.164: "+33612345678"
  ...
);

-- Normalization function for queries
CREATE OR REPLACE FUNCTION normalize_phone(phone_input TEXT)
RETURNS TEXT AS $$
BEGIN
  -- Strip all non-digit characters except leading +
  RETURN regexp_replace(phone_input, '[^+0-9]', '', 'g');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Use in queries for comparison
SELECT * FROM profiles
WHERE normalize_phone(whatsapp_phone) = normalize_phone('+44 794 011 2690');
```

#### Worker (Baileys Integration)

```typescript
// apps/worker/src/lib/phone-utils.ts
export function normalizeToE164(phone: string): string {
  // Remove all formatting
  let normalized = phone.replace(/[^\d+]/g, '')

  // Ensure it starts with +
  if (!normalized.startsWith('+')) {
    // Add default country code if missing (configure based on deployment)
    normalized = `+44${normalized}` // UK example
  }

  // Validate length (max 15 digits including +)
  if (normalized.length > 16) {
    throw new Error(`Invalid phone number: ${phone}`)
  }

  return normalized
}

// Usage in message handler
sock.ev.on('messages.upsert', async ({ messages }) => {
  for (const msg of messages) {
    const senderPhone = msg.key.participant || msg.key.remoteJid
    const normalizedPhone = normalizeToE164(senderPhone)

    await supabase.from('messages').insert({
      sender_phone: normalizedPhone, // Always E.164
      ...
    })
  }
})
```

#### Web Application

```typescript
// apps/web/lib/phone-utils.ts
import { parsePhoneNumber } from 'libphonenumber-js'

export function normalizePhoneInput(input: string, defaultCountry = 'GB'): string {
  try {
    const phoneNumber = parsePhoneNumber(input, defaultCountry)
    return phoneNumber.format('E.164') // Returns "+447940112690"
  } catch (error) {
    throw new Error(`Invalid phone number: ${input}`)
  }
}

// Usage in invitation form
async function createInvitation(phoneInput: string) {
  const normalizedPhone = normalizePhoneInput(phoneInput)

  await supabase.from('family_invitations').insert({
    phone_number: normalizedPhone, // E.164: "+447940112690"
    ...
  })
}

// Display formatted for UX
function displayPhone(e164Phone: string): string {
  const phoneNumber = parsePhoneNumber(e164Phone)
  return phoneNumber.formatInternational() // "+44 7940 112690" (for display)
}
```

### Why E.164 Matters

**Data Integrity:**
```typescript
// Without E.164 (broken):
profile.whatsapp_phone = "+44 794 011 2690"
message.sender_phone = "+447940112690"

// Query fails:
SELECT * FROM messages
WHERE sender_phone = (SELECT whatsapp_phone FROM profiles WHERE id = '...')
// Returns nothing! Strings don't match.
```

```typescript
// With E.164 (works):
profile.whatsapp_phone = "+447940112690"
message.sender_phone = "+447940112690"

// Query succeeds:
SELECT * FROM messages
WHERE sender_phone = (SELECT whatsapp_phone FROM profiles WHERE id = '...')
// Returns all messages!
```

**Reliable Matching:**
- User profile → message attribution works
- Invitation delivery reliable
- No duplicate users with "different" phone numbers

**International Compatibility:**
- Works for all countries
- No ambiguity about format
- Consistent across globe

### Common E.164 Pitfalls

**Pitfall 1: Not Normalizing User Input**

```typescript
// ❌ Wrong - Storing user input directly
async function updateProfile(phoneInput: string) {
  await supabase.from('profiles').update({
    whatsapp_phone: phoneInput // Might be "+44 794 011 2690"
  })
}

// ✅ Correct - Normalize before storing
async function updateProfile(phoneInput: string) {
  const normalized = normalizePhoneInput(phoneInput)
  await supabase.from('profiles').update({
    whatsapp_phone: normalized // Always "+447940112690"
  })
}
```

**Pitfall 2: Comparing Formatted to E.164**

```typescript
// ❌ Wrong - Won't match
const userInput = "+44 794 011 2690"
const dbPhone = "+447940112690"
if (userInput === dbPhone) { // FALSE!
  // Never executes
}

// ✅ Correct - Normalize before comparing
if (normalizePhoneInput(userInput) === dbPhone) { // TRUE!
  // Executes correctly
}
```

**Pitfall 3: Trusting WhatsApp API Format**

```typescript
// ❌ Wrong - Baileys might return formatted numbers
const senderPhone = msg.key.participant // Might be "44 7940112690@s.whatsapp.net"

await supabase.from('messages').insert({
  sender_phone: senderPhone // Broken!
})

// ✅ Correct - Always normalize
const rawPhone = msg.key.participant.split('@')[0]
const normalized = normalizeToE164(rawPhone)

await supabase.from('messages').insert({
  sender_phone: normalized // "+447940112690"
})
```

---

## Authentication & Sessions

### Supabase Auth Integration

**Authentication Flow:**
1. User signs up / logs in
2. Supabase creates JWT token
3. Token contains `auth.uid()` (user ID)
4. RLS policies use `auth.uid()` to filter data

### Session Management

**Client-Side:**
```typescript
// Auto-refresh tokens
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'

const supabase = createClientComponentClient()

// Session automatically managed
const { data: { session } } = await supabase.auth.getSession()
```

**Server-Side:**
```typescript
// apps/web/app/api/protected/route.ts
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createClient()

  // Get current user
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    return new Response('Unauthorized', { status: 401 })
  }

  // User authenticated, proceed with RLS-protected query
  const { data } = await supabase.from('messages').select('*')

  return Response.json(data)
}
```

### Email Verification

**Configuration (Supabase Dashboard):**
1. Authentication → Settings
2. Enable "Confirm email" required
3. Customize email templates
4. Set redirect URL: `https://your-domain.com/auth/callback`

**Handle Verification:**
```typescript
// apps/web/app/auth/callback/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${requestUrl.origin}/dashboard`)
}
```

---

## Common Security Pitfalls

### 1. Exposing Service Role Key Client-Side

**❌ NEVER DO THIS:**
```typescript
// apps/web/app/some-component.tsx (CLIENT COMPONENT!)
'use client'

import { createClient } from '@supabase/supabase-js'

export default function BadComponent() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY! // ❌ EXPOSED TO BROWSER!
  )

  // Even though this is server-side env var,
  // Next.js might bundle it if used in client component
}
```

**✅ CORRECT:**
```typescript
// apps/web/app/api/admin/route.ts (API ROUTE - SERVER ONLY)
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createServiceRoleClient() // ✅ Server-side only
  // ...
}
```

### 2. Forgetting to Enable RLS

**Check All Tables:**
```sql
-- Verify RLS is enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public';

-- Enable if missing
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
-- ... etc for all tables
```

### 3. Overly Permissive RLS Policies

**❌ Too Permissive:**
```sql
-- Allows anyone to read all messages!
CREATE POLICY "Anyone can read" ON messages
FOR SELECT USING (true);
```

**✅ Properly Scoped:**
```sql
-- Only family members can read family messages
CREATE POLICY "Family members can read family messages" ON messages
FOR SELECT USING (
  family_id IN (
    SELECT family_id
    FROM family_members
    WHERE user_id = auth.uid()
  )
);
```

---

## Security Checklist

### Development

- [ ] RLS enabled on all tables
- [ ] RLS policies tested with different user contexts
- [ ] Service role key never in client-side code
- [ ] All phone numbers normalized to E.164
- [ ] Environment variables properly configured
- [ ] No secrets committed to Git

### Production

- [ ] HTTPS enforced (automatic on Vercel/Railway)
- [ ] Service role key set server-side only
- [ ] RLS policies audited quarterly
- [ ] Auth redirect URLs restricted
- [ ] CORS properly configured
- [ ] Database backups enabled
- [ ] Security headers configured
- [ ] Regular dependency updates

---

## Resources

### Internal Documentation

- [DEVELOPER_GUIDELINES.md](../../DEVELOPER_GUIDELINES.md) - Complete RLS and E.164 guidelines
- [architecture/04-security-architecture.md](architecture/04-security-architecture.md) - Security architecture
- [architecture/adrs/004-row-level-security.md](architecture/adrs/004-row-level-security.md) - RLS decision
- [architecture/adrs/005-service-role-for-admin.md](architecture/adrs/005-service-role-for-admin.md) - Service role decision

### External Resources

- [Supabase RLS Documentation](https://supabase.com/docs/guides/auth/row-level-security)
- [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [E.164 Standard](https://en.wikipedia.org/wiki/E.164)
- [OWASP Security Guidelines](https://owasp.org/www-project-web-security-testing-guide/)

---

*Last Updated: 2025-01-17*
*Maintained by: Security Team*
