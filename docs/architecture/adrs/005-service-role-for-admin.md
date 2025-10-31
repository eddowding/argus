# ADR-005: Use Service Role Client for Admin Operations

**Status**: Accepted

**Date**: 2024-09-29

**Deciders**: Development Team

**Tags**: security, rls, administration, supabase

## Context

With Row Level Security (RLS) enabled on all tables, we face a challenge: some operations need to access data across family boundaries (e.g., creating invitations, admin dashboards). However, RLS policies restrict access to only the authenticated user's family data.

**Scenarios requiring cross-family access:**

1. **Family invitations**: Admin invites new member → must create invitation record visible to invitee (different user)
2. **Admin viewing all members**: Family admin sees list of all family members
3. **System operations**: Cleanup jobs, data migrations
4. **Analytics**: Cross-family aggregations (future feature)

**The RLS dilemma:**
- RLS enforces security by restricting queries to user's own data
- Some operations legitimately need broader access
- We can't disable RLS (would create security holes)
- We need a safe, auditable way to bypass RLS when appropriate

## Decision

We will use **Supabase Service Role Client** for administrative operations that require bypassing RLS policies. The service role client uses a special API key (`SUPABASE_SERVICE_ROLE_KEY`) that grants full database access.

**Critical implementation requirement:** Service role client MUST use raw `createClient` from `@supabase/supabase-js`, NOT `createServerClient` from `@supabase/ssr`.

## Alternatives Considered

### Option 1: Disable RLS for Admin Operations
**Pros:**
- Simple implementation
- No special client needed

**Cons:**
- **Security risk**: Creates holes in RLS protection
- Hard to audit which queries bypass security
- Easy to accidentally use unprotected table

### Option 2: Use Service Role Client (Chosen)
**Pros:**
- **Controlled bypass**: Only specific code paths use service role
- **Auditable**: Easy to grep for `createServiceRoleClient()`
- **Explicit intent**: Code clearly shows admin operation
- **Key-based security**: Service role key only on server-side
- **Supabase native**: Designed for this use case

**Cons:**
- **Two client types**: Developers must know which to use
- **Key management**: Service role key is powerful (must protect)
- **Complexity**: Additional abstraction to understand

### Option 3: Security Definer Functions
**Pros:**
- Database-level control
- Can't be called from client-side

**Cons:**
- Complex function management
- Less flexible than TypeScript code
- Harder to test and debug

## Consequences

### Positive
- **Secure by default**: Regular client respects RLS, only admin client bypasses
- **Clear intent**: Service role client usage signals "admin operation"
- **Auditability**: Easy to find all RLS bypass code with grep
- **Server-only**: Service role key never exposed to browser

### Negative
- **Complexity**: Developers must understand three client types
- **Security risk**: Service role key must be protected
- **Implementation gotcha**: Must use raw `createClient`, not `createServerClient`

### Neutral
- **Documentation burden**: Must clearly document when to use each client
- **Code review**: Must verify service role used appropriately

## Implementation Details

### Correct Implementation

```typescript
// apps/web/lib/supabase/server.ts

import { createClient } from '@supabase/supabase-js'

// ✅ CORRECT: Bypasses RLS
export function createServiceRoleClient() {
  return createClient(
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

### Incorrect Implementation

```typescript
// ❌ WRONG: Still respects RLS even with service role key
import { createServerClient } from '@supabase/ssr'

export function createServiceRoleClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { /* ... */ }
  )
}
```

**Why `createServerClient` doesn't work:**
- `createServerClient` from `@supabase/ssr` is designed for Next.js server components
- It injects user JWT context into requests
- Even with service role key, it still respects RLS policies
- Must use raw `createClient` from `@supabase/supabase-js` to truly bypass RLS

### The Three Client Types

| Client Type | Import | Use Case | RLS Behavior |
|-------------|--------|----------|--------------|
| **Browser Client** | `@supabase/ssr` | Browser-side queries | ✅ Enforced (user context) |
| **Server Client** | `@supabase/ssr` | Server components | ✅ Enforced (user context) |
| **Service Role** | `@supabase/supabase-js` | Admin operations | ❌ Bypassed (full access) |

### When to Use Each Client

**Browser Client** (`createClient()` from `@supabase/ssr`):
```typescript
// apps/web/lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr'

// Use in React components
const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// ✅ User viewing their own messages
const { data } = await supabase
  .from('messages')
  .select('*')
  .eq('family_account_id', userFamilyId)
```

**Server Client** (`createServerClient()` from `@supabase/ssr`):
```typescript
// apps/web/app/api/messages/route.ts
import { createServerClient } from '@supabase/ssr'

// Use in Server Components and API routes with user context
export async function GET(request: Request) {
  const supabase = createServerClient(/* ... */)

  // ✅ User-initiated query (RLS enforced)
  const { data } = await supabase
    .from('messages')
    .select('*')
}
```

**Service Role Client** (`createClient()` from `@supabase/supabase-js`):
```typescript
// apps/web/app/api/invitations/route.ts
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = createServiceRoleClient()

  // ✅ Admin operation: Create invitation for another user
  const { data } = await supabase
    .from('family_invitations')
    .insert({
      family_account_id: familyId,
      phone_number: inviteePhone,
      invited_by: currentUserId
    })
}
```

### Service Role Use Cases

**✅ Appropriate Use:**
- Creating family invitations
- Admin viewing all family members
- System cleanup jobs (expired sessions)
- Cross-family analytics
- Data migrations
- Health check endpoints

**❌ Inappropriate Use:**
- User viewing their own data (use regular client)
- User updating their profile (use regular client)
- User creating messages (use regular client)
- Any operation where RLS should apply

### Security Checklist

1. **Environment variable**: SUPABASE_SERVICE_ROLE_KEY only in server env (never client-side)
2. **Import check**: Service role client imports from `@supabase/supabase-js`
3. **Code review**: All service role usage justified in PR description
4. **Logging**: Log service role operations for audit trail
5. **Minimal scope**: Only use service role where absolutely needed

## Testing Strategy

**Verify RLS Bypass:**

```typescript
// Test that service role truly bypasses RLS
describe('Service Role Client', () => {
  it('should bypass RLS and see all families', async () => {
    const serviceClient = createServiceRoleClient()

    // Create test data in Family A
    const familyA = await createTestFamily('Family A')

    // Create test data in Family B
    const familyB = await createTestFamily('Family B')

    // Service role can see both
    const { data } = await serviceClient
      .from('messages')
      .select('*')

    expect(data).toContainEqual(expect.objectContaining({
      family_account_id: familyA.id
    }))
    expect(data).toContainEqual(expect.objectContaining({
      family_account_id: familyB.id
    }))
  })

  it('regular client should respect RLS', async () => {
    const userClient = createClient() // User-authenticated

    // Should only see own family
    const { data } = await userClient
      .from('messages')
      .select('*')

    // Verify only sees own family (RLS working)
    expect(data.every(m => m.family_account_id === currentUserFamilyId))
      .toBe(true)
  })
})
```

## Common Pitfalls

### Pitfall 1: Using wrong import
```typescript
// ❌ WRONG
import { createServerClient } from '@supabase/ssr'
const supabase = createServerClient(url, serviceRoleKey)

// ✅ CORRECT
import { createClient } from '@supabase/supabase-js'
const supabase = createClient(url, serviceRoleKey)
```

### Pitfall 2: Using service role when not needed
```typescript
// ❌ WRONG: Service role unnecessary
const supabase = createServiceRoleClient()
const { data } = await supabase
  .from('messages')
  .select('*')
  .eq('user_id', auth.uid()) // User's own data

// ✅ CORRECT: Regular client
const supabase = createClient()
const { data } = await supabase
  .from('messages')
  .select('*') // RLS handles filtering
```

### Pitfall 3: Exposing service role key
```typescript
// ❌ WRONG: Service role key on client-side
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SERVICE_ROLE_KEY! // Exposed to browser!
)

// ✅ CORRECT: Only on server-side
// Service role client only in /lib/supabase/server.ts
// Never imported in browser components
```

## Related Decisions

- [ADR-002](./002-supabase-backend.md) - Supabase backend choice
- [ADR-004](./004-row-level-security.md) - RLS implementation
- [ADR-009](./009-family-multi-tenancy.md) - Family data model

## Notes

**Environment Variables:**
```bash
# Server-side only (apps/web/.env.local)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Client-side safe (NEXT_PUBLIC_* exposed to browser)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Code Search for Service Role Usage:**
```bash
# Find all service role client usage
grep -r "createServiceRoleClient" apps/web

# Verify no client-side usage
grep -r "SUPABASE_SERVICE_ROLE_KEY" apps/web/app --exclude-dir=api
# Should return no results in client components
```

**References:**
- Supabase Service Role: https://supabase.com/docs/guides/api/api-keys
- RLS Best Practices: https://supabase.com/docs/guides/auth/row-level-security
