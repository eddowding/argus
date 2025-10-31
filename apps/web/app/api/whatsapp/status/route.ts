import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'

export async function GET(_request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get connection status from database
    const serviceSupabase = await createServiceRoleClient()
    const { data, error } = await serviceSupabase
      .from('whatsapp_sessions')
      .select('connection_status, last_connected')
      .eq('user_id', user.id)
      .single()

    if (error || !data) {
      return NextResponse.json({
        status: 'not_initialized',
        connected: false,
        lastConnected: null
      })
    }

    return NextResponse.json({
      status: data.connection_status || 'disconnected',
      connected: data.connection_status === 'connected',
      lastConnected: data.last_connected
    })
  } catch (error: unknown) {
    console.error('Status check error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Status check failed'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}