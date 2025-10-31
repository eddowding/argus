import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function PATCH(request: NextRequest) {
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

    // Get the request body
    const body = await request.json()
    const { full_name } = body

    if (!full_name || typeof full_name !== 'string') {
      return NextResponse.json(
        { error: 'Full name is required' },
        { status: 400 }
      )
    }

    // Validate name length
    if (full_name.trim().length === 0) {
      return NextResponse.json(
        { error: 'Name cannot be empty' },
        { status: 400 }
      )
    }

    if (full_name.length > 100) {
      return NextResponse.json(
        { error: 'Name is too long (max 100 characters)' },
        { status: 400 }
      )
    }

    const trimmedName = full_name.trim()

    // Update user metadata (source of truth)
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: trimmedName
      }
    })

    if (error) {
      console.error('Failed to update user profile:', error)
      return NextResponse.json(
        { error: 'Failed to update profile' },
        { status: 500 }
      )
    }

    // Sync to team_members (denormalized cache for fast queries)
    const serviceSupabase = await createServiceRoleClient()
    await serviceSupabase
      .from('team_members')
      .update({ name: trimmedName })
      .eq('user_id', user.id)

    return NextResponse.json({
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.user_metadata?.full_name
      }
    })

  } catch (error: unknown) {
    console.error('Error updating profile:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to update profile'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
