import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get the authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get the request body
    const body = await request.json()
    const { new_email } = body

    if (!new_email || typeof new_email !== 'string') {
      return NextResponse.json(
        { error: 'New email is required' },
        { status: 400 }
      )
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(new_email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    // Normalize email
    const normalizedEmail = new_email.toLowerCase().trim()

    // Check if email is the same as current
    if (normalizedEmail === user.email) {
      return NextResponse.json(
        { error: 'New email must be different from current email' },
        { status: 400 }
      )
    }

    // Check if email is already in use
    const supabaseAdmin = await createServiceRoleClient()
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
    const emailInUse = existingUsers.users.some(u => u.email === normalizedEmail && u.id !== user.id)

    if (emailInUse) {
      return NextResponse.json(
        { error: 'This email is already in use' },
        { status: 400 }
      )
    }

    // Generate email change confirmation link using Admin API
    // This bypasses Supabase's email system
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'email_change_current',
      email: user.email!,
      newEmail: normalizedEmail,
      options: {
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'https://pocketpoppins.com'}/dashboard`,
      }
    })

    if (error) {
      console.error('Failed to generate email change link:', error)
      return NextResponse.json(
        { error: 'Failed to initiate email change. Please try again.' },
        { status: 500 }
      )
    }

    if (!data.properties?.action_link) {
      throw new Error('No confirmation link generated')
    }

    // Send ONLY our branded Mailjet email (not Supabase's)
    if (process.env.WORKER_URL) {
      try {
        const workerResponse = await fetch(`${process.env.WORKER_URL}/send-email-change`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.WORKER_API_KEY || '',
          },
          body: JSON.stringify({
            email: user.email,
            newEmail: normalizedEmail,
            confirmUrl: data.properties.action_link,
          }),
        })

        if (!workerResponse.ok) {
          throw new Error('Failed to send email change confirmation')
        }
      } catch (workerError) {
        console.error('Failed to send email change confirmation via worker:', workerError)
        return NextResponse.json(
          { error: 'Failed to send confirmation email' },
          { status: 500 }
        )
      }
    } else {
      throw new Error('Worker URL not configured')
    }

    return NextResponse.json({
      success: true,
      message: 'Verification email sent. Please check your new email address to confirm the change.',
      pending_email: normalizedEmail
    })

  } catch (error: unknown) {
    console.error('Error updating email:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to update email'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
