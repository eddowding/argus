import { createServiceRoleClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const serviceSupabase = await createServiceRoleClient()

    // Check if team_context column exists
    const { data: columns, error: columnsError } = await serviceSupabase
      .rpc('exec_sql', {
        sql: `
          SELECT column_name, data_type
          FROM information_schema.columns
          WHERE table_name = 'team_accounts'
          AND column_name IN ('team_context', 'context_last_updated', 'context_message_count')
        `
      })
      .single()

    // Check if functions exist
    const { data: functions, error: functionsError } = await serviceSupabase
      .rpc('exec_sql', {
        sql: `
          SELECT proname
          FROM pg_proc
          WHERE proname IN ('get_active_families', 'get_messages_for_context')
        `
      })
      .single()

    // Check if snapshots table exists
    const { data: tables, error: tablesError } = await serviceSupabase
      .rpc('exec_sql', {
        sql: `
          SELECT table_name
          FROM information_schema.tables
          WHERE table_name = 'team_context_snapshots'
        `
      })
      .single()

    // Check system config
    const { data: config } = await serviceSupabase
      .from('system_config')
      .select('key, value')
      .in('key', [
        'feature_team_context_enabled',
        'team_context_update_interval_hours',
        'team_context_message_limit',
        'team_context_days_lookback'
      ])

    // Check if worker can be reached
    let workerStatus = 'not_configured'
    if (process.env.WORKER_URL && process.env.WORKER_API_KEY) {
      try {
        const response = await fetch(`${process.env.WORKER_URL}/health`, {
          headers: {
            'x-api-key': process.env.WORKER_API_KEY
          }
        })
        workerStatus = response.ok ? 'reachable' : 'unreachable'
      } catch {
        workerStatus = 'unreachable'
      }
    }

    return NextResponse.json({
      database: {
        columns_exist: !columnsError,
        functions_exist: !functionsError,
        snapshots_table_exists: !tablesError
      },
      config: config || [],
      worker: {
        url: process.env.WORKER_URL || 'not_set',
        status: workerStatus
      },
      env: {
        has_google_ai_key: !!process.env.GOOGLE_AI_API_KEY,
        has_worker_url: !!process.env.WORKER_URL,
        has_worker_api_key: !!process.env.WORKER_API_KEY
      }
    })
  } catch (error: any) {
    return NextResponse.json({
      error: error.message,
      stack: error.stack
    }, { status: 500 })
  }
}
