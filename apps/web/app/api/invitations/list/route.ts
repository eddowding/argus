import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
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
        { error: 'Only admins can view invitations' },
        { status: 403 }
      )
    }

    // Fetch all invitations for the family
    const { data: invitations, error: invitationsError } = await serviceSupabase
      .from('team_invitations')
      .select('id, email, name, role, status, expires_at, created_at')
      .eq('team_account_id', teamMember.team_account_id)
      .order('created_at', { ascending: false })

    if (invitationsError) {
      console.error('Failed to fetch invitations:', invitationsError)
      throw new Error(`Failed to fetch invitations: ${invitationsError.message}`)
    }

    // Determine status for each invitation
    const now = new Date()
    const processedInvitations = invitations.map(invitation => {
      const expiresAt = new Date(invitation.expires_at)
      let status = invitation.status

      // If status is pending/sent but expired, mark as expired
      if (['pending', 'sent'].includes(status) && expiresAt < now) {
        status = 'expired'
      }

      return {
        id: invitation.id,
        email: invitation.email,
        name: invitation.name,
        role: invitation.role,
        status,
        expiresAt: invitation.expires_at,
        createdAt: invitation.created_at
      }
    })

    return NextResponse.json({
      invitations: processedInvitations
    })

  } catch (error: unknown) {
    console.error('Error listing invitations:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to list invitations'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}