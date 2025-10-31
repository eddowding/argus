# Email System Documentation

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Email Types](#email-types)
4. [Configuration](#configuration)
5. [Worker Endpoints](#worker-endpoints)
6. [Feature Flags](#feature-flags)
7. [Automated Jobs](#automated-jobs)
8. [Testing](#testing)
9. [Template Customization](#template-customization)
10. [Troubleshooting](#troubleshooting)

---

## Overview

PocketPoppins uses an email system built on Mailjet API to send transactional emails and automated summaries to users. All email functionality is centralized in the worker service to maintain separation of concerns and enable easier scaling.

### Key Features

- 5 distinct email types for different user journeys
- HTML and text versions for all emails
- Automated weekly summaries with family statistics
- Feature flags for controlling email features
- Comprehensive logging and error handling
- Graceful degradation when Mailjet is not configured

---

## Architecture

### Why Worker Handles Emails

```
┌─────────────┐              ┌─────────────┐              ┌─────────────┐
│   Next.js   │   API Call   │   Worker    │   Mailjet    │   Mailjet   │
│   Web App   │─────────────▶│   Service   │────API───────▶│   Servers   │
└─────────────┘              └─────────────┘              └─────────────┘
      │                             │                             │
      │                             │                             ▼
      │                             │                      ┌─────────────┐
      │                             │                      │    Email    │
      │                             │                      │  Delivered  │
      └─────────────────────────────┴──────────────────────▶  to User   │
                                                           └─────────────┘
```

**Rationale:**

1. **Separation of Concerns**: Email sending is isolated from the web frontend
2. **Service Reliability**: Worker can retry failed emails without affecting web requests
3. **Centralized Configuration**: Single source for Mailjet credentials
4. **Background Processing**: Long-running email operations don't block web responses
5. **Unified Logging**: All email operations logged in one place
6. **Service Role Access**: Worker has Supabase service role for cross-user queries

### EmailService Class

Located at `/Users/eddowding/Sites/GroupBio_app/parentlog/apps/worker/src/lib/email-service.ts`

The `EmailService` class encapsulates all Mailjet interactions:

```typescript
export class EmailService {
  private mailjet: Mailjet | null
  private supabase: any

  constructor() {
    // Initializes Mailjet client if credentials are present
    // Falls back gracefully if not configured
  }

  // Five email methods (detailed below)
  async sendFamilyInvitation(params): Promise<boolean>
  async sendWeeklySummary(params): Promise<boolean>
  async sendPhoneVerification(params): Promise<boolean>
  async sendWelcomeEmail(params): Promise<boolean>
  async sendPasswordReset(params): Promise<boolean>
}
```

---

## Email Types

### 1. Family Invitation Email

**Purpose**: Invite family members to join a child's PocketPoppins account

**When Sent**: When an admin user creates an invitation from the admin panel

**Template Features**:
- Personalized greeting with inviter's name
- Child's name prominently displayed
- Role description (admin vs contributor permissions)
- 6-character verification code in styled highlight box
- Optional pre-filled signup URL
- Step-by-step onboarding instructions
- PocketPoppins phone number (+44 7353 797314)
- 7-day expiration notice

**Trigger Example**:

```typescript
// From Next.js API route after creating invitation
const response = await fetch(`${process.env.WORKER_URL}/send-invitation`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.WORKER_API_KEY
  },
  body: JSON.stringify({
    inviteeEmail: 'sarah@example.com',
    inviteeName: 'Sarah',
    familyAccountId: 'uuid-here',
    inviterName: 'John',
    childrenNames: ['Emma', 'Liam'],
    invitationCode: 'ABC123',
    role: 'admin', // or 'contributor'
    signupUrl: 'https://parentlog.com/signup?code=ABC123'
  })
})
```

**Email Preview**:
- Subject: `John invited you to Emma's PocketPoppins`
- From: `PocketPoppins <invites@pocketpoppins.com>`
- Key content: Verification code, signup link, role description

---

### 2. Phone Verification Email

**Purpose**: Provide verification code for phone number validation via WhatsApp

**When Sent**: After user signs up and needs to verify their phone

**Template Features**:
- Large verification code display (6 characters)
- WhatsApp phone number (+44 7353 797314)
- Visual step-by-step instructions
- Yellow instruction box for emphasis
- 30-minute expiration notice

**Trigger Example**:

```typescript
const response = await fetch(`${process.env.WORKER_URL}/send-verification`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.WORKER_API_KEY
  },
  body: JSON.stringify({
    email: 'john@example.com',
    name: 'John',
    verificationCode: 'XYZ789'
  })
})
```

**Email Preview**:
- Subject: `Verify your phone number - PocketPoppins`
- From: `PocketPoppins <verify@pocketpoppins.com>`
- Key content: Code, WhatsApp instructions, contact saving guide

---

### 3. Welcome Email

**Purpose**: Onboard new users and provide quick start guide

**When Sent**: Immediately after successful signup (optional)

**Template Features**:
- Gradient header with personalized welcome
- Large phone number display with download contact option
- Quick start guide (4 steps)
- Feature list with checkmarks
- Pro tip callout box
- Dashboard link button
- Personalized with child's name if available

**Trigger Example**:

```typescript
const response = await fetch(`${process.env.WORKER_URL}/send-welcome`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.WORKER_API_KEY
  },
  body: JSON.stringify({
    email: 'john@example.com',
    name: 'John',
    childName: 'Emma' // Optional
  })
})
```

**Email Preview**:
- Subject: `Welcome to PocketPoppins - Your parenting journey starts now!`
- From: `PocketPoppins <welcome@pocketpoppins.com>`
- Key content: Phone number, quick start, feature list

---

### 4. Password Reset Email

**Purpose**: Allow users to securely reset their password

**When Sent**: When user requests password reset via forgot password flow

**Template Features**:
- Clear reset password button
- 60-minute expiration notice
- Security warning callout (yellow box)
- Plain text link fallback
- Simple, focused design

**Trigger Example**:

```typescript
const response = await fetch(`${process.env.WORKER_URL}/send-password-reset`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.WORKER_API_KEY
  },
  body: JSON.stringify({
    email: 'john@example.com',
    resetUrl: 'https://parentlog.com/reset-password?token=abc123...'
  })
})
```

**Email Preview**:
- Subject: `Reset your PocketPoppins password`
- From: `PocketPoppins <security@pocketpoppins.com>`
- Key content: Reset button, security notice, expiration warning

---

### 5. Weekly Summary Email

**Purpose**: Engage families with weekly recap of moments, milestones, and photos

**When Sent**: Automated every Sunday at 6 PM (configurable)

**Template Features**:
- Beautiful gradient header with child's name
- Statistics cards (milestones, moments, photos)
- Top milestones list (up to 10)
- Recent activities list (up to 5)
- Date range display
- "View Full Timeline" call-to-action
- Sent to all family members

**Automated Trigger**:
- Runs via internal cron job in worker service
- Checks `feature_weekly_summaries_enabled` flag
- Only sends to families with activity in last 7 days
- Uses database functions to aggregate stats

**Manual Trigger Example**:

```bash
curl -X POST https://groupbioworker-production.up.railway.app/send-weekly-summaries \
  -H "x-api-key: your-worker-api-key"
```

**Email Preview**:
- Subject: `This week with Emma - PocketPoppins Summary`
- From: `PocketPoppins <summaries@pocketpoppins.com>`
- Key content: Stats, milestones, activities, date range

**Database Functions Used**:
- `get_families_for_weekly_summary()` - Families with messages in last 7 days
- `get_weekly_family_stats(family_id)` - Counts and date range
- `get_weekly_milestones(family_id, limit)` - Recent milestones
- `get_weekly_activities(family_id, limit)` - Non-milestone moments
- `get_family_parent_emails(family_id)` - All parent email addresses

---

## Configuration

### Environment Variables

**Worker Service** (`/Users/eddowding/Sites/GroupBio_app/parentlog/apps/worker/.env`):

```bash
# Mailjet Credentials (required for emails)
MAILJET_API_KEY=8cdf3b9ef993c7e83ecff43cad639808
MAILJET_API_SECRET=3ef832392951be8f13cfed14dfd751f1

# Sender Configuration
MAILJET_FROM_EMAIL=noreply@pocketpoppins.com
MAILJET_FROM_NAME=PocketPoppins

# Database (for feature flags and data queries)
SUPABASE_URL=https://rnoggyahpvzcyshpbrcp.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# API Security
WORKER_API_KEY=your-secure-api-key-here
```

**Web App** (`/Users/eddowding/Sites/GroupBio_app/parentlog/apps/web/.env.local`):

```bash
# Worker URL for email endpoints
WORKER_URL=https://groupbioworker-production.up.railway.app

# Worker API key for authentication
WORKER_API_KEY=your-secure-api-key-here
```

### Mailjet Setup

1. **Create Mailjet Account**: Sign up at https://www.mailjet.com
2. **Get API Credentials**:
   - Go to Account Settings → API Key Management
   - Copy API Key and Secret Key
3. **Verify Sender Domain**:
   - Add `pocketpoppins.com` as sender domain
   - Add DNS records (SPF, DKIM)
   - Verify domain ownership
4. **Configure Email Addresses**:
   - `invites@pocketpoppins.com` - Family invitations
   - `verify@pocketpoppins.com` - Phone verification
   - `welcome@pocketpoppins.com` - Welcome emails
   - `security@pocketpoppins.com` - Password resets
   - `summaries@pocketpoppins.com` - Weekly summaries

### Graceful Degradation

If `MAILJET_API_KEY` or `MAILJET_API_SECRET` are not set:
- EmailService constructor sets `mailjet = null`
- Each method logs a warning and returns `false`
- No exceptions thrown - system continues functioning
- Useful for local development without Mailjet

---

## Worker Endpoints

All email endpoints require authentication via `x-api-key` header or `Authorization: Bearer <token>` header.

### 1. POST `/send-invitation`

Send a family invitation email.

**Request Body**:
```json
{
  "inviteeEmail": "sarah@example.com",
  "inviteeName": "Sarah",
  "familyAccountId": "uuid-here",
  "inviterName": "John",
  "childrenNames": ["Emma", "Liam"],
  "invitationCode": "ABC123",
  "role": "admin",
  "signupUrl": "https://parentlog.com/signup?code=ABC123"
}
```

**Required Fields**: `inviteeEmail`, `inviteeName`, `familyAccountId`, `inviterName`, `role`

**Response**:
```json
{ "success": true }
```

**Errors**:
- `400`: Missing required fields
- `500`: Failed to send email

---

### 2. POST `/send-verification`

Send a phone verification code email.

**Request Body**:
```json
{
  "email": "john@example.com",
  "name": "John",
  "verificationCode": "XYZ789"
}
```

**Required Fields**: `email`, `name`, `verificationCode`

**Response**:
```json
{ "success": true }
```

---

### 3. POST `/send-welcome`

Send a welcome email to new user.

**Request Body**:
```json
{
  "email": "john@example.com",
  "name": "John",
  "childName": "Emma"
}
```

**Required Fields**: `email`, `name` (childName optional)

**Response**:
```json
{ "success": true }
```

---

### 4. POST `/send-password-reset`

Send password reset email with secure link.

**Request Body**:
```json
{
  "email": "john@example.com",
  "resetUrl": "https://parentlog.com/reset-password?token=abc123..."
}
```

**Required Fields**: `email`, `resetUrl`

**Response**:
```json
{ "success": true }
```

---

### 5. POST `/send-weekly-summaries`

Manually trigger weekly summary emails for all eligible families.

**Request Body**: None (empty POST)

**Authentication**: Required (`x-api-key` header)

**Response**:
```json
{
  "message": "Weekly summaries sent",
  "total_families": 5,
  "success": 4,
  "errors": 1
}
```

**Process**:
1. Check `feature_weekly_summaries_enabled` flag
2. Query families with messages in last 7 days
3. For each family:
   - Get weekly stats (moments, milestones, photos)
   - Get recent milestones (up to 10)
   - Get recent activities (up to 5)
   - Get all parent emails
   - Send summary email to each parent
4. Return success/error counts

**Example**:
```bash
curl -X POST https://groupbioworker-production.up.railway.app/send-weekly-summaries \
  -H "x-api-key: your-worker-api-key"
```

---

## Feature Flags

Feature flags are stored in the `system_config` table and control email behavior.

### `feature_weekly_summaries_enabled`

**Type**: Boolean (`'true'` or `'false'`)

**Default**: `'true'`

**Purpose**: Enable/disable automated weekly summary emails

**Query**:
```sql
SELECT value FROM system_config
WHERE key = 'feature_weekly_summaries_enabled';
```

**Update**:
```sql
UPDATE system_config
SET value = 'false'
WHERE key = 'feature_weekly_summaries_enabled';
```

### `weekly_summary_send_day`

**Type**: Integer (0-6, where 0 = Sunday)

**Default**: `'0'` (Sunday)

**Purpose**: Day of week to send summaries

**Note**: Currently only Sunday is implemented in cron schedule

### `weekly_summary_send_hour`

**Type**: Integer (0-23)

**Default**: `'18'` (6 PM)

**Purpose**: Hour of day to send summaries

**Note**: Currently hard-coded to 18 (6 PM) in cron schedule

### Checking Feature Flags

**From Web App**:
```typescript
const { data } = await supabase
  .from('system_config')
  .select('value')
  .eq('key', 'feature_weekly_summaries_enabled')
  .single()

const isEnabled = data?.value === 'true'
```

**From SQL**:
```sql
-- View all email-related flags
SELECT * FROM system_config
WHERE key LIKE '%email%' OR key LIKE '%summary%';
```

---

## Automated Jobs

### Weekly Summary Cron Job

**Schedule**: Every Sunday at 6:00 PM

**Implementation**: Internal worker service interval scheduler

**Location**: `/Users/eddowding/Sites/GroupBio_app/parentlog/apps/worker/src/index.ts` (lines 234-350)

**How It Works**:

1. **Scheduling Logic**:
   ```typescript
   // Calculate time until next Sunday 6pm
   const now = new Date()
   const nextSunday = new Date(now)
   const daysUntilSunday = (7 - now.getDay()) % 7
   nextSunday.setDate(now.getDate() + (daysUntilSunday === 0 ? 7 : daysUntilSunday))
   nextSunday.setHours(18, 0, 0, 0)

   // If past Sunday 6pm this week, schedule next week
   if (nextSunday <= now) {
     nextSunday.setDate(nextSunday.getDate() + 7)
   }
   ```

2. **Execution Flow**:
   - Check `feature_weekly_summaries_enabled` flag
   - Call `get_families_for_weekly_summary()` function
   - For each family:
     - Get stats via `get_weekly_family_stats()`
     - Get milestones via `get_weekly_milestones()`
     - Get activities via `get_weekly_activities()`
     - Get parent emails via `get_family_parent_emails()`
     - Send email to all parents
   - Log success/error counts
   - Reschedule for next Sunday

3. **Startup**:
   - Job starts when worker service initializes
   - Logs next scheduled run time
   - Survives Railway deployments and restarts

**Logs Example**:
```
Next weekly summary scheduled for 2025-10-19T18:00:00.000Z (in 72 hours)
Starting scheduled weekly summary emails...
Sending weekly summaries to 5 families
Weekly summary sent to 2 parents for family abc-123
Scheduled weekly summary complete: 5 succeeded, 0 failed
```

### Manual Testing

Trigger immediately without waiting:

```bash
curl -X POST https://groupbioworker-production.up.railway.app/send-weekly-summaries \
  -H "x-api-key: your-worker-api-key" \
  -H "Content-Type: application/json"
```

---

## Testing

### Development Environment

**Option 1: Mock Mode** (No Mailjet required)

1. Don't set `MAILJET_API_KEY` and `MAILJET_API_SECRET`
2. EmailService will gracefully degrade
3. Check logs for "Skipping [email type]: MAILJET_API_KEY or MAILJET_API_SECRET missing"

**Option 2: Mailjet Sandbox**

1. Use Mailjet sandbox credentials
2. Emails won't actually send but API calls succeed
3. View in Mailjet dashboard

**Option 3: Test Email Address**

1. Use real Mailjet credentials
2. Send to your own test email
3. Verify delivery and template rendering

### Testing Each Email Type

#### 1. Test Invitation Email

```bash
curl -X POST http://localhost:3003/send-invitation \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-worker-api-key" \
  -d '{
    "inviteeEmail": "test@example.com",
    "inviteeName": "Test User",
    "familyAccountId": "00000000-0000-0000-0000-000000000001",
    "inviterName": "Admin User",
    "childrenNames": ["Test Child"],
    "invitationCode": "TEST01",
    "role": "admin",
    "signupUrl": "http://localhost:3000/signup?code=TEST01"
  }'
```

#### 2. Test Verification Email

```bash
curl -X POST http://localhost:3003/send-verification \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-worker-api-key" \
  -d '{
    "email": "test@example.com",
    "name": "Test User",
    "verificationCode": "VERIFY"
  }'
```

#### 3. Test Welcome Email

```bash
curl -X POST http://localhost:3003/send-welcome \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-worker-api-key" \
  -d '{
    "email": "test@example.com",
    "name": "Test User",
    "childName": "Test Child"
  }'
```

#### 4. Test Password Reset Email

```bash
curl -X POST http://localhost:3003/send-password-reset \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-worker-api-key" \
  -d '{
    "email": "test@example.com",
    "resetUrl": "http://localhost:3000/reset-password?token=test123"
  }'
```

#### 5. Test Weekly Summary (Production Only)

```bash
# This requires actual family data in database
curl -X POST https://groupbioworker-production.up.railway.app/send-weekly-summaries \
  -H "x-api-key: your-worker-api-key"
```

### Checking Email Logs

**Worker Logs** (Railway):
```bash
# Via Railway CLI
railway logs --service worker

# Look for:
# - "Family invitation sent to..."
# - "Weekly summary sent to..."
# - "Failed to send [email type]"
```

**Mailjet Dashboard**:
1. Log in to https://app.mailjet.com
2. Go to Statistics → Messages
3. View delivery status, opens, clicks
4. Check bounce/spam reports

**Supabase Logs** (if logging to database):
```sql
-- Example custom logging table (if implemented)
SELECT * FROM email_logs
WHERE created_at > NOW() - INTERVAL '1 day'
ORDER BY created_at DESC;
```

---

## Template Customization

### Customizing Email Templates

Email templates are defined inline in `/Users/eddowding/Sites/GroupBio_app/parentlog/apps/worker/src/lib/email-service.ts`.

**To customize:**

1. **Read the file**:
   ```bash
   cd apps/worker/src/lib
   nano email-service.ts  # or your preferred editor
   ```

2. **Locate the method** (e.g., `sendWelcomeEmail`)

3. **Edit the `htmlContent` and `textContent` variables**

4. **Rebuild and deploy**:
   ```bash
   pnpm build
   # Deploy to Railway or restart local worker
   ```

### Common Customizations

#### Change Brand Colors

Find and replace color codes:
- `#4F46E5` → Indigo primary color (buttons, headers)
- `#EEF2FF` → Light indigo background
- `#FEF3C7` → Yellow warning/tip boxes
- `#f9fafb` → Light gray background

#### Add Logo Image

Add to header section:
```html
<div class="header">
  <img src="https://yourdomain.com/logo.png" alt="PocketPoppins" style="max-width: 200px;">
  <h1>Welcome to PocketPoppins</h1>
</div>
```

#### Change Phone Number

Replace all instances of `+44 7353 797314` with your WhatsApp business number.

#### Customize Footer

Edit footer sections in each template:
```html
<div class="footer">
  <p>Custom footer text</p>
  <p>© 2025 Your Company. Your tagline.</p>
</div>
```

### Template Best Practices

1. **Always include text version**: Email clients may block HTML
2. **Keep HTML simple**: Avoid complex CSS (many clients don't support it)
3. **Test across clients**: Gmail, Outlook, Apple Mail render differently
4. **Mobile-first**: Use max-width: 600px for main container
5. **Inline CSS**: External stylesheets often blocked
6. **Alt text for images**: Accessibility and fallback
7. **Clear CTAs**: Large, obvious buttons for primary actions

### Template Testing Tools

- **Litmus**: https://litmus.com (email client previews)
- **Email on Acid**: https://www.emailonacid.com
- **Mailjet Preview**: Built-in preview in Mailjet dashboard
- **Send to yourself**: Always test in real email clients

---

## Troubleshooting

### Emails Not Sending

**Symptom**: API returns success but no email arrives

**Checks**:

1. **Verify Mailjet credentials**:
   ```bash
   # In worker service
   echo $MAILJET_API_KEY
   echo $MAILJET_API_SECRET
   ```

2. **Check worker logs**:
   ```bash
   railway logs --service worker | grep -i email
   # Look for "Skipping [email type]" or error messages
   ```

3. **Verify sender domain**:
   - Log in to Mailjet dashboard
   - Check domain verification status
   - Ensure DNS records are correct (SPF, DKIM)

4. **Check spam folder**: First emails often go to spam

5. **Test Mailjet connectivity**:
   ```bash
   cd /Users/eddowding/Sites/GroupBio_app/parentlog
   node test-mailjet.ts
   ```

### Emails Go to Spam

**Causes**:
- Sender domain not verified
- Missing SPF/DKIM records
- High bounce rate
- Low engagement rate

**Solutions**:

1. **Verify sender domain** in Mailjet dashboard
2. **Add DNS records**:
   ```
   TXT record: v=spf1 include:spf.mailjet.com ~all
   DKIM: (provided by Mailjet after domain verification)
   ```
3. **Authenticate email addresses**: Use verified sender addresses only
4. **Improve content**: Avoid spam trigger words, balance text/images
5. **Warm up domain**: Start with low volume, gradually increase

### API Returns 401 Unauthorized

**Cause**: Missing or invalid `WORKER_API_KEY`

**Solution**:

1. **Set WORKER_API_KEY** in worker environment
2. **Pass in header** from web app:
   ```typescript
   headers: {
     'x-api-key': process.env.WORKER_API_KEY
   }
   ```
3. **Verify match**: Same key in both services

### Weekly Summaries Not Sending

**Checks**:

1. **Feature flag enabled**:
   ```sql
   SELECT value FROM system_config
   WHERE key = 'feature_weekly_summaries_enabled';
   -- Should return 'true'
   ```

2. **Worker service running**:
   ```bash
   railway logs --service worker | grep "Weekly summary"
   ```

3. **Families have activity**:
   ```sql
   SELECT * FROM get_families_for_weekly_summary();
   -- Should return families with messages in last 7 days
   ```

4. **Check cron schedule**:
   ```bash
   # Worker logs show next scheduled time
   railway logs --service worker | grep "Next weekly summary scheduled"
   ```

5. **Manually trigger**:
   ```bash
   curl -X POST https://groupbioworker-production.up.railway.app/send-weekly-summaries \
     -H "x-api-key: your-key"
   ```

### Template Rendering Issues

**Symptom**: Email looks broken or unstyled

**Causes**:
- Email client doesn't support CSS
- Missing inline styles
- External resources blocked

**Solutions**:

1. **Use inline CSS**: Avoid `<style>` tags
2. **Test in multiple clients**: Gmail, Outlook, Apple Mail
3. **Provide text fallback**: Always include `TextPart`
4. **Use tables for layout**: More reliable than divs in email
5. **Avoid external images**: Use data URIs or trusted CDN

### Database Function Errors

**Symptom**: Weekly summaries fail with RPC errors

**Debug**:

```sql
-- Test each function individually
SELECT * FROM get_families_for_weekly_summary();

SELECT * FROM get_weekly_family_stats('your-family-id-here');

SELECT * FROM get_weekly_milestones('your-family-id-here', 10);

SELECT * FROM get_weekly_activities('your-family-id-here', 5);

SELECT * FROM get_family_parent_emails('your-family-id-here');
```

**Common Issues**:
- Functions not created (run migration 011)
- Permissions issue (ensure `SECURITY DEFINER`)
- No data in tables (create test messages)

### High Bounce Rate

**Causes**:
- Invalid email addresses
- Mailboxes full
- Emails blocked by recipient server

**Solutions**:

1. **Validate emails** before sending:
   ```typescript
   const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
   if (!emailRegex.test(email)) {
     throw new Error('Invalid email')
   }
   ```

2. **Monitor Mailjet statistics**: Check bounce types
3. **Remove hard bounces**: Delete or flag invalid addresses
4. **Retry soft bounces**: Temporary failures may succeed later

### Performance Issues

**Symptom**: Weekly summaries take too long to send

**Optimizations**:

1. **Batch sending**: Process families in parallel
   ```typescript
   const batches = chunk(families, 10)
   for (const batch of batches) {
     await Promise.all(batch.map(family => sendEmail(family)))
   }
   ```

2. **Limit query results**: Only fetch necessary data
3. **Cache family context**: Store pre-computed summaries
4. **Use database indexes**: Ensure `timestamp`, `family_account_id` indexed

---

## Quick Reference

### Environment Variables Summary

| Variable | Location | Required | Default | Purpose |
|----------|----------|----------|---------|---------|
| `MAILJET_API_KEY` | Worker | Yes | - | Mailjet authentication |
| `MAILJET_API_SECRET` | Worker | Yes | - | Mailjet authentication |
| `MAILJET_FROM_EMAIL` | Worker | No | Per-email default | Sender email address |
| `WORKER_URL` | Web | Yes | - | Worker service URL |
| `WORKER_API_KEY` | Both | Recommended | - | API authentication |

### Email Types Summary

| Email Type | Endpoint | When Sent | Key Features |
|------------|----------|-----------|--------------|
| Family Invitation | `/send-invitation` | Admin invites member | Verification code, role description |
| Phone Verification | `/send-verification` | After signup | WhatsApp setup instructions |
| Welcome | `/send-welcome` | New user onboarding | Quick start guide, feature list |
| Password Reset | `/send-password-reset` | Forgot password flow | Secure reset link, 60 min expiry |
| Weekly Summary | `/send-weekly-summaries` | Every Sunday 6 PM | Stats, milestones, activities |

### Database Functions Summary

| Function | Purpose | Returns |
|----------|---------|---------|
| `get_families_for_weekly_summary()` | Eligible families | family_id, child_name, message_count |
| `get_weekly_family_stats(family_id)` | Week statistics | moments, milestones, photos, dates |
| `get_weekly_milestones(family_id, limit)` | Recent milestones | message_id, content, timestamp |
| `get_weekly_activities(family_id, limit)` | Recent activities | message_id, content, timestamp |
| `get_family_parent_emails(family_id)` | Parent emails | email, name |

### Common curl Commands

```bash
# Test invitation email
curl -X POST $WORKER_URL/send-invitation \
  -H "x-api-key: $WORKER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"inviteeEmail":"test@example.com","inviteeName":"Test","familyAccountId":"uuid","inviterName":"John","role":"admin","invitationCode":"ABC123"}'

# Trigger weekly summaries
curl -X POST $WORKER_URL/send-weekly-summaries \
  -H "x-api-key: $WORKER_API_KEY"

# Check worker health
curl $WORKER_URL/health
```

---

## Related Documentation

- [MAILJET_SETUP.md](/Users/eddowding/Sites/GroupBio_app/parentlog/MAILJET_SETUP.md) - Mailjet account setup guide
- [DEVELOPER_GUIDELINES.md](/Users/eddowding/Sites/GroupBio_app/parentlog/DEVELOPER_GUIDELINES.md) - Project overview
- [Migration 011](/Users/eddowding/Sites/GroupBio_app/parentlog/packages/database/migrations/011_weekly_summary_emails.sql) - Weekly summary database setup

---

**Last Updated**: 2025-10-15
**Maintained By**: PocketPoppins Engineering Team
