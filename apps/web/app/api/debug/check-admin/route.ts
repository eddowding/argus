import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({
        error: 'Not authenticated',
        user: null
      })
    }

    // Check family membership
    const { data: teamMember, error: memberError } = await supabase
      .from('team_members')
      .select('team_account_id, role, whatsapp_phone')
      .eq('user_id', user.id)
      .maybeSingle()

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email
      },
      teamMember,
      memberError: memberError?.message,
      isAdmin: teamMember?.role === 'admin'
    })
  } catch (error) {
    console.error('Debug check-admin error:', error)
    return NextResponse.json({
      error: 'Internal error',
      details: error instanceof Error ? error.message : String(error)
    })
  }
}
