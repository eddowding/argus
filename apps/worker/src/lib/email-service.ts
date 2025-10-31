import Mailjet from 'node-mailjet'
import pino from 'pino'
import { createClient } from '@supabase/supabase-js'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

export class EmailService {
  private mailjet: Mailjet | null
  private supabase: any

  constructor() {
    if (process.env.MAILJET_API_KEY && process.env.MAILJET_API_SECRET) {
      this.mailjet = new Mailjet({
        apiKey: process.env.MAILJET_API_KEY,
        apiSecret: process.env.MAILJET_API_SECRET
      })
    } else {
      this.mailjet = null
      logger.warn('MAILJET_API_KEY or MAILJET_API_SECRET is not set; email sending is disabled')
    }
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }

  async sendTeamInvitation(params: {
    inviteeEmail: string
    inviteeName: string
    teamAccountId: string
    inviterName: string
    projectName: string
    role: 'admin' | 'contributor'
    verificationCode: string
    signupUrl?: string
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping family invitation email: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { inviteeEmail, inviteeName, teamAccountId, inviterName, projectName, role, verificationCode, signupUrl } = params

      const roleDescription = role === 'admin'
        ? 'manage the family account and invite others'
        : 'log moments and see your messages plus milestones'

      const subject = `${inviterName} invited you to ${projectName}'s Argus`

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Argus Family Invitation</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #4F46E5; }
            .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
            .highlight { background: #EEF2FF; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .code { font-family: monospace; font-size: 18px; font-weight: bold; color: #4F46E5; letter-spacing: 2px; }
            .button { display: inline-block; background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 500; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Argus</div>
              <h1>You're invited to ${projectName}'s journey!</h1>
            </div>

            <div class="content">
              <p>Hi ${inviteeName},</p>

              <p><strong>${inviterName}</strong> has invited you to join ${projectName}'s Argus family account as a <strong>${role}</strong>.</p>

              <p>As a ${role}, you'll be able to ${roleDescription}.</p>

              <div class="highlight">
                <h3>Your verification code:</h3>
                <div class="code">${verificationCode}</div>
                <p style="margin: 10px 0 0 0; font-size: 14px; color: #666;">You'll need this after signing up</p>
              </div>

              <h3>How to get started:</h3>
              <ol>
                <li>Visit <a href="${signupUrl || 'https://pocketpoppins.com/signup'}">${signupUrl ? 'your invitation link' : 'pocketpoppins.com/signup'}</a></li>
                <li>Create your account with this email address</li>
                <li>Enter the verification code above${signupUrl ? ' (or use the link which auto-fills it)' : ''}</li>
                <li>Add our Argus number to your contacts: <strong>+44 7353 797314</strong></li>
                <li>Start texting moments about ${projectName}!</li>
              </ol>

              <p style="text-align: center; margin-top: 30px;">
                <a href="${signupUrl || 'https://pocketpoppins.com/signup'}" class="button">Join ${projectName}'s Argus</a>
              </p>
            </div>

            <div class="footer">
              <p>This invitation expires in 7 days. If you have any questions, reply to this email.</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
        Argus Family Invitation

        Hi ${inviteeName},

        ${inviterName} has invited you to join ${projectName}'s Argus family account as a ${role}.

        Your verification code: ${verificationCode}

        How to get started:
        1. Visit ${signupUrl || 'pocketpoppins.com/signup'}
        2. Create your account with this email address
        3. Enter the verification code: ${verificationCode}
        4. Add our Argus number to your contacts: +44 7353 797314
        5. Start texting moments about ${projectName}!

        This invitation expires in 7 days.

        © 2025 Argus. Making parenting memories stick.
      `

      await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.MAILJET_FROM_EMAIL || 'invites@pocketpoppins.com',
                Name: 'Argus'
              },
              To: [
                {
                  Email: inviteeEmail,
                  Name: inviteeName
                }
              ],
              Subject: subject,
              TextPart: textContent,
              HTMLPart: htmlContent
            }
          ]
        })

      logger.info(`Family invitation sent to ${inviteeEmail} for family ${teamAccountId}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send family invitation')
      return false
    }
  }

  async sendWeeklySummary(params: {
    teamAccountId: string
    projectName: string
    parentEmails: string[]
    weeklyData: {
      milestones: any[]
      activities: any[]
      photos: number
      totalMoments: number
      startDate: string
      endDate: string
    }
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping weekly summary emails: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { teamAccountId, projectName, parentEmails, weeklyData } = params
      const { milestones, activities, photos, totalMoments, startDate, endDate } = weeklyData

      const subject = `This week with ${projectName} - Argus Summary`

      const milestonesHtml = milestones.length > 0
        ? milestones.map(m => `<li>${m.content} <span style="color: #666;">(${new Date(m.timestamp).toLocaleDateString()})</span></li>`).join('')
        : '<li style="color: #666; font-style: italic;">No milestones this week - but every moment matters! 💕</li>'

      const activitiesHtml = activities.slice(0, 5).map(a =>
        `<li>${a.content} <span style="color: #666;">(${new Date(a.timestamp).toLocaleDateString()})</span></li>`
      ).join('')

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Weekly Summary - ${projectName}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 12px; }
            .stats { display: flex; justify-content: space-around; margin: 20px 0; }
            .stat { text-align: center; padding: 15px; background: #f9fafb; border-radius: 8px; }
            .stat-number { font-size: 24px; font-weight: bold; color: #4F46E5; }
            .stat-label { font-size: 12px; color: #666; text-transform: uppercase; }
            .section { margin: 30px 0; }
            .section h3 { color: #4F46E5; border-bottom: 2px solid #eee; padding-bottom: 10px; }
            .moment-list { list-style: none; padding: 0; }
            .moment-list li { padding: 10px; background: #f9fafb; margin: 5px 0; border-radius: 6px; }
            .button { display: inline-block; background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 500; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>This week with ${projectName}</h1>
              <p>${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}</p>
            </div>

            <div class="stats">
              <div class="stat">
                <div class="stat-number">${milestones.length}</div>
                <div class="stat-label">Milestones</div>
              </div>
              <div class="stat">
                <div class="stat-number">${totalMoments}</div>
                <div class="stat-label">Total Moments</div>
              </div>
              <div class="stat">
                <div class="stat-number">${photos}</div>
                <div class="stat-label">Photos</div>
              </div>
            </div>

            <div class="section">
              <h3>✨ Milestones This Week</h3>
              <ul class="moment-list">
                ${milestonesHtml}
              </ul>
            </div>

            <div class="section">
              <h3>😊 Recent Moments</h3>
              <ul class="moment-list">
                ${activitiesHtml}
              </ul>
            </div>

            <p style="text-align: center; margin-top: 30px;">
              <a href="https://pocketpoppins.com/dashboard" class="button">View Full Timeline</a>
            </p>

            <div class="footer">
              <p>Keep capturing those precious moments by texting +44 7353 797314</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      // Send to all parent emails
      for (const email of parentEmails) {
        await this.mailjet
          .post('send', { version: 'v3.1' })
          .request({
            Messages: [
              {
                From: {
                  Email: process.env.MAILJET_FROM_EMAIL || 'summaries@pocketpoppins.com',
                  Name: 'Argus'
                },
                To: [
                  {
                    Email: email
                  }
                ],
                Subject: subject,
                HTMLPart: htmlContent
              }
            ]
          })
      }

      logger.info(`Weekly summary sent to ${parentEmails.length} parents for family ${teamAccountId}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send weekly summary')
      return false
    }
  }

  async sendPhoneVerification(params: {
    email: string
    name: string
    verificationCode: string
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping phone verification email: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { email, name, verificationCode } = params

      const subject = 'Verify your phone number - Argus'

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Phone Verification - Argus</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #4F46E5; }
            .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
            .highlight { background: #EEF2FF; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .code { font-family: monospace; font-size: 20px; font-weight: bold; color: #4F46E5; letter-spacing: 3px; }
            .instruction { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 15px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Argus</div>
              <h1>Verify your phone number</h1>
            </div>

            <div class="content">
              <p>Hi ${name},</p>

              <p>To verify your phone number and complete your Argus setup, please follow these steps:</p>

              <div class="highlight">
                <h3>Your verification code:</h3>
                <div class="code">${verificationCode}</div>
              </div>

              <div class="instruction">
                <strong>📱 Final step:</strong> Send this verification code as a WhatsApp message to our Argus number: <strong>+44 7353 797314</strong>
              </div>

              <h3>Steps to complete verification:</h3>
              <ol>
                <li>Add <strong>+44 7353 797314</strong> to your phone contacts as "Argus"</li>
                <li>Open WhatsApp and find the Argus contact</li>
                <li>Send a message with just the code: <strong>${verificationCode}</strong></li>
                <li>You'll receive a confirmation when your phone is verified!</li>
              </ol>

              <p><em>After verification, you can start logging moments by texting anything to Argus!</em></p>
            </div>

            <div class="footer">
              <p>This verification code expires in 30 minutes.</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.MAILJET_FROM_EMAIL || 'verify@pocketpoppins.com',
                Name: 'Argus'
              },
              To: [
                {
                  Email: email,
                  Name: name
                }
              ],
              Subject: subject,
              HTMLPart: htmlContent
            }
          ]
        })

      logger.info(`Phone verification email sent to ${email}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send phone verification email')
      return false
    }
  }

  async sendWelcomeEmail(params: {
    email: string
    name: string
    projectName?: string
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping welcome email: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { email, name, projectName } = params

      const subject = 'Welcome to Argus - Your parenting journey starts now!'

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Welcome to Argus</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; border-radius: 12px; }
            .logo { font-size: 28px; font-weight: bold; margin-bottom: 10px; }
            .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
            .highlight { background: #EEF2FF; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .phone-number { font-family: monospace; font-size: 24px; font-weight: bold; color: #4F46E5; letter-spacing: 2px; }
            .button { display: inline-block; background: #4F46E5; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 10px 0; }
            .steps { background: #ffffff; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .steps ol { margin: 10px 0; padding-left: 20px; }
            .steps li { margin: 10px 0; font-size: 16px; }
            .tip { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #F59E0B; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Argus</div>
              <h1 style="margin: 0; font-size: 24px;">Welcome, ${name}!</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.95;">Your parenting journey starts now</p>
            </div>

            <div class="content">
              <p>Hi ${name},</p>

              <p>Welcome to Argus! We're excited to help you capture and cherish every precious moment${projectName ? ` with ${projectName}` : ''}.</p>

              <div class="highlight">
                <h3 style="margin-top: 0;">Save Our WhatsApp Number</h3>
                <div class="phone-number">+44 7353 797314</div>
                <p style="margin-bottom: 0; font-size: 14px; color: #666;">Add this to your contacts as "Argus"</p>
                <div style="margin-top: 15px;">
                  <a href="/pocketpoppins.vcf" download="Argus.vcf" class="button" style="font-size: 14px; padding: 10px 20px;">
                    Download Contact Card
                  </a>
                </div>
              </div>

              <div class="steps">
                <h3 style="margin-top: 0; color: #4F46E5;">Quick Start Guide</h3>
                <ol>
                  <li><strong>Save our number:</strong> Add +44 7353 797314 to your phone contacts</li>
                  <li><strong>Send a message:</strong> Text us anything about your day - a milestone, funny moment, or just what you did together</li>
                  <li><strong>Add photos & videos:</strong> Attach media to any message to capture visual memories</li>
                  <li><strong>View your timeline:</strong> Log in to your dashboard to see all your moments organized beautifully</li>
                </ol>
              </div>

              <div class="tip">
                <strong>Pro Tip:</strong> You can text us anytime! Just send a message naturally, like you're texting a friend. We'll organize everything for you automatically.
              </div>

              <h3 style="color: #4F46E5;">What You Can Do</h3>
              <ul style="list-style: none; padding: 0;">
                <li style="padding: 8px 0;">
                  <span style="color: #10B981; font-weight: bold;">✓</span> Log daily moments and milestones
                </li>
                <li style="padding: 8px 0;">
                  <span style="color: #10B981; font-weight: bold;">✓</span> Share photos and videos
                </li>
                <li style="padding: 8px 0;">
                  <span style="color: #10B981; font-weight: bold;">✓</span> Track developmental milestones
                </li>
                <li style="padding: 8px 0;">
                  <span style="color: #10B981; font-weight: bold;">✓</span> Invite family members to contribute
                </li>
                <li style="padding: 8px 0;">
                  <span style="color: #10B981; font-weight: bold;">✓</span> Get weekly summaries of your memories
                </li>
              </ul>

              <p style="text-align: center; margin-top: 30px;">
                <a href="https://pocketpoppins.com/dashboard" class="button">Visit Your Dashboard</a>
              </p>
            </div>

            <div class="footer">
              <p><strong>Need help?</strong> Just reply to this email or text us on WhatsApp</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
        Welcome to Argus!

        Hi ${name},

        Welcome to Argus! We're excited to help you capture and cherish every precious moment${projectName ? ` with ${projectName}` : ''}.

        SAVE OUR WHATSAPP NUMBER
        +44 7353 797314

        Add this to your contacts as "Argus"

        QUICK START GUIDE

        1. Save our number: Add +44 7353 797314 to your phone contacts
        2. Send a message: Text us anything about your day - a milestone, funny moment, or just what you did together
        3. Add photos & videos: Attach media to any message to capture visual memories
        4. View your timeline: Log in to your dashboard to see all your moments organized beautifully

        Pro Tip: You can text us anytime! Just send a message naturally, like you're texting a friend. We'll organize everything for you automatically.

        WHAT YOU CAN DO

        ✓ Log daily moments and milestones
        ✓ Share photos and videos
        ✓ Track developmental milestones
        ✓ Invite family members to contribute
        ✓ Get weekly summaries of your memories

        Visit your dashboard: https://pocketpoppins.com/dashboard

        Need help? Just reply to this email or text us on WhatsApp

        © 2025 Argus. Making parenting memories stick.
      `

      await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.MAILJET_FROM_EMAIL || 'welcome@pocketpoppins.com',
                Name: 'Argus'
              },
              To: [
                {
                  Email: email,
                  Name: name
                }
              ],
              Subject: subject,
              TextPart: textContent,
              HTMLPart: htmlContent
            }
          ]
        })

      logger.info(`Welcome email sent to ${email}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send welcome email')
      return false
    }
  }

  async sendPasswordReset(params: {
    email: string
    resetUrl: string
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping password reset email: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { email, resetUrl } = params

      const subject = 'Reset your Argus password'

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Reset Your Password - Argus</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #4F46E5; }
            .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
            .highlight { background: #EEF2FF; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .button { display: inline-block; background: #4F46E5; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 10px 0; }
            .warning { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #F59E0B; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Argus</div>
              <h1>Reset your password</h1>
            </div>

            <div class="content">
              <p>Hi there,</p>

              <p>We received a request to reset your password for your Argus account.</p>

              <div class="highlight">
                <p style="margin-top: 0;">Click the button below to reset your password:</p>
                <a href="${resetUrl}" class="button">Reset Password</a>
                <p style="margin-bottom: 0; font-size: 14px; color: #666; margin-top: 15px;">This link expires in 60 minutes</p>
              </div>

              <div class="warning">
                <strong>Security Notice:</strong> If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
              </div>

              <p>For security reasons, this password reset link will expire in 60 minutes.</p>
            </div>

            <div class="footer">
              <p><strong>Need help?</strong> Reply to this email and we'll be happy to assist you.</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
        Reset Your Password - Argus

        Hi there,

        We received a request to reset your password for your Argus account.

        Click this link to reset your password:
        ${resetUrl}

        This link expires in 60 minutes.

        SECURITY NOTICE
        If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.

        Need help? Reply to this email and we'll be happy to assist you.

        © 2025 Argus. Making parenting memories stick.
      `

      await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.MAILJET_FROM_EMAIL || 'security@pocketpoppins.com',
                Name: 'Argus'
              },
              To: [
                {
                  Email: email
                }
              ],
              Subject: subject,
              TextPart: textContent,
              HTMLPart: htmlContent,
              TrackOpens: 'disabled',
              TrackClicks: 'disabled'
            }
          ]
        })

      logger.info(`Password reset email sent to ${email}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send password reset email')
      return false
    }
  }

  async sendEmailChange(params: {
    email: string
    newEmail: string
    confirmUrl: string
  }): Promise<boolean> {
    try {
      if (!this.mailjet) {
        logger.warn('Skipping email change confirmation: MAILJET_API_KEY or MAILJET_API_SECRET missing')
        return false
      }
      const { email, newEmail, confirmUrl } = params

      const subject = 'Confirm your email change - Argus'

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Confirm Email Change - Argus</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #4F46E5; }
            .content { background: #f9fafb; padding: 30px; border-radius: 12px; margin: 20px 0; }
            .highlight { background: #EEF2FF; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .button { display: inline-block; background: #4F46E5; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 10px 0; }
            .warning { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #F59E0B; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Argus</div>
              <h1>Confirm your email change</h1>
            </div>

            <div class="content">
              <p>Hi there,</p>

              <p>You've requested to change your email address from <strong>${email}</strong> to <strong>${newEmail}</strong>.</p>

              <div class="highlight">
                <p style="margin-top: 0;">Click the button below to confirm this change:</p>
                <a href="${confirmUrl}" class="button">Confirm Email Change</a>
                <p style="margin-bottom: 0; font-size: 14px; color: #666; margin-top: 15px;">This link expires in 60 minutes</p>
              </div>

              <div class="warning">
                <strong>Security Notice:</strong> If you didn't request this email change, please ignore this email and your current email address will remain unchanged.
              </div>

              <p>After confirming, you'll use <strong>${newEmail}</strong> to sign in to your Argus account.</p>
            </div>

            <div class="footer">
              <p><strong>Need help?</strong> Reply to this email and we'll be happy to assist you.</p>
              <p>© 2025 Argus. Making parenting memories stick.</p>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
        Confirm Your Email Change - Argus

        Hi there,

        You've requested to change your email address from ${email} to ${newEmail}.

        Click this link to confirm the change:
        ${confirmUrl}

        This link expires in 60 minutes.

        SECURITY NOTICE
        If you didn't request this email change, you can safely ignore this email. Your current email address will remain unchanged.

        After confirming, you'll use ${newEmail} to sign in to your Argus account.

        Need help? Reply to this email and we'll be happy to assist you.

        © 2025 Argus. Making parenting memories stick.
      `

      await this.mailjet
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.MAILJET_FROM_EMAIL || 'security@pocketpoppins.com',
                Name: 'Argus'
              },
              To: [
                {
                  Email: newEmail
                }
              ],
              Subject: subject,
              TextPart: textContent,
              HTMLPart: htmlContent,
              TrackOpens: 'disabled',
              TrackClicks: 'disabled'
            }
          ]
        })

      logger.info(`Email change confirmation sent to ${newEmail}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Failed to send email change confirmation')
      return false
    }
  }

  private generateVerificationCode(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
  }
}
