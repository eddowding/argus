import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { email, code } = await request.json()

    if (!email || !code) {
      return NextResponse.json(
        { error: 'Missing required fields: email and code' },
        { status: 400 }
      )
    }

    const supabase = await createServiceRoleClient()

    // Use the database function to verify the invitation code
    const { data, error } = await supabase
      .rpc('verify_invitation_code', {
        email_param: email,
        code_param: code
      })

    if (error) {
      console.error('Error verifying invitation:', error)
      return NextResponse.json(
        { error: 'Failed to verify invitation code' },
        { status: 500 }
      )
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 400 }
      )
    }

    const invitation = data[0]

    // Get family account details
    const { data: teamAccount, error: familyError } = await supabase
      .from('team_accounts')
      .select('id')
      .eq('id', invitation.team_account_id)
      .single()

    if (familyError || !teamAccount) {
      return NextResponse.json(
        { error: 'Family account not found' },
        { status: 404 }
      )
    }

    // Get inviter details
    const { data: inviter } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', invitation.invited_by)
      .single()

    // Get projectren in the family
    const { data: projectren } = await supabase
      .from('project_profiles')
      .select('name')
      .eq('team_account_id', invitation.team_account_id)

    return NextResponse.json({
      valid: true,
      teamAccountId: invitation.team_account_id,
      role: invitation.role,
      inviterName: inviter?.full_name || 'A family member',
      projectrenNames: projectren?.map(c => c.name) || []
    })

  } catch (error: unknown) {
    console.error('Error verifying invitation:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to verify invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}