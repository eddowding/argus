import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { email, password, invitationCode } = await request.json()

    // Validate input
    if (!email || !password || !invitationCode) {
      return NextResponse.json(
        { error: 'Missing required fields: email, password, and invitationCode' },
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

    // Verify the invitation code is valid for this email
    const { data: verifyData, error: verifyError } = await supabase
      .rpc('verify_invitation_code', {
        email_param: email,
        code_param: invitationCode
      })

    if (verifyError) {
      console.error('Invitation verification error:', verifyError)
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 400 }
      )
    }

    if (!verifyData || verifyData.length === 0) {
      console.error('No invitation found for email:', email, 'code:', invitationCode)
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 400 }
      )
    }

    const invitation = verifyData[0]

    // Check if user already exists
    const { data: existingUser } = await supabase.auth.admin.listUsers()
    const userExists = existingUser.users.some(u => u.email === email)

    if (userExists) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      )
    }

    // Create user with pre-confirmed email using Admin API
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // This skips email verification!
      user_metadata: {
        invited_via_code: invitationCode,
        team_account_id: invitation.team_account_id,
        role: invitation.role,
        full_name: invitation.name
      }
    })

    if (createError) {
      console.error('Failed to create user:', createError)
      throw new Error(`Failed to create user: ${createError.message}`)
    }

    if (!userData.user) {
      throw new Error('User creation succeeded but no user data returned')
    }

    // Note: Profile creation is handled by Supabase trigger or should be handled elsewhere
    // We store the name in user_metadata for now

    return NextResponse.json({
      success: true,
      user: {
        id: userData.user.id,
        email: userData.user.email,
        emailConfirmed: true
      },
      invitation: {
        teamAccountId: invitation.team_account_id,
        role: invitation.role
      }
    })

  } catch (error: unknown) {
    console.error('Error in invitation signup:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to create account'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
