import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { isSystemAdmin } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!isSystemAdmin(user.email)) {
      return NextResponse.json({ error: 'Forbidden - Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { userId } = body

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const serviceSupabase = await createServiceRoleClient()

    // Call the unsuspend_user function
    const { data, error } = await serviceSupabase.rpc('unsuspend_user', {
      target_user_id: userId,
      admin_id: user.id
    })

    if (error) {
      console.error('Error unsuspending user:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Remove ban from auth.users
    const { error: authError } = await serviceSupabase.auth.admin.updateUserById(
      userId,
      {
        ban_duration: 'none',
        user_metadata: {
          suspended: false,
          suspended_at: null,
          suspended_by: null,
          suspension_reason: null
        }
      }
    )

    if (authError) {
      console.error('Error updating auth user:', authError)
      // Continue anyway
    }

    return NextResponse.json({
      success: true,
      message: 'User unsuspended successfully'
    })
  } catch (error) {
    console.error('Error in unsuspend endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
