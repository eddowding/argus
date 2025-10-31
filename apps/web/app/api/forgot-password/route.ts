import { NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'
import crypto from 'crypto'

// Rate limiting: Track requests by email
const resetAttempts = new Map<string, { count: number; resetAt: number }>()
const MAX_ATTEMPTS = 3
const RATE_LIMIT_WINDOW = 60 * 60 * 1000 // 1 hour in milliseconds

function checkRateLimit(email: string): boolean {
  const now = Date.now()
  const attempt = resetAttempts.get(email)

  if (!attempt || now > attempt.resetAt) {
    // No previous attempts or window expired - reset counter
    resetAttempts.set(email, { count: 1, resetAt: now + RATE_LIMIT_WINDOW })
    return true
  }

  if (attempt.count >= MAX_ATTEMPTS) {
    return false // Rate limit exceeded
  }

  // Increment counter
  attempt.count++
  return true
}

export async function POST(request: Request) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      )
    }

    // Rate limiting check
    if (!checkRateLimit(email)) {
      return NextResponse.json(
        { error: 'Too many password reset requests. Please try again in 1 hour.' },
        { status: 429 }
      )
    }

    // Get request metadata for logging
    const headersList = await headers()
    const ipAddress = headersList.get('x-forwarded-for') || headersList.get('x-real-ip') || 'unknown'
    const userAgent = headersList.get('user-agent') || 'unknown'

    const supabase = await createServiceRoleClient()

    // Generate a secure random token (URL-safe)
    const resetToken = crypto.randomBytes(32).toString('base64url')

    // Create the token in the database
    const { data: tokenData, error: tokenError } = await supabase.rpc(
      'create_password_reset_token',
      {
        p_email: email,
        p_token: resetToken,
        p_ip_address: ipAddress,
        p_user_agent: userAgent
      }
    )

    if (tokenError) {
      console.error('Token creation error:', tokenError)
      // Don't reveal if user exists - return success anyway
      return NextResponse.json(
        { message: 'If an account exists with that email, a password reset link has been sent.' },
        { status: 200 }
      )
    }

    // If no token was created, user doesn't exist (but don't reveal this)
    if (!tokenData || tokenData.length === 0) {
      return NextResponse.json(
        { message: 'If an account exists with that email, a password reset link has been sent.' },
        { status: 200 }
      )
    }

    // Build the reset URL with our custom token (100% Argus domain)
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://pocketpoppins.com'
    const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`

    // Send email via Mailjet
    if (process.env.WORKER_URL) {
      try {
        const workerResponse = await fetch(`${process.env.WORKER_URL}/send-password-reset`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.WORKER_API_KEY || '',
          },
          body: JSON.stringify({
            email,
            resetUrl,
          }),
        })

        if (!workerResponse.ok) {
          throw new Error('Failed to send password reset email')
        }
      } catch (workerError) {
        console.error('Failed to send password reset email via worker:', workerError)
        return NextResponse.json(
          { error: 'Failed to send password reset email' },
          { status: 500 }
        )
      }
    } else {
      throw new Error('Worker URL not configured')
    }

    return NextResponse.json(
      { message: 'If an account exists with that email, a password reset link has been sent.' },
      { status: 200 }
    )
  } catch (error) {
    console.error('Unexpected error in forgot-password:', error)
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    )
  }
}
