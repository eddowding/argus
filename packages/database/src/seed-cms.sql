-- Seed initial CMS content for Privacy Policy and Terms of Use
-- Run this after applying schema.sql

-- Privacy Policy
INSERT INTO cms_pages (slug, title, content, version, created_at)
VALUES (
  'privacy',
  'Privacy Policy',
  '# Privacy Policy

**Last Updated:** ' || CURRENT_DATE || '

## Introduction

Welcome to ParentLog. We are committed to protecting your privacy and ensuring you have a positive experience using our application. This Privacy Policy explains how we collect, use, and protect your personal information.

## Information We Collect

### Account Information
- Email address
- Name (if provided)
- WhatsApp phone number (when you connect your WhatsApp account)

### Message Data
- WhatsApp messages you choose to capture and analyze
- Message metadata (timestamps, sender information)
- Analysis results (classifications, sentiment)

### Usage Information
- How you interact with the application
- Feature usage statistics
- Error logs and diagnostic data

## How We Use Your Information

We use the information we collect to:

1. **Provide the Service**: Enable WhatsApp message capture and analysis
2. **Improve the Service**: Understand how users interact with our features
3. **Communication**: Send you updates about the service (with your consent)
4. **Security**: Protect against unauthorized access and abuse

## Data Storage and Security

- All data is encrypted at rest and in transit
- We use Supabase (PostgreSQL) for secure data storage
- Row Level Security (RLS) ensures your data is isolated from other users
- Your WhatsApp session credentials are stored securely and never shared

## Data Sharing

We **do not sell, trade, or rent** your personal information to third parties. We may share data only in these circumstances:

- **With Your Consent**: When you explicitly authorize us to share specific information
- **Legal Requirements**: When required by law, subpoena, or court order
- **Service Providers**: With trusted partners who help us operate the service (e.g., Supabase for hosting)

## Your Rights

You have the right to:

- **Access**: Request a copy of your data
- **Correction**: Update or correct your information
- **Deletion**: Request deletion of your account and all associated data
- **Export**: Download your data in a portable format

To exercise these rights, please contact us at [your-email@example.com].

## Data Retention

- Active account data is retained as long as your account is active
- When you delete your account, all data is permanently removed within 30 days
- Backup data is retained for 90 days for recovery purposes

## Children''s Privacy

ParentLog is not intended for users under 13 years of age. We do not knowingly collect personal information from children under 13.

## Changes to This Policy

We may update this Privacy Policy from time to time. We will notify you of any material changes by:

- Posting the new Privacy Policy on this page
- Updating the "Last Updated" date
- Sending you an email notification (if applicable)

## Contact Us

If you have questions about this Privacy Policy, please contact us at:

- **Email**: [your-email@example.com]
- **Website**: [your-website.com]

---

*This privacy policy is effective as of the date shown above and replaces any prior versions.*',
  1,
  NOW()
) ON CONFLICT (slug, version) DO NOTHING;

-- Terms of Use
INSERT INTO cms_pages (slug, title, content, version, created_at)
VALUES (
  'terms',
  'Terms of Use',
  '# Terms of Use

**Last Updated:** ' || CURRENT_DATE || '

## Agreement to Terms

By accessing and using ParentLog ("the Service"), you agree to be bound by these Terms of Use. If you do not agree to these terms, please do not use the Service.

## Description of Service

ParentLog is a personal WhatsApp message capture and analysis tool designed for:

- Capturing messages from your personal WhatsApp account
- Analyzing message content for insights
- Organizing and searching your message history

## User Accounts

### Registration
- You must provide accurate and complete information
- You are responsible for maintaining the security of your account
- You must be at least 13 years old to use the Service

### Account Security
- Keep your password confidential
- Notify us immediately of any unauthorized access
- You are responsible for all activities under your account

## Acceptable Use

You agree to use ParentLog only for lawful purposes. You **may not**:

- Use the Service for spam, harassment, or illegal activities
- Attempt to gain unauthorized access to other users'' data
- Reverse engineer or attempt to extract source code
- Use the Service in a way that violates WhatsApp''s Terms of Service
- Share, sell, or distribute data obtained through the Service
- Use the Service for commercial purposes without authorization

## WhatsApp Integration

### Personal Use Only
- This Service is designed for **personal, non-commercial use**
- You are responsible for complying with WhatsApp''s Terms of Service
- We are not affiliated with WhatsApp or Meta

### Connection Requirements
- You must have a valid WhatsApp account
- You consent to the Service accessing your WhatsApp messages
- Your WhatsApp session credentials are stored securely

### Rate Limits
- The Service implements rate limiting to comply with WhatsApp''s policies
- Excessive use may result in temporary or permanent WhatsApp account restrictions
- We are not responsible for any consequences from WhatsApp

## Data and Privacy

- Your data is stored securely and privately
- We do not share your data with third parties (see Privacy Policy)
- You retain all rights to your message data
- You can delete your data at any time

## Intellectual Property

### Your Content
- You retain ownership of your message data
- You grant us a license to process and store your data to provide the Service

### Our Content
- The Service, including all software, design, and content, is owned by ParentLog
- You may not copy, modify, or distribute our intellectual property

## Service Availability

- We strive for 99%+ uptime but do not guarantee uninterrupted service
- We may perform maintenance that temporarily disrupts service
- We reserve the right to modify or discontinue features with notice

## Disclaimers

THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO:

- Fitness for a particular purpose
- Accuracy or completeness of data
- Uninterrupted or error-free operation

## Limitation of Liability

TO THE MAXIMUM EXTENT PERMITTED BY LAW:

- We are not liable for any indirect, incidental, or consequential damages
- Our total liability shall not exceed the amount you paid for the Service
- We are not responsible for data loss due to user error or third-party actions

## Termination

We may terminate or suspend your account if:

- You violate these Terms of Use
- You engage in fraudulent or illegal activity
- We are required to do so by law

You may terminate your account at any time through the account settings.

## Changes to Terms

We reserve the right to modify these Terms at any time. We will notify you of material changes by:

- Posting the updated Terms on this page
- Updating the "Last Updated" date
- Sending you an email notification (if applicable)

Continued use of the Service after changes constitutes acceptance of the new Terms.

## Governing Law

These Terms are governed by the laws of [Your Jurisdiction], without regard to conflict of law principles.

## Contact Us

For questions about these Terms, contact us at:

- **Email**: [your-email@example.com]
- **Website**: [your-website.com]

---

*By using ParentLog, you acknowledge that you have read, understood, and agree to be bound by these Terms of Use.*',
  1,
  NOW()
) ON CONFLICT (slug, version) DO NOTHING;
