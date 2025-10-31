import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function DELETE(_request: NextRequest) {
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

    // Call the worker service to handle cascade deletion
    const workerResponse = await fetch(`${process.env.WORKER_URL}/delete-account`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({
        userId: user.id,
        userEmail: user.email
      })
    })

    if (!workerResponse.ok) {
      const errorData = await workerResponse.json()
      throw new Error(errorData.error || 'Failed to delete account')
    }

    // Sign out the user
    await supabase.auth.signOut()

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error('Error deleting account:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to delete account'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}