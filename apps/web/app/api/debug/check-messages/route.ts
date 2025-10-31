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

    // Get message count and recent messages using service role client
    const serviceSupabase = await createServiceRoleClient()

    // Get total message count
    const { count: totalMessages } = await serviceSupabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('team_account_id', teamMember.team_account_id)

    // Get messages from last 48 hours
    const twoDaysAgo = new Date()
    twoDaysAgo.setHours(twoDaysAgo.getHours() - 48)

    const { count: recentMessages } = await serviceSupabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('team_account_id', teamMember.team_account_id)
      .gte('timestamp', twoDaysAgo.toISOString())

    // Get some sample recent messages
    const { data: sampleMessages } = await serviceSupabase
      .from('messages')
      .select('id, content, timestamp, is_ai_response')
      .eq('team_account_id', teamMember.team_account_id)
      .order('timestamp', { ascending: false })
      .limit(5)

    // Check system config
    const { data: contextEnabled } = await serviceSupabase
      .from('system_config')
      .select('value')
      .eq('key', 'feature_team_context_enabled')
      .single()

    return NextResponse.json({
      team_account_id: teamMember.team_account_id,
      total_messages: totalMessages || 0,
      recent_messages_48h: recentMessages || 0,
      sample_messages: sampleMessages || [],
      context_feature_enabled: contextEnabled?.value === 'true',
      ready_for_context: (recentMessages || 0) > 0 && contextEnabled?.value === 'true'
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
