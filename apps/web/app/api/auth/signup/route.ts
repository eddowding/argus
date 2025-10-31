import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { email, password, name } = await request.json()

    // Validate input
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Missing required fields: email and password' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      )
    }

    const supabase = await createServiceRoleClient()

    // Check if user already exists
    const { data: existingUser } = await supabase.auth.admin.listUsers()
    const userExists = existingUser.users.some(u => u.email === email)

    if (userExists) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in instead.' },
        { status: 400 }
      )
    }

    // Create user with pre-confirmed email using Admin API
    // This bypasses Supabase's email system and rate limiting
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Skip Supabase email verification
      user_metadata: {
        full_name: name
      }
    })

    if (createError) {
      console.error('Failed to create user:', createError)
      throw new Error(`Failed to create user: ${createError.message}`)
    }

    if (!userData.user) {
      throw new Error('User creation succeeded but no user data returned')
    }

    // Note: We don't send welcome email here - that's handled later in the flow
    // after phone verification is complete

    return NextResponse.json({
      success: true,
      user: {
        id: userData.user.id,
        email: userData.user.email,
        emailConfirmed: true
      }
    })

  } catch (error: unknown) {
    console.error('Error in signup:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to create account'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
