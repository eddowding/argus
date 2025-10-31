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

    // Call worker service to disconnect
    let endpoint: string
    let body: string

    if (isSystemAdmin) {
      // Use shared disconnect endpoint for system admin
      endpoint = '/shared/disconnect'
      body = JSON.stringify({})
    } else {
      // Use individual disconnect endpoint for regular users (legacy)
      endpoint = '/disconnect'
      body = JSON.stringify({ userId: user.id })
    }

    const response = await callWorker(endpoint, {
      method: 'POST',
      body,
    })

    if (!response.ok) {
      const error = await response.json()
      return NextResponse.json(error, { status: response.status })
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error: unknown) {
    console.error('WhatsApp disconnect error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Disconnect failed'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}