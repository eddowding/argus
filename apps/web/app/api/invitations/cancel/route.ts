import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { invitationId } = await request.json()

    if (!invitationId) {
      return NextResponse.json(
        { error: 'Missing required field: invitationId' },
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

    // Get user's family account and verify they're an admin
    const { data: teamMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id, role')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json(
        { error: 'You are not part of any family account' },
        { status: 403 }
      )
    }

    if (teamMember.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only admins can cancel invitations' },
        { status: 403 }
      )
    }

    // Verify the invitation belongs to this family
    const { data: invitation } = await serviceSupabase
      .from('team_invitations')
      .select('team_account_id, status')
      .eq('id', invitationId)
      .single()

    if (!invitation) {
      return NextResponse.json(
        { error: 'Invitation not found' },
        { status: 404 }
      )
    }

    if (invitation.team_account_id !== teamMember.team_account_id) {
      return NextResponse.json(
        { error: 'You do not have permission to cancel this invitation' },
        { status: 403 }
      )
    }

    // Update invitation status to cancelled
    const { error: updateError } = await serviceSupabase
      .from('team_invitations')
      .update({ status: 'cancelled' })
      .eq('id', invitationId)

    if (updateError) {
      console.error('Failed to cancel invitation:', updateError)
      throw new Error(`Failed to cancel invitation: ${updateError.message}`)
    }

    return NextResponse.json({
      success: true
    })

  } catch (error: unknown) {
    console.error('Error cancelling invitation:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to cancel invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}