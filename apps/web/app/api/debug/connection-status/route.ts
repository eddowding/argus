import { createServiceRoleClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const serviceSupabase = await createServiceRoleClient()

  // Get the status from system_config
  const { data: statusRow, error } = await serviceSupabase
    .from('system_config')
    .select('*')
    .eq('key', 'shared_whatsapp_status')
    .maybeSingle()

  // Also check worker URL
  const workerUrl = process.env.WORKER_URL || 'not set'

  // Check Supabase URL
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'not set'

  return NextResponse.json({
    environment: process.env.NODE_ENV,
    supabaseUrl,
    workerUrl,
    statusRow: statusRow || null,
    error: error || null,
    timestamp: new Date().toISOString()
  })
}
