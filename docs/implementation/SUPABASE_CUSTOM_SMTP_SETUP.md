# Configure Supabase to Use Mailjet for Auth Emails

## Problem

Supabase Auth sends password reset, email verification, and magic link emails using Supabase's built-in email service, not your Mailjet configuration. This is why you see emails from "Supabase Auth" instead of branded emails from your domain.

## Solution: Configure Custom SMTP in Supabase

Follow these steps to make Supabase use Mailjet for all auth emails:

### Step 1: Get Mailjet SMTP Credentials

1. Log into your Mailjet account
2. Go to **Account Settings** → **SMTP & API Settings**
3. Note these credentials:
   - **SMTP Server**: `in-v3.mailjet.com`
   - **Port**: `587` (or `465` for SSL)
   - **Username**: Your Mailjet API Key (same as `MAILJET_API_KEY`)
   - **Password**: Your Mailjet Secret Key (same as `MAILJET_API_SECRET`)

### Step 2: Configure Supabase SMTP Settings

1. Go to your Supabase project dashboard
2. Navigate to **Authentication** → **Email Settings**
3. Scroll to **SMTP Settings** section
4. Click **"Enable Custom SMTP"**
5. Fill in the following:

```
SMTP Host: in-v3.mailjet.com
SMTP Port: 587
SMTP Username: <your-mailjet-api-key>
SMTP Password: <your-mailjet-secret-key>
Sender Email: noreply@pocketpoppins.com
Sender Name: PocketPoppins
```

6. Click **"Save"**

### Step 3: Customize Email Templates

After SMTP is configured, customize the email templates:

1. In Supabase dashboard, go to **Authentication** → **Email Templates**
2. Customize each template:

#### Password Reset Template

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password - PocketPoppins</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="text-align: center; padding: 20px 0;">
      <h1 style="color: #000; font-size: 24px; margin: 0;">PocketPoppins</h1>
    </div>

    <div style="background: #f9fafb; border-radius: 8px; padding: 30px; margin: 20px 0;">
      <h2 style="color: #111827; font-size: 20px; margin: 0 0 20px 0;">Reset Your Password</h2>

      <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 20px 0;">
        We received a request to reset your password for your PocketPoppins account.
      </p>

      <p style="margin: 30px 0;">
        <a href="{{ .ConfirmationURL }}"
           style="display: inline-block; background: #84cc16; color: #000; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">
          Reset Password
        </a>
      </p>

      <p style="color: #6b7280; font-size: 14px; line-height: 1.5; margin: 20px 0 0 0;">
        This link will expire in 60 minutes. If you didn't request a password reset, you can safely ignore this email.
      </p>
    </div>

    <div style="text-align: center; padding: 20px 0; color: #9ca3af; font-size: 12px;">
      <p>© 2025 PocketPoppins. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
```

#### Confirmation Email (Email Verification)

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirm Your Email - PocketPoppins</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="text-align: center; padding: 20px 0;">
      <h1 style="color: #000; font-size: 24px; margin: 0;">PocketPoppins</h1>
    </div>

    <div style="background: #f9fafb; border-radius: 8px; padding: 30px; margin: 20px 0;">
      <h2 style="color: #111827; font-size: 20px; margin: 0 0 20px 0;">Welcome to PocketPoppins! 👋</h2>

      <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 20px 0;">
        Thanks for signing up! Please confirm your email address to get started logging your child's precious moments.
      </p>

      <p style="margin: 30px 0;">
        <a href="{{ .ConfirmationURL }}"
           style="display: inline-block; background: #84cc16; color: #000; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">
          Confirm Email
        </a>
      </p>

      <p style="color: #6b7280; font-size: 14px; line-height: 1.5; margin: 20px 0 0 0;">
        This link will expire in 24 hours. If you didn't create an account, you can safely ignore this email.
      </p>
    </div>

    <div style="text-align: center; padding: 20px 0; color: #9ca3af; font-size: 12px;">
      <p>© 2025 PocketPoppins. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
```

#### Magic Link Template

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Magic Link - PocketPoppins</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="text-align: center; padding: 20px 0;">
      <h1 style="color: #000; font-size: 24px; margin: 0;">PocketPoppins</h1>
    </div>

    <div style="background: #f9fafb; border-radius: 8px; padding: 30px; margin: 20px 0;">
      <h2 style="color: #111827; font-size: 20px; margin: 0 0 20px 0;">Your Magic Link</h2>

      <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 20px 0;">
        Click the button below to sign in to your PocketPoppins account:
      </p>

      <p style="margin: 30px 0;">
        <a href="{{ .ConfirmationURL }}"
           style="display: inline-block; background: #84cc16; color: #000; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">
          Sign In
        </a>
      </p>

      <p style="color: #6b7280; font-size: 14px; line-height: 1.5; margin: 20px 0 0 0;">
        This link will expire in 60 minutes. If you didn't request this link, you can safely ignore this email.
      </p>
    </div>

    <div style="text-align: center; padding: 20px 0; color: #9ca3af; font-size: 12px;">
      <p>© 2025 PocketPoppins. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
```

### Step 4: Test the Configuration

1. Go to your app's login page
2. Click "Forgot Password"
3. Enter your email
4. Check your inbox - you should now receive an email from `noreply@pocketpoppins.com` with your custom branding

## Important Notes

### Rate Limits

Mailjet free tier allows:
- **200 emails per day**
- **6,000 emails per month**

If you send more auth emails than this, consider upgrading your Mailjet plan.

### Deliverability

For best email deliverability:

1. **Verify your domain** in Mailjet (Settings → Sender Domains)
2. **Set up SPF record** in your DNS:
   ```
   v=spf1 include:spf.mailjet.com ~all
   ```

3. **Set up DKIM** - Mailjet will provide the DKIM records after domain verification

4. **Set up DMARC** (optional but recommended):
   ```
   v=DMARC1; p=none; rua=mailto:dmarc@pocketpoppins.com
   ```

### Troubleshooting

#### Emails Still Coming from Supabase

1. Make sure you clicked "Save" after entering SMTP settings
2. Wait a few minutes for changes to propagate
3. Clear your browser cache
4. Try password reset again

#### SMTP Connection Failed

1. **Check port**: Use `587` for TLS or `465` for SSL
2. **Verify credentials**: Ensure API key and secret are correct
3. **Check Mailjet status**: Visit status.mailjet.com
4. **Check firewall**: Ensure Supabase can connect to Mailjet's SMTP server

#### Emails Going to Spam

1. Complete domain verification in Mailjet
2. Set up SPF, DKIM, and DMARC records
3. Warm up your domain by sending gradually increasing volumes
4. Avoid spam trigger words in email content

### Alternative: Supabase Edge Functions

If you prefer more control, you can disable Supabase emails entirely and use Edge Functions to send via Mailjet:

1. Disable Supabase auth emails in dashboard
2. Create Edge Functions for password reset, etc.
3. Use your existing Mailjet integration

This gives you complete control but requires more implementation work.

## Summary

After following these steps:
- ✅ All Supabase auth emails will come from `noreply@pocketpoppins.com`
- ✅ Emails will use your custom branding and templates
- ✅ You'll have consistent email delivery across your app
- ✅ You can track all emails in your Mailjet dashboard

## Related Documentation

- [Mailjet Setup](./MAILJET_SETUP.md) - General Mailjet configuration
- [Supabase Auth Docs](https://supabase.com/docs/guides/auth/auth-smtp) - Official SMTP setup guide
