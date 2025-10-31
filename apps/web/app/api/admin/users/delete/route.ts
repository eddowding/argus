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
    const { userId, reason, hardDelete = false } = body

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const serviceSupabase = await createServiceRoleClient()

    if (hardDelete) {
      // Hard delete: Remove user and all data permanently

      // IMPORTANT: Delete database records FIRST, then auth.users
      // Many tables have NO ACTION constraints that prevent auth deletion if records exist
      const { data: deletedCounts, error } = await serviceSupabase.rpc('hard_delete_user', {
        target_user_id: userId,
        admin_id: user.id,
        reason: reason || null
      })

      if (error) {
        console.error('Error hard deleting user data:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Now delete from auth.users (this should succeed since all FK references are gone)
      const { error: authError } = await serviceSupabase.auth.admin.deleteUser(userId)

      if (authError) {
        console.error('Error deleting auth user:', authError)
        // Data is deleted but auth user remains - log warning
        console.warn('Warning: User data deleted but auth.users deletion failed. User may be orphaned in auth system.')

        return NextResponse.json({
          success: true,
          message: 'User data deleted but auth account may still exist',
          deletedCounts,
          warning: 'Auth deletion failed - user may need manual cleanup in Supabase dashboard'
        })
      }

      return NextResponse.json({
        success: true,
        message: 'User and all associated data permanently deleted',
        deletedCounts
      })
    } else {
      // Soft delete: Mark as deleted but preserve data
      const { data, error } = await serviceSupabase.rpc('soft_delete_user', {
        target_user_id: userId,
        admin_id: user.id,
        reason: reason || null
      })

      if (error) {
        console.error('Error soft deleting user:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Ban user in auth (but don't delete)
      const { error: authError } = await serviceSupabase.auth.admin.updateUserById(
        userId,
        {
          ban_duration: '876000h', // ~100 years
          user_metadata: {
            deleted: true,
            deleted_at: new Date().toISOString(),
            deleted_by: user.email
          }
        }
      )

      if (authError) {
        console.error('Error updating auth user:', authError)
      }

      return NextResponse.json({
        success: true,
        message: 'User marked as deleted (data preserved)'
      })
    }
  } catch (error) {
    console.error('Error in delete endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
