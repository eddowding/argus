import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { randomBytes } from 'crypto'

export async function POST(request: NextRequest) {
  try {
    const { token, phoneNumber } = await request.json()

    if (!token || !phoneNumber) {
      return NextResponse.json(
        { error: 'Missing required fields: token and phoneNumber' },
        { status: 400 }
      )
    }

    const serviceSupabase = await createServiceRoleClient()

    // Verify phone number was actually verified
    const { data: phoneVerification } = await serviceSupabase
      .from('verification_codes')
      .select('verified_at')
      .eq('phone', phoneNumber)
      .not('verified_at', 'is', null)
      .order('verified_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!phoneVerification) {
      return NextResponse.json(
        { error: 'Phone number has not been verified. Please send the verification code via WhatsApp.' },
        { status: 400 }
      )
    }

    // Verify magic token and get invitation details
    const { data: invitationData, error: verifyError } = await serviceSupabase
      .rpc('verify_magic_token', { token_param: token })

    if (verifyError || !invitationData || invitationData.length === 0) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation link' },
        { status: 400 }
      )
    }

    const invitation = invitationData[0]

    // Verify phone number matches invitation
    if (invitation.phone_number !== phoneNumber) {
      return NextResponse.json(
        { error: 'Phone number does not match invitation' },
        { status: 400 }
      )
    }

    // Check if user already exists - check by email OR by phone in profiles
    let userId: string | null = null

    // First check if email exists in auth
    if (invitation.email) {
      const { data: existingUsers } = await serviceSupabase.auth.admin.listUsers()
      const userWithEmail = existingUsers.users.find(u => u.email === invitation.email)
      if (userWithEmail) {
        userId = userWithEmail.id
      }
    }

    // If no user found by email, check by phone in profiles
    if (!userId) {
      const { data: profileWithPhone } = await serviceSupabase
        .from('profiles')
        .select('id')
        .eq('whatsapp_phone', phoneNumber)
        .maybeSingle()

      if (profileWithPhone) {
        userId = profileWithPhone.id
      }
    }

    if (userId) {
      // User exists - check if already a member
      const { data: existingMember } = await serviceSupabase
        .from('team_members')
        .select('id')
        .eq('user_id', userId)
        .eq('team_account_id', invitation.team_account_id)
        .maybeSingle()

      if (existingMember) {
        return NextResponse.json({
          success: true,
          alreadyMember: true,
          teamAccountId: invitation.team_account_id
        })
      }

      // Update their profile with phone if not set
      await serviceSupabase
        .from('profiles')
        .update({
          whatsapp_phone: phoneNumber,
          whatsapp_connected: true,
          full_name: invitation.name
        })
        .eq('id', userId)
    } else {
      // Create new user account (passwordless for now)
      // Use cryptographically secure random for password
      const randomPassword = randomBytes(32).toString('base64')

      // Generate unique email to prevent collisions
      const emailToUse = invitation.email ||
        `user_${randomBytes(8).toString('hex')}_${phoneNumber.replace(/\D/g, '')}@parentlog.temp`

      const { data: userData, error: createError } = await serviceSupabase.auth.admin.createUser({
        email: emailToUse,
        password: randomPassword,
        email_confirm: true,
        phone: phoneNumber,
        phone_confirm: true,
        user_metadata: {
          phone_number: phoneNumber,
          full_name: invitation.name,
          passwordless: true
        }
      })

      if (createError || !userData.user) {
        console.error('Failed to create user:', createError)
        throw new Error(`Failed to create account: ${createError?.message || 'Unknown error'}`)
      }

      userId = userData.user.id

      // Update profile with name
      await serviceSupabase
        .from('profiles')
        .update({
          full_name: invitation.name,
          whatsapp_phone: phoneNumber,
          whatsapp_connected: true
        })
        .eq('id', userId)
    }

    // Add user to family
    const { error: memberError } = await serviceSupabase
      .from('team_members')
      .insert({
        team_account_id: invitation.team_account_id,
        user_id: userId,
        whatsapp_phone: phoneNumber,
        name: invitation.name, // Store name from invitation
        role: invitation.role,
        invited_by: invitation.invited_by,
        joined_at: new Date().toISOString()
      })

    if (memberError) {
      console.error('Failed to add family member:', memberError)
      throw new Error(`Failed to add family member: ${memberError.message}`)
    }

    // Mark magic token as used
    await serviceSupabase.rpc('use_magic_token', { token_param: token })

    // Get projectren in the family
    const { data: projectren } = await serviceSupabase
      .from('project_profiles')
      .select('id, name, birth_date')
      .eq('team_account_id', invitation.team_account_id)

    // Sign the user in with a session
    const { data: sessionData, error: sessionError } = await serviceSupabase.auth.admin.generateLink({
      type: 'magiclink',
      email: invitation.email || `${phoneNumber.replace(/\+/g, '')}@parentlog.temp`,
    })

    return NextResponse.json({
      success: true,
      teamAccountId: invitation.team_account_id,
      projectren: projectren || [],
      userId,
      sessionUrl: sessionData?.properties?.action_link
    })
  } catch (error: unknown) {
    console.error('Error accepting invitation:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to accept invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
