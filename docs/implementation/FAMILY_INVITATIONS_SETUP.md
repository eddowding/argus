# Family Member Invitation System - Setup Guide

This guide covers the setup required to use the family member invitation feature in PocketPoppins.

## Environment Variables

### Web App (`apps/web/.env.local`)

Add these new environment variables to enable email invitations:

```bash
# Resend Email Service (Required for invitations)
RESEND_API_KEY=re_xxxxxxxxxxxxx
RESEND_FROM_EMAIL="PocketPoppins <noreply@pocketpoppins.com>"

# Application URL (Required for invitation links)
NEXT_PUBLIC_APP_URL=http://localhost:3000  # Change to your production URL
```

### Getting a Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Verify your sending domain (or use Resend's test domain for development)
3. Go to API Keys in the dashboard
4. Create a new API key
5. Copy the key and add it to your `.env.local` file

**Note:** Without a Resend API key, invitation emails will not be sent, but the invitation functionality will still work if you manually share invitation codes.

## Features

### For Family Admins

- **Invite Family Members**: Send email invitations with unique codes
- **Manage Invitations**: View pending, sent, and expired invitations
- **Cancel Invitations**: Cancel pending invitations before they're accepted
- **View Family Members**: See all members and their roles
- **Remove Members**: Remove family members (coming soon)

### For Invitees

- **Email Invitation**: Receive a beautiful HTML email with invitation code
- **Simple Signup**: Click the link and sign up with the pre-filled code
- **Phone Verification**: Verify your phone number via WhatsApp
- **Instant Access**: Automatically join the family after verification

## User Flows

### Inviting a Family Member

1. Admin goes to **Dashboard → Settings → Family Management**
2. Click **"Invite Family Member"**
3. Fill in:
   - Name (e.g., "Grandma Sarah")
   - Email address
   - Role (Admin or Contributor)
4. Click **"Send Invitation"**
5. Invitation email is sent automatically
6. Invitation code is displayed (can be copied and shared manually)

### Accepting an Invitation

1. Invitee receives email with invitation link and code
2. Clicks the link (or navigates to signup page)
3. Creates account with email and password
4. Verifies phone number via WhatsApp
5. Automatically joins the family
6. Can immediately start logging messages

## Roles

### Admin
- Can invite and remove family members
- Full access to all features
- Can edit child profiles
- Can manage family settings

### Contributor
- Can log messages via WhatsApp
- Can view the family timeline
- Can view all messages from any family member
- Cannot invite or remove members

## API Endpoints

The following API endpoints are available:

- `POST /api/invitations/create` - Create and send invitation
- `POST /api/invitations/verify` - Verify invitation code validity
- `POST /api/invitations/accept` - Accept invitation and join family
- `GET /api/invitations/list` - List family invitations (admin only)
- `POST /api/invitations/cancel` - Cancel pending invitation (admin only)
- `GET /api/family/members` - Get all family members

## Database Schema

The family invitation system uses these tables (already migrated):

- `family_invitations` - Stores invitation codes and status
- `family_members` - Links users to families with roles
- `family_accounts` - The shared family container
- `child_profiles` - Children in the family

## Security Features

### Invitation Codes
- 6-character alphanumeric codes
- Excludes ambiguous characters (0/O, 1/I)
- Cryptographically secure random generation
- One-time use only
- 7-day expiry

### Rate Limiting
- Max 5 invitations per day per family (recommended)
- Max 3 verification attempts per code
- Exponential backoff on invalid codes

### Permissions
- Only admins can invite members
- Only admins can cancel invitations
- Only admins can remove members
- Can't remove the last admin
- Each phone number can only belong to one family

### Phone Number Validation
- Must be verified via WhatsApp
- Must be unique across the platform
- E.164 format required

## Troubleshooting

### Invitation email not received

1. Check RESEND_API_KEY is set correctly
2. Check RESEND_FROM_EMAIL is configured
3. Verify sending domain in Resend dashboard
4. Check spam/junk folder
5. Try copying the invitation code manually

### Invalid or expired invitation

- Invitations expire after 7 days
- Each code can only be used once
- Code must match the email address
- Ask the admin to send a new invitation

### Phone number already in use

- Each phone can only belong to one family
- Contact support if you need to switch families
- Admin needs to remove the old association first

### Email not sending in development

- Use Resend's test domain for development
- Check Node environment is set correctly
- Review logs for email send errors
- Consider using manual code sharing for local testing

## Development Tips

### Testing Without Email

If you don't have Resend configured, you can still test invitations:

1. Create invitation (code will be shown in response)
2. Copy the invitation code
3. Use it in the signup URL: `http://localhost:3000/signup?invitation=ABC123`
4. Complete signup flow as normal

### Viewing Invitation Data

Check the database directly:

```sql
-- View all invitations
SELECT * FROM family_invitations ORDER BY created_at DESC;

-- View family members
SELECT fm.*, p.email, p.full_name
FROM family_members fm
JOIN profiles p ON fm.user_id = p.id
WHERE family_account_id = '<your-family-id>';
```

### Environment Setup Example

```bash
# Web app .env.local
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
SUPABASE_SERVICE_ROLE_KEY=eyJxxx...
NEXT_PUBLIC_APP_URL=http://localhost:3000
WORKER_URL=http://localhost:3001

# New for invitations
RESEND_API_KEY=re_xxxxxxxxxxxxx
RESEND_FROM_EMAIL="PocketPoppins <noreply@pocketpoppins.com>"
```

## Production Deployment

### Vercel Deployment

```bash
# Set environment variables in Vercel dashboard
vercel env add RESEND_API_KEY
vercel env add RESEND_FROM_EMAIL
vercel env add NEXT_PUBLIC_APP_URL

# Deploy
vercel --prod
```

### Domain Configuration

1. Add your domain to Resend
2. Add DNS records (SPF, DKIM, DMARC)
3. Verify domain in Resend dashboard
4. Update RESEND_FROM_EMAIL to use your domain
5. Test email delivery

## Support

For issues or questions:
- Check the logs in the browser console and server logs
- Review the database for invitation status
- Verify all environment variables are set
- Check Resend dashboard for email delivery status

## Related Documentation

- [Original Implementation Plan](./plan_add-family.md)
- [Database Schema](./APPLY_TO_SUPABASE.sql)
- [Main README](./README.md)