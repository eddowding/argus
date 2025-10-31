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

    // Get request body
    const { userIdToRemove } = await request.json()

    if (!userIdToRemove) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    // Prevent users from removing themselves
    if (userIdToRemove === user.id) {
      return NextResponse.json(
        { error: 'You cannot remove yourself from the family' },
        { status: 400 }
      )
    }

    const serviceSupabase = await createServiceRoleClient()

    // Get the current user's family membership to verify they're an admin
    const { data: currentUserMembership, error: membershipError } = await serviceSupabase
      .from('team_members')
      .select('team_account_id, role')
      .eq('user_id', user.id)
      .single()

    if (membershipError || !currentUserMembership) {
      return NextResponse.json(
        { error: 'You are not part of any family account' },
        { status: 404 }
      )
    }

    // Verify the user is an admin
    if (currentUserMembership.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can remove members' },
        { status: 403 }
      )
    }

    // Verify the user to be removed is in the same family
    const { data: memberToRemove, error: memberToRemoveError } = await serviceSupabase
      .from('team_members')
      .select('id, team_account_id, role')
      .eq('user_id', userIdToRemove)
      .eq('team_account_id', currentUserMembership.team_account_id)
      .single()

    if (memberToRemoveError || !memberToRemove) {
      return NextResponse.json(
        { error: 'User not found in your family' },
        { status: 404 }
      )
    }

    // Count total admins in the family
    const { data: admins, error: adminsError } = await serviceSupabase
      .from('team_members')
      .select('id')
      .eq('team_account_id', currentUserMembership.team_account_id)
      .eq('role', 'admin')

    if (adminsError) {
      console.error('Failed to count admins:', adminsError)
      return NextResponse.json(
        { error: 'Failed to verify admin status' },
        { status: 500 }
      )
    }

    // Prevent removing the last admin
    if (memberToRemove.role === 'admin' && admins.length <= 1) {
      return NextResponse.json(
        { error: 'Cannot remove the last admin. Promote another member to admin first.' },
        { status: 400 }
      )
    }

    // Remove the family member
    const { error: deleteError } = await serviceSupabase
      .from('team_members')
      .delete()
      .eq('id', memberToRemove.id)

    if (deleteError) {
      console.error('Failed to remove family member:', deleteError)
      return NextResponse.json(
        { error: 'Failed to remove family member' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Family member removed successfully'
    })

  } catch (error: unknown) {
    console.error('Error removing family member:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to remove family member'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
