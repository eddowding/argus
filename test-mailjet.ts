#!/usr/bin/env tsx
/**
 * Simple test script to verify Mailjet email integration
 *
 * Usage:
 *   tsx test-mailjet.ts your-email@example.com
 *
 * Or test from the web app:
 *   cd apps/web && tsx ../../test-mailjet.ts your-email@example.com
 *
 * Or test from the worker app:
 *   cd apps/worker && tsx ../../test-mailjet.ts your-email@example.com
 */

import Mailjet from 'node-mailjet'
import * as dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

// Load environment variables from .env files
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Try to load from multiple possible locations
dotenv.config({ path: join(__dirname, 'apps/web/.env.local') })
dotenv.config({ path: join(__dirname, 'apps/worker/.env') })
dotenv.config({ path: join(__dirname, '.env.local') })
dotenv.config()

const testEmail = process.argv[2]

if (!testEmail) {
  console.error('❌ Error: Please provide a recipient email address')
  console.log('\nUsage: tsx test-mailjet.ts your-email@example.com\n')
  process.exit(1)
}

if (!process.env.MAILJET_API_KEY || !process.env.MAILJET_API_SECRET) {
  console.error('❌ Error: MAILJET_API_KEY and MAILJET_API_SECRET must be set')
  console.log('\nPlease set them in your .env file:')
  console.log('  MAILJET_API_KEY=8cdf3b9ef993c7e83ecff43cad639808')
  console.log('  MAILJET_API_SECRET=3ef832392951be8f13cfed14dfd751f1\n')
  process.exit(1)
}

async function testMailjetConnection() {
  console.log('🧪 Testing Mailjet Email Integration\n')
  console.log('Configuration:')
  console.log(`  API Key: ${process.env.MAILJET_API_KEY}`)
  console.log(`  API Secret: ${process.env.MAILJET_API_SECRET?.substring(0, 8)}...`)
  console.log(`  From Email: ${process.env.MAILJET_FROM_EMAIL || 'noreply@pocketpoppins.com'}`)
  console.log(`  Recipient: ${testEmail}\n`)

  try {
    const mailjet = new Mailjet({
      apiKey: process.env.MAILJET_API_KEY,
      apiSecret: process.env.MAILJET_API_SECRET
    })

    console.log('📧 Sending test email...\n')

    const result = await mailjet
      .post('send', { version: 'v3.1' })
      .request({
        Messages: [
          {
            From: {
              Email: process.env.MAILJET_FROM_EMAIL || 'noreply@pocketpoppins.com',
              Name: 'PocketPoppins Test'
            },
            To: [
              {
                Email: testEmail
              }
            ],
            Subject: 'Mailjet Integration Test',
            TextPart: `
Hello!

This is a test email from your PocketPoppins application to verify that Mailjet email integration is working correctly.

If you received this email, your Mailjet integration is set up properly! 🎉

Test Details:
- Sent at: ${new Date().toISOString()}
- API Key: ${process.env.MAILJET_API_KEY}
- From: ${process.env.MAILJET_FROM_EMAIL || 'noreply@pocketpoppins.com'}

---
PocketPoppins - Making parenting memories stick
            `.trim(),
            HTMLPart: `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="utf-8">
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 12px; text-align: center; }
                  .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
                  .success { background: #D1FAE5; padding: 15px; border-radius: 8px; border-left: 4px solid #10B981; margin: 20px 0; }
                  .details { background: white; padding: 15px; border-radius: 8px; margin: 20px 0; }
                  .footer { text-align: center; margin-top: 20px; color: #666; font-size: 14px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1>🎉 Mailjet Test Email</h1>
                  </div>

                  <div class="content">
                    <div class="success">
                      <strong>✅ Success!</strong> If you're reading this, your Mailjet integration is working correctly!
                    </div>

                    <p>This is a test email from your PocketPoppins application to verify that Mailjet email integration is set up properly.</p>

                    <div class="details">
                      <h3>Test Details:</h3>
                      <ul>
                        <li><strong>Sent at:</strong> ${new Date().toISOString()}</li>
                        <li><strong>API Key:</strong> ${process.env.MAILJET_API_KEY}</li>
                        <li><strong>From:</strong> ${process.env.MAILJET_FROM_EMAIL || 'noreply@pocketpoppins.com'}</li>
                      </ul>
                    </div>

                    <p>Your email service is ready to send:</p>
                    <ul>
                      <li>Family invitations</li>
                      <li>Phone verification codes</li>
                      <li>Weekly summaries</li>
                    </ul>
                  </div>

                  <div class="footer">
                    <p>PocketPoppins - Making parenting memories stick</p>
                  </div>
                </div>
              </body>
              </html>
            `
          }
        ]
      })

    console.log('✅ Email sent successfully!\n')
    console.log('Response Details:')
    console.log(`  Status: ${result.response.status} ${result.response.statusText}`)
    console.log(`  Message ID: ${JSON.stringify(result.body, null, 2)}\n`)

    console.log('📬 Check your inbox at:', testEmail)
    console.log('📊 View delivery status: https://app.mailjet.com/stats\n')

    return true
  } catch (error: any) {
    console.error('❌ Failed to send test email\n')

    if (error.response) {
      console.error('API Response:')
      console.error(`  Status: ${error.response.status} ${error.response.statusText}`)
      console.error(`  Body: ${JSON.stringify(error.response.body, null, 2)}\n`)
    } else {
      console.error('Error:', error.message, '\n')
    }

    console.log('Troubleshooting:')
    console.log('1. Verify your API credentials are correct')
    console.log('2. Check that sender email is verified in Mailjet dashboard')
    console.log('3. Visit: https://app.mailjet.com/account/sender')
    console.log('4. Review logs: https://app.mailjet.com/stats\n')

    return false
  }
}

testMailjetConnection()
  .then(success => {
    process.exit(success ? 0 : 1)
  })
  .catch(error => {
    console.error('Unexpected error:', error)
    process.exit(1)
  })
