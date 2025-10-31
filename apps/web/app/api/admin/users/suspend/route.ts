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
    const { userId, reason } = body

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const serviceSupabase = await createServiceRoleClient()

    // Call the suspend_user function
    const { data, error } = await serviceSupabase.rpc('suspend_user', {
      target_user_id: userId,
      admin_id: user.id,
      reason: reason || null
    })

    if (error) {
      console.error('Error suspending user:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Also disable the user in auth.users via admin API
    const { error: authError } = await serviceSupabase.auth.admin.updateUserById(
      userId,
      {
        ban_duration: '876000h', // ~100 years (effectively permanent until unsuspended)
        user_metadata: {
          suspended: true,
          suspended_at: new Date().toISOString(),
          suspended_by: user.email,
          suspension_reason: reason
        }
      }
    )

    if (authError) {
      console.error('Error updating auth user:', authError)
      // Continue anyway - the DB suspension is what matters for RLS
    }

    return NextResponse.json({
      success: true,
      message: 'User suspended successfully'
    })
  } catch (error) {
    console.error('Error in suspend endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
