import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(_request: NextRequest) {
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

    // Fetch all user data
    const [profileData, messagesData, familyData] = await Promise.all([
      // User profile
      supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single(),

      // All messages
      supabase
        .from('messages')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true }),

      // Family data including project profiles
      supabase
        .from('team_members')
        .select(`
          *,
          team_accounts (*),
          project_profiles (*)
        `)
        .eq('user_id', user.id)
        .single()
    ])

    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at
      },
      profile: profileData.data,
      messages: messagesData.data || [],
      family: familyData.data,
      totalMessages: messagesData.data?.length || 0
    }

    // Create response with JSON blob
    const jsonString = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonString], { type: 'application/json' })

    return new NextResponse(blob, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="parentlog-backup-${new Date().toISOString().split('T')[0]}.json"`
      }
    })
  } catch (error: unknown) {
    console.error('Error exporting data:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to export data'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
