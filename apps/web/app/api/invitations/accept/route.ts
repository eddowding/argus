import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { invitationCode, phoneNumber } = await request.json()

    if (!invitationCode || !phoneNumber) {
      return NextResponse.json(
        { error: 'Missing required fields: invitationCode and phoneNumber' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Get the authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const serviceSupabase = await createServiceRoleClient()

    // First check if user is already a member of ANY family with this invitation code
    // This handles the case where invitation was already used successfully
    const { data: existingMembership } = await serviceSupabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (existingMembership) {
      // User is already a member - get the projectren data and return success
      const { data: projectren } = await serviceSupabase
        .from('project_profiles')
        .select('id, name, birth_date')
        .eq('team_account_id', existingMembership.team_account_id)

      return NextResponse.json({
        success: true,
        teamAccountId: existingMembership.team_account_id,
        projectren: projectren || [],
        alreadyMember: true
      })
    }

    // Verify the invitation code is valid for this user's email
    const { data: verifyData, error: verifyError } = await serviceSupabase
      .rpc('verify_invitation_code', {
        email_param: user.email!,
        code_param: invitationCode
      })

    // If verification fails, check if it's because the code was already used
    if (verifyError || !verifyData || verifyData.length === 0) {
      // Check if there's an invitation with this code that was already used
      const { data: usedInvitation } = await serviceSupabase
        .from('team_invitations')
        .select('team_account_id, used_at')
        .eq('email', user.email!)
        .eq('verification_code', invitationCode)
        .maybeSingle()

      if (usedInvitation && usedInvitation.used_at) {
        return NextResponse.json(
          { error: 'This invitation code has already been used. If you\'re having trouble, please contact the person who invited you.' },
          { status: 400 }
        )
      }

      // Otherwise it's truly invalid or expired
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 400 }
      )
    }

    const invitation = verifyData[0]

    // Check if the phone number is already associated with another family
    const { data: existingMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id')
      .eq('whatsapp_phone', phoneNumber)
      .maybeSingle()

    if (existingMember && existingMember.team_account_id !== invitation.team_account_id) {
      return NextResponse.json(
        { error: 'This phone number is already associated with another family' },
        { status: 400 }
      )
    }

    // Verify phone number (check if it's been verified in verification_codes table)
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
        { error: 'Phone number has not been verified. Please verify your phone number first.' },
        { status: 400 }
      )
    }

    // Add user as family member
    const { error: memberError } = await serviceSupabase
      .from('team_members')
      .insert({
        team_account_id: invitation.team_account_id,
        user_id: user.id,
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

    // Mark invitation as used
    const { error: useError } = await serviceSupabase
      .rpc('use_invitation_code', {
        email_param: user.email!,
        code_param: invitationCode
      })

    if (useError) {
      console.error('Failed to mark invitation as used:', useError)
      // Don't fail the entire operation if marking as used fails
    }

    // Get projectren in the family
    const { data: projectren } = await serviceSupabase
      .from('project_profiles')
      .select('id, name, birth_date')
      .eq('team_account_id', invitation.team_account_id)

    return NextResponse.json({
      success: true,
      teamAccountId: invitation.team_account_id,
      projectren: projectren || []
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