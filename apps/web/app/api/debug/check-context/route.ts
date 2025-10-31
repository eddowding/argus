import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Get family member
    const { data: teamMember } = await supabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json({ error: 'No family member found' }, { status: 404 })
    }

    // Get family context using service role client
    const serviceSupabase = await createServiceRoleClient()
    const { data: teamAccount, error } = await serviceSupabase
      .from('team_accounts')
      .select('team_context, context_last_updated, context_message_count')
      .eq('id', teamMember.team_account_id)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      has_context: !!teamAccount?.team_context,
      context_keys: teamAccount?.team_context ? Object.keys(teamAccount.team_context) : [],
      context_last_updated: teamAccount?.context_last_updated,
      context_message_count: teamAccount?.context_message_count,
      team_account_id: teamMember.team_account_id,
      full_context: teamAccount?.team_context
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
