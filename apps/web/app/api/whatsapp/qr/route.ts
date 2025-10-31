import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import { callWorker } from '@/lib/worker-client'

export async function GET(_request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const serviceSupabase = await createServiceRoleClient()

    // Check if user is system admin
    const isSystemAdmin = checkSystemAdmin(user.email)

    if (isSystemAdmin) {
      // For admin, first try to read QR+status via the worker
      try {
        const workerQrResp = await callWorker('/shared/qr', { cache: 'no-store' })
        if (workerQrResp.ok) {
          const payload = await workerQrResp.json()
          const qrFromWorker = payload.qr || null
          const statusFromWorker = payload.status || 'disconnected'

          const resp = NextResponse.json({
            qr: qrFromWorker,
            status: qrFromWorker ? 'qr_pending' : statusFromWorker,
          })
          resp.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
          resp.headers.set('Pragma', 'no-cache')
          resp.headers.set('Expires', '0')
          resp.headers.set('Surrogate-Control', 'no-store')
          return resp
        }
      } catch (error) {
        console.warn('Failed to get QR from worker:', error)
      }

      // Fallback: QR from DB, status from worker or DB
      const qrResult = await serviceSupabase
        .from('system_config')
        .select('value')
        .eq('key', 'shared_whatsapp_qr')
        .single()

      let status = 'disconnected'
      try {
        const statusResponse = await callWorker('/shared/status', { cache: 'no-store' })
        if (statusResponse.ok) {
          const statusData = await statusResponse.json()
          status = statusData.status || 'disconnected'
        }
      } catch (error) {
        console.warn('Failed to get status from worker:', error)
        const statusResult = await serviceSupabase
          .from('system_config')
          .select('value')
          .eq('key', 'shared_whatsapp_status')
          .maybeSingle()
        if (statusResult.data?.value) {
          status = statusResult.data.value
        }
      }

      const qr = qrResult.data?.value
      const resp = NextResponse.json({ qr: qr || null, status: qr ? 'qr_pending' : status })
      resp.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
      resp.headers.set('Pragma', 'no-cache')
      resp.headers.set('Expires', '0')
      resp.headers.set('Surrogate-Control', 'no-store')
      return resp
    } else {
      // For regular users, get QR code from their individual session (legacy support)
      const { data, error } = await serviceSupabase
        .from('whatsapp_sessions')
        .select('qr_code, connection_status')
        .eq('user_id', user.id)
        .single()

      if (error) {
        return NextResponse.json({ qr: null, status: 'not_initialized' })
      }

      const resp = NextResponse.json({
        qr: data?.qr_code || null,
        status: data?.qr_code ? 'qr_pending' : (data?.connection_status || 'waiting')
      })
      resp.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
      resp.headers.set('Pragma', 'no-cache')
      resp.headers.set('Expires', '0')
      resp.headers.set('Surrogate-Control', 'no-store')
      return resp
    }
  } catch (error: unknown) {
    console.error('QR fetch error:', error)
    const errorMessage = error instanceof Error ? error.message : 'QR fetch failed'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
export const dynamic = 'force-dynamic'
