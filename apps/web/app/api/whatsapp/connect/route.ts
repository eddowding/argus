import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import { callWorker } from '@/lib/worker-client'

export async function POST(_request: NextRequest) {
  try {
    console.log('Connect endpoint called')
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user } } = await supabase.auth.getUser()

    console.log('User authenticated:', user?.id)

    if (!user) {
      console.log('No user found - unauthorized')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // System admin should control the shared Argus connection
    const isSystemAdmin = checkSystemAdmin(user.email)

    if (isSystemAdmin) {
      console.log('System admin detected, routing connect request to shared connection')

      const response = await callWorker('/shared/reconnect', {
        method: 'POST',
        body: JSON.stringify({}),
      })

      console.log('Shared reconnect response status:', response.status)

      if (!response.ok) {
        const error = await response.json()
        return NextResponse.json(error, { status: response.status })
      }

      const data = await response.json()

      // Ensure we don't keep restoring the legacy per-user session for the admin
      try {
        const serviceSupabase = await createServiceRoleClient()
        await serviceSupabase
          .from('whatsapp_sessions')
          .delete()
          .eq('user_id', user.id)
      } catch (cleanupError) {
        console.warn('Failed to remove legacy admin whatsapp_session row:', cleanupError)
      }

      return NextResponse.json(data)
    }

    // Legacy per-user connection flow for individual families
    const response = await callWorker('/connect', {
      method: 'POST',
      body: JSON.stringify({ userId: user.id }),
    })

    console.log('Worker response status:', response.status)

    if (!response.ok) {
      const error = await response.json()
      return NextResponse.json(error, { status: response.status })
    }

    const data = await response.json()

    // Update user profile to indicate WhatsApp is being connected
    const serviceSupabase = await createServiceRoleClient()
    await serviceSupabase
      .from('profiles')
      .update({ whatsapp_connected: true })
      .eq('id', user.id)

    return NextResponse.json(data)
  } catch (error: unknown) {
    console.error('WhatsApp connect error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Connection failed'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
