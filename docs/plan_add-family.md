# Implementation Plan: Family Member Invitation System

**Goal:** Allow family admins to invite additional caregivers (spouse, partner, grandparents, etc.) to join their family account and log messages about their children.

**Status:** Database schema ✅ | Backend APIs ❌ | Frontend UI ❌

---

## Overview

Enable parents to invite other family members to their PocketPoppins family account. Invited members:
- Create their own login credentials
- Verify their WhatsApp phone number
- Get added to the shared family account
- Can text messages that appear in the shared dashboard
- See all messages logged by any family member

---

## Current State Analysis

### ✅ What Exists

**Database Tables (Already Created):**
- `family_invitations` - Tracks invitation codes and status
- `verification_codes` - Phone verification system
- `family_members` - Links users to families with roles
- `family_accounts` - The shared family container

**Database Functions:**
- `verify_invitation_code(email, code)` - Validates invitation codes
- `use_invitation_code(email, code)` - Marks invitation as used

**RLS Policies:**
- Family admins can manage invitations
- Service role has full access for backend operations

### ❌ What's Missing

1. **Backend API Routes** - None exist for invitations
2. **Email Service** - Invitation email sending
3. **Frontend UI** - No invitation management interface
4. **Signup Flow** - Can't accept invitation during registration

---

## Implementation Plan

### Phase 1: Backend - API Routes

**1.1 Create Invitation API** (`apps/web/app/api/invitations/create/route.ts`)

```typescript
POST /api/invitations/create
Body: {
  email: string
  name: string
  role: 'admin' | 'contributor'
}

Logic:
1. Verify requesting user is family admin
2. Check if email already invited or is a family member
3. Generate 6-digit verification code
4. Create invitation record with 7-day expiry
5. Send invitation email
6. Return success

Response: { invitationId, expiresAt }
```

**1.2 Verify Invitation API** (`apps/web/app/api/invitations/verify/route.ts`)

```typescript
POST /api/invitations/verify
Body: {
  email: string
  code: string
}

Logic:
1. Call verify_invitation_code() function
2. Return family info if valid
3. Return error if expired/invalid/used

Response: { familyAccountId, role, familyName }
```

**1.3 Accept Invitation API** (`apps/web/app/api/invitations/accept/route.ts`)

```typescript
POST /api/invitations/accept
Body: {
  invitationCode: string
  phoneNumber: string
}

Logic:
1. Verify invitation code
2. Verify phone number (send SMS code)
3. Create family_member record linking user to family
4. Mark invitation as used
5. Return success

Response: { familyAccountId, children: [...] }
```

**1.4 List Invitations API** (`apps/web/app/api/invitations/list/route.ts`)

```typescript
GET /api/invitations/list

Logic:
1. Verify user is family admin
2. Fetch all invitations for their family
3. Return with status (pending, expired, accepted)

Response: [{ id, email, name, role, status, expiresAt }]
```

**1.5 Cancel Invitation API** (`apps/web/app/api/invitations/cancel/route.ts`)

```typescript
DELETE /api/invitations/cancel/:id

Logic:
1. Verify user is family admin
2. Delete invitation record
3. Return success

Response: { success: true }
```

---

### Phase 2: Email Service

**2.1 Email Template** (`apps/web/lib/email/invitation-template.ts`)

```typescript
export function generateInvitationEmail(data: {
  inviterName: string
  childrenNames: string[]
  invitationCode: string
  expiresAt: Date
  signupUrl: string
}): { subject: string, html: string, text: string }

Template:
---
Subject: [inviterName] invited you to PocketPoppins

Hi!

[inviterName] has invited you to join their PocketPoppins family account
to help log moments about [childrenNames].

Your invitation code: [XXXXXX]
Expires: [date]

Get started:
1. Sign up at [signupUrl]
2. Enter your invitation code
3. Verify your phone number
4. Start logging moments by texting +44 7353 797314

What you'll be able to do:
- Log messages about [children]
- View all family messages
- Get daily/weekly summaries

Questions? Reply to this email.

---
```

**2.2 Email Sender** (`apps/web/lib/email/sender.ts`)

Options:
- **Resend** (recommended, simple API)
- **SendGrid** (more features)
- **Nodemailer + SMTP** (self-hosted)

```typescript
export async function sendInvitationEmail(
  to: string,
  invitation: InvitationData
): Promise<void>

Implementation:
1. Use Resend API
2. Send with retry logic
3. Log send status to database
4. Handle bounce/failure notifications
```

---

### Phase 3: Frontend - Family Settings UI

**3.1 Family Settings Page** (`apps/web/app/dashboard/settings/family/page.tsx`)

Components:
- Current family member list
- Pending invitations list
- "Invite Family Member" button
- Remove member (admin only)

Layout:
```
┌─────────────────────────────────────────────┐
│ Family Members                              │
│                                             │
│ ✓ You (Admin)                              │
│   +44 7775 791814                          │
│                                             │
│ ✓ Partner Name (Admin)                     │
│   +44 1234 567890                          │
│   [Remove]                                  │
│                                             │
│ Pending Invitations                         │
│                                             │
│ ⏳ grandma@email.com (Contributor)         │
│    Expires: Oct 5, 2025                    │
│    [Resend] [Cancel]                       │
│                                             │
│ [+ Invite Family Member]                   │
└─────────────────────────────────────────────┘
```

**3.2 Invite Modal Component** (`apps/web/components/InviteFamilyMemberModal.tsx`)

Form Fields:
- Name (text input)
- Email (email input with validation)
- Role (radio: admin vs contributor)
- Explanation of role differences

Validation:
- Valid email format
- Not already a member
- Not already invited

Success State:
- Show invitation code
- Offer to copy code
- Show email sent confirmation

**3.3 Role Selector Component**

```typescript
Admin:
- Can invite/remove members
- Full access to all features
- Can edit child profiles

Contributor:
- Can log messages
- Can view dashboard
- Cannot manage family settings
```

---

### Phase 4: Frontend - Signup Flow with Invitations

**4.1 Update Signup Page** (`apps/web/app/(auth)/signup/page.tsx`)

Add invitation flow:
1. Check URL for `?invitation=[code]` parameter
2. If present, show invitation acceptance UI
3. Verify code before allowing signup
4. Pre-fill email if code valid

Layout:
```
┌─────────────────────────────────────────────┐
│ Join [Family Name]'s PocketPoppins              │
│                                             │
│ You've been invited by [Inviter] to help   │
│ log moments about [Children]                │
│                                             │
│ Email: [pre-filled from invitation]         │
│ Password: [input]                           │
│ Confirm Password: [input]                   │
│                                             │
│ Invitation Code: [XXXXXX]                   │
│                                             │
│ [Create Account & Join Family]              │
└─────────────────────────────────────────────┘
```

**4.2 Phone Verification Step**

After signup:
1. Send SMS code to provided phone
2. User enters code
3. Verify and create `family_member` record
4. Redirect to family dashboard

**4.3 Alternative: Accept Without Code**

Allow pasting invitation code manually:
```
Already have an account?
[Sign In] or [Enter Invitation Code]
```

---

### Phase 5: Worker - Message Routing for Multiple Members

**5.1 Update Message Processing**

Current behavior:
- Message from +44 7775 791814 → Your user_id

New behavior:
- Look up sender in `family_members` by `whatsapp_phone`
- Get their `family_account_id`
- Store message with correct `sender_user_id` and `family_account_id`
- Both family members see it in dashboard

**5.2 Database Schema Change (Already Done)**

```sql
messages table has:
- user_id: Original owner (deprecated, for backward compat)
- sender_user_id: Who actually sent it
- family_account_id: Which family it belongs to
```

---

## Technical Implementation Details

### API Route Structure

```
apps/web/app/api/
├── invitations/
│   ├── create/
│   │   └── route.ts          # POST - Create invitation
│   ├── verify/
│   │   └── route.ts          # POST - Verify code validity
│   ├── accept/
│   │   └── route.ts          # POST - Accept invitation during signup
│   ├── list/
│   │   └── route.ts          # GET - List family invitations
│   └── [id]/
│       └── cancel/
│           └── route.ts      # DELETE - Cancel invitation
```

### Database Queries

**Check if user is admin:**
```sql
SELECT role FROM family_members
WHERE user_id = auth.uid()
AND family_account_id = $1
AND role = 'admin'
```

**Create invitation:**
```sql
INSERT INTO family_invitations (
  family_account_id,
  email,
  name,
  role,
  verification_code,
  expires_at
) VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days')
RETURNING id, verification_code, expires_at
```

**Add family member after acceptance:**
```sql
INSERT INTO family_members (
  family_account_id,
  user_id,
  whatsapp_phone,
  role,
  invited_by,
  joined_at
) VALUES ($1, $2, $3, $4, $5, NOW())
```

---

## Security Considerations

### 1. **Rate Limiting**
- Max 5 invitations per day per family
- Max 3 verification attempts per code
- Exponential backoff on invalid codes

### 2. **Email Validation**
- Check email format before sending
- Prevent invitation spam
- Verify email domain exists

### 3. **Code Generation**
- Use cryptographically secure random codes
- 6 alphanumeric characters (excluding ambiguous: 0/O, 1/I)
- Short expiry (7 days)
- One-time use only

### 4. **Permission Checks**
- Only admins can invite
- Only admins can remove members
- Contributors can't change roles
- Can't remove last admin

### 5. **Phone Number Uniqueness**
- Each phone can only belong to one family
- Check before allowing invitation acceptance
- Show clear error if phone already registered

---

## User Experience Flow

### **Scenario: Parent invites grandparent**

**Parent (Admin):**
1. Dashboard → Settings → Family
2. Click "Invite Family Member"
3. Enter: name="Grandma", email="grandma@email.com", role="contributor"
4. Click "Send Invitation"
5. See confirmation: "Invitation sent to grandma@email.com"
6. Invitation appears in "Pending" list

**Grandma:**
1. Receives email: "You've been invited to join Emma's PocketPoppins"
2. Clicks link → Lands on signup page with code pre-filled
3. Creates account with her email + password
4. Enters phone number: +44 1234 567890
5. Receives SMS code → Enters code
6. Phone verified → Automatically added to family
7. Redirects to dashboard showing Emma's profile
8. Can now text +44 7353 797314 to log moments

**Both see:**
- Same dashboard
- Same messages
- Same child profiles
- Different "Logged by: [name]" attribution on messages

---

## Testing Checklist

### Backend API Tests
- [ ] Create invitation with valid admin user
- [ ] Create invitation fails for non-admin
- [ ] Create invitation fails for duplicate email
- [ ] Verify valid invitation code
- [ ] Verify expired invitation code
- [ ] Verify used invitation code
- [ ] Accept invitation creates family_member
- [ ] Accept invitation marks invitation as used
- [ ] List invitations returns correct data
- [ ] Cancel invitation soft-deletes record

### Frontend UI Tests
- [ ] Family page shows current members
- [ ] Family page shows pending invitations
- [ ] Invite modal validates email format
- [ ] Invite modal prevents duplicate invitations
- [ ] Role selector explains differences
- [ ] Success message shows after invitation sent
- [ ] Pending invitation has resend/cancel buttons
- [ ] Remove member prompts for confirmation
- [ ] Cannot remove last admin

### Integration Tests
- [ ] End-to-end invitation flow
- [ ] Email delivery works
- [ ] Phone verification works
- [ ] Messages route correctly after invitation
- [ ] Both members see same messages
- [ ] Dashboard shows correct sender attribution
- [ ] RLS policies prevent cross-family access

### Edge Cases
- [ ] Invitation expires after 7 days
- [ ] Can resend invitation with new code
- [ ] Can't accept invitation twice
- [ ] Can't invite existing family member
- [ ] Can't use same phone number twice
- [ ] Graceful handling of email send failures

---

## Deployment Considerations

### Environment Variables Needed

**Web App:**
```
RESEND_API_KEY=re_xxxxx          # For sending invitation emails
NEXT_PUBLIC_APP_URL=https://...  # For invitation links
```

**Database Migrations:**
- `003_family_invitations.sql` - Already exists ✅

### Configuration

**Resend Setup:**
1. Sign up at resend.com
2. Verify sending domain
3. Create API key
4. Add to environment variables
5. Test with sample email

---

## Estimated Timeline

### Minimal MVP (Most Important Features)
**Time: 4-6 hours**
- ✅ Backend: Create invitation API (1h)
- ✅ Backend: Accept invitation API (1h)
- ✅ Email: Resend integration (30m)
- ✅ Frontend: Invite modal (1.5h)
- ✅ Frontend: Family settings page (1h)
- ✅ Testing: End-to-end flow (1h)

### Full Implementation (All Features)
**Time: 8-10 hours**
- Everything above +
- List/cancel invitations (1h)
- Resend invitation (30m)
- Remove family member (1h)
- Role management UI (1h)
- Comprehensive testing (2h)

### Production Hardening (Optional)
**Time: 4-6 hours**
- Rate limiting
- Email bounce handling
- Audit logging
- Admin notifications
- Usage analytics

---

## Success Metrics

**MVP Success:**
- [ ] Admin can send invitation
- [ ] Invitee receives email
- [ ] Invitee can accept and join
- [ ] Both see same messages
- [ ] Messages correctly attributed

**Production Ready:**
- [ ] Zero permission bypass bugs
- [ ] Email delivery >95%
- [ ] Invitation acceptance >70%
- [ ] No cross-family data leakage
- [ ] Graceful error handling

---

## Alternative Approaches

### **Option 1: Invitation Links (No Code Required)**

Instead of email + code, use unique URLs:
- Generate: `https://app.com/invite/abc123xyz`
- Click link → Auto-fills invitation during signup
- Simpler UX, but less secure

**Pros:** Easier flow, one less step
**Cons:** Link could be forwarded, no email verification

### **Option 2: Admin Adds Members Directly**

Admin enters phone number, member gets auto-invited:
- No email required
- Just verify phone via SMS
- Instant addition to family

**Pros:** Fastest flow
**Cons:** No consent from invitee, privacy concerns

### **Option 3: QR Code Invitations**

Generate QR code that encodes invitation:
- Show QR in admin's dashboard
- Invitee scans → Opens signup page
- Good for in-person invitations

**Pros:** Easy for non-technical users
**Cons:** Doesn't work for remote invitations

**Recommendation:** Stick with email + code (current plan) for MVP, add QR as enhancement later.

---

## Open Questions

1. **Should contributors be able to invite?**
   - Current plan: Admin only
   - Alternative: Allow contributor invites pending admin approval

2. **What happens when someone leaves?**
   - Soft delete (mark as inactive) vs hard delete
   - What happens to their logged messages?
   - Recommendation: Soft delete, keep historical messages

3. **Can someone be in multiple families?**
   - Current design: No (unique phone number)
   - Use case: Shared custody, blended families
   - Future consideration: Allow but require family selection per message

4. **Should we notify all admins when someone joins?**
   - Yes via email notification
   - Yes via in-app notification
   - Recommendation: Both

5. **Invitation expiry: 7 days or configurable?**
   - Current: 7 days hardcoded
   - Could make admin-configurable
   - Recommendation: Keep 7 days fixed for MVP

---

## Next Steps

**To implement:**
1. Choose email service (recommend Resend)
2. Create API routes (Phase 1)
3. Build family settings UI (Phase 3.1)
4. Build invite modal (Phase 3.2)
5. Update signup flow (Phase 4.1)
6. Test end-to-end
7. Deploy

**Priority order:**
1. Create invitation API + email sending (core functionality)
2. Accept invitation API + signup integration (user journey)
3. Family settings page (admin management)
4. List/cancel invitations (nice-to-have)

---

*Last Updated: 2025-09-29*
*Planning Doc for: Family Member Invitation Feature*