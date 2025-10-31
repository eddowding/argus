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

    // Get the user's family account
    const { data: teamMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json(
        { error: 'You are not part of any family account' },
        { status: 404 }
      )
    }

    // Get all members of the family
    // Include name from team_members table (set during invitation acceptance)
    const { data: members, error: membersError } = await serviceSupabase
      .from('team_members')
      .select(`
        user_id,
        name,
        whatsapp_phone,
        role,
        joined_at
      `)
      .eq('team_account_id', teamMember.team_account_id)
      .order('joined_at', { ascending: true })

    if (membersError) {
      console.error('Failed to fetch family members:', membersError)
      throw new Error(`Failed to fetch family members: ${membersError.message}`)
    }

    // Enrich with user data from auth.users
    const enrichedMembers = await Promise.all(
      (members || []).map(async (member) => {
        const { data: userData } = await serviceSupabase.auth.admin.getUserById(member.user_id)
        return {
          ...member,
          email: userData?.user?.email || null,
          full_name: userData?.user?.user_metadata?.full_name || null
        }
      })
    )

    return NextResponse.json({
      members: enrichedMembers
    })

  } catch (error: unknown) {
    console.error('Error fetching family members:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch family members'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}