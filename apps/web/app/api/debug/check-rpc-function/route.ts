import { createServiceRoleClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const serviceSupabase = await createServiceRoleClient()

    // Test 1: Check if function exists
    const { data: functions, error: funcError } = await serviceSupabase
      .from('pg_proc')
      .select('proname')
      .eq('proname', 'get_active_families')

    // Test 2: Try to call the function
    let rpcResult: any = null
    let rpcError: any = null
    try {
      const result = await serviceSupabase
        .rpc('get_active_families', { hours_lookback: 48 })
      rpcResult = result.data
      rpcError = result.error
    } catch (e: any) {
      rpcError = { message: e.message, code: e.code }
    }

    // Test 3: Manually query for active families
    const twoDaysAgo = new Date()
    twoDaysAgo.setHours(twoDaysAgo.getHours() - 48)

    const { data: manualQuery, error: manualError } = await serviceSupabase
      .from('messages')
      .select('team_account_id, timestamp')
      .gte('timestamp', twoDaysAgo.toISOString())
      .not('team_account_id', 'is', null)
      .limit(10)

    return NextResponse.json({
      function_exists: !funcError && functions && functions.length > 0,
      rpc_call: {
        success: !rpcError && rpcResult !== null,
        error: rpcError,
        result: rpcResult,
        result_count: Array.isArray(rpcResult) ? rpcResult.length : 0
      },
      manual_query: {
        success: !manualError,
        error: manualError,
        sample_messages: manualQuery?.slice(0, 3),
        total_recent_messages: manualQuery?.length || 0,
        unique_families: manualQuery ? [...new Set(manualQuery.map((m: any) => m.team_account_id))].length : 0
      }
    })
  } catch (error: any) {
    return NextResponse.json({
      error: error.message,
      stack: error.stack
    }, { status: 500 })
  }
}
