import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import { callWorker } from '@/lib/worker-client'

export async function POST(_request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is system admin
    const isSystemAdmin = checkSystemAdmin(user.email)

    if (!isSystemAdmin) {
      return NextResponse.json({ error: 'Only system admin can reconnect shared connection' }, { status: 403 })
    }

    // Call worker service to reconnect shared connection
    const response = await callWorker('/shared/reconnect', {
      method: 'POST',
      body: JSON.stringify({}),
    })

    if (!response.ok) {
      const error = await response.json()
      return NextResponse.json(error, { status: response.status })
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error: unknown) {
    console.error('WhatsApp reconnect error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Reconnect failed'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}