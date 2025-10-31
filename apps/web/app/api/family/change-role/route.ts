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
    const { userIdToChange, newRole } = await request.json()

    if (!userIdToChange || !newRole) {
      return NextResponse.json(
        { error: 'User ID and new role are required' },
        { status: 400 }
      )
    }

    // Validate role
    if (!['admin', 'contributor'].includes(newRole)) {
      return NextResponse.json(
        { error: 'Invalid role. Must be either admin or contributor' },
        { status: 400 }
      )
    }

    const serviceSupabase = await createServiceRoleClient()

    // Call the database function to change the role
    const { data, error } = await serviceSupabase.rpc('change_team_member_role', {
      p_target_user_id: userIdToChange,
      p_new_role: newRole,
      p_requesting_user_id: user.id
    })

    if (error) {
      console.error('Error calling change_team_member_role:', error)
      return NextResponse.json(
        { error: 'Failed to change member role' },
        { status: 500 }
      )
    }

    // The function returns a JSONB object with success/error
    if (!data?.success) {
      return NextResponse.json(
        { error: data?.error || 'Failed to change member role' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      message: data.message,
      oldRole: data.old_role,
      newRole: data.new_role
    })

  } catch (error: unknown) {
    console.error('Error changing member role:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to change member role'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
