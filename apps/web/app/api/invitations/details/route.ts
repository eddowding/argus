import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

/**
 * Public endpoint to fetch invitation details by code (for pre-filling signup form)
 * Does not require authentication
 */
export async function POST(request: NextRequest) {
  try {
    const { code } = await request.json()

    if (!code) {
      return NextResponse.json(
        { error: 'Missing required field: code' },
        { status: 400 }
      )
    }

    const supabase = await createServiceRoleClient()

    // Get invitation details by code
    const { data: invitation, error } = await supabase
      .from('team_invitations')
      .select(`
        email,
        name,
        role,
        team_account_id,
        expires_at,
        used_at,
        invited_by
      `)
      .eq('verification_code', code)
      .is('used_at', null)
      .single()

    if (error || !invitation) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 404 }
      )
    }

    // Check if invitation has expired
    if (new Date(invitation.expires_at) < new Date()) {
      return NextResponse.json(
        { error: 'Invitation has expired' },
        { status: 400 }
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
      email: invitation.email,
      name: invitation.name,
      role: invitation.role,
      inviterName: inviter?.full_name || 'A family member',
      projectrenNames: projectren?.map(c => c.name) || []
    })

  } catch (error: unknown) {
    console.error('Error fetching invitation details:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch invitation details'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
