# Mailjet Email Integration Setup

This document provides instructions for configuring Mailjet as the email service provider for the PocketPoppins application.

## Overview

The application uses Mailjet Send API v3.1 to send transactional emails including:
- Family invitations
- Phone verification codes
- Weekly summaries

## Prerequisites

1. A Mailjet account (sign up at https://www.mailjet.com)
2. Verified sender email addresses/domains in Mailjet
3. Your Mailjet API credentials

## Getting Your Mailjet Credentials

1. Log in to your Mailjet account
2. Navigate to **Account Settings** > **REST API** > **API Key Management**
3. Copy your **API Key** and **Secret Key**
4. You can also create a new API key pair if needed

## Environment Variables

### For Web App (`apps/web/.env.local`)

```bash
# Mailjet Configuration
MAILJET_API_KEY=8cdf3b9ef993c7e83ecff43cad639808
MAILJET_API_SECRET=3ef832392951be8f13cfed14dfd751f1

# Optional: Customize sender information
MAILJET_FROM_EMAIL=noreply@pocketpoppins.com
MAILJET_FROM_NAME=PocketPoppins
```

### For Worker App (`apps/worker/.env`)

```bash
# Mailjet Configuration
MAILJET_API_KEY=8cdf3b9ef993c7e83ecff43cad639808
MAILJET_API_SECRET=3ef832392951be8f13cfed14dfd751f1

# Optional: Customize sender information
MAILJET_FROM_EMAIL=noreply@pocketpoppins.com
```

## Email Types and Templates

### 1. Family Invitation Email
**Sender:** invites@pocketpoppins.com
**Purpose:** Invite new family members to join a PocketPoppins family account

**Includes:**
- Verification code
- Role information (admin/contributor)
- Setup instructions
- 7-day expiration notice

### 2. Phone Verification Email
**Sender:** verify@pocketpoppins.com
**Purpose:** Verify user's phone number for WhatsApp integration

**Includes:**
- Verification code
- WhatsApp number to text
- Step-by-step verification instructions
- 30-minute expiration notice

### 3. Weekly Summary Email
**Sender:** summaries@pocketpoppins.com
**Purpose:** Weekly digest of child's milestones and moments

**Includes:**
- Milestone count
- Total moments
- Photo count
- Recent activities
- Link to full timeline

## Domain Configuration

To ensure high deliverability, you should:

1. **Verify Your Sender Domain** in Mailjet:
   - Go to Account Settings > Sender Domains & Addresses
   - Add your domain: pocketpoppins.com
   - Complete the DNS verification process (SPF, DKIM, DMARC)

2. **Add Specific Sender Addresses**:
   - invites@pocketpoppins.com
   - verify@pocketpoppins.com
   - summaries@pocketpoppins.com

## Testing Emails

You can test email sending with:

```typescript
// Test invitation email
import { sendInvitationEmail } from './lib/email/sender'

await sendInvitationEmail('test@example.com', {
  inviterName: 'John Doe',
  childrenNames: ['Emma'],
  invitationCode: 'ABC123',
  expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  signupUrl: 'https://parentlog.com/signup'
})
```

## Monitoring

Monitor your email sending through the Mailjet dashboard:
- **Statistics**: Track opens, clicks, bounces
- **Logs**: View detailed delivery logs
- **Alerts**: Set up alerts for delivery issues

## Troubleshooting

### Emails Not Sending

1. **Check API Credentials**: Ensure `MAILJET_API_KEY` and `MAILJET_API_SECRET` are correctly set
2. **Verify Sender**: Make sure sender email is verified in Mailjet
3. **Check Logs**: Review application logs for error messages
4. **Test API Connection**: Use curl to test Mailjet API directly:

```bash
curl -s \
  -X POST \
  --user "YOUR_API_KEY:YOUR_API_SECRET" \
  https://api.mailjet.com/v3.1/send \
  -H 'Content-Type: application/json' \
  -d '{
    "Messages":[
      {
        "From": {
          "Email": "noreply@pocketpoppins.com",
          "Name": "PocketPoppins"
        },
        "To": [
          {
            "Email": "test@example.com"
          }
        ],
        "Subject": "Test Email",
        "TextPart": "This is a test email",
        "HTMLPart": "<p>This is a test email</p>"
      }
    ]
  }'
```

### Email Deliverability Issues

1. **Complete Domain Verification**: Ensure SPF, DKIM, and DMARC records are properly configured
2. **Warm Up Domain**: Start with low volume and gradually increase
3. **Monitor Bounce Rates**: Check Mailjet dashboard for bounce reports
4. **Avoid Spam Triggers**: Review email content for spam trigger words

## Rate Limits

Mailjet free tier includes:
- 6,000 emails per month (200 emails per day)

For higher volumes, consider upgrading your Mailjet plan.

## Migration from Resend

The application has been migrated from Resend to Mailjet. Key changes:

1. **Package**: `resend` → `node-mailjet`
2. **API Format**: Resend's simple API → Mailjet's v3.1 Messages format
3. **Environment Variables**: `RESEND_API_KEY` → `MAILJET_API_KEY` + `MAILJET_API_SECRET`

Both packages can coexist during migration if needed.

## Security Best Practices

1. **Never Commit Credentials**: Keep `.env` files out of version control
2. **Use Environment Variables**: Store credentials in environment variables
3. **Rotate Keys Regularly**: Create new API keys periodically
4. **Monitor Usage**: Watch for unusual sending patterns
5. **Use Different Keys**: Consider separate keys for development and production

## Support

- Mailjet Documentation: https://dev.mailjet.com
- Mailjet Support: https://www.mailjet.com/support/
- Application Issues: Contact your development team
