import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { token } = await request.json()

    if (!token) {
      return NextResponse.json(
        { error: 'Missing magic token' },
        { status: 400 }
      )
    }

    const supabase = await createServiceRoleClient()

    // Verify magic token and get invitation details
    const { data: invitationData, error } = await supabase
      .rpc('verify_magic_token', { token_param: token })

    if (error) {
      console.error('Error verifying magic token:', error)
      return NextResponse.json(
        { error: 'Invalid or expired invitation link' },
        { status: 400 }
      )
    }

    if (!invitationData || invitationData.length === 0) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation link' },
        { status: 400 }
      )
    }

    const invitation = invitationData[0]

    return NextResponse.json({
      success: true,
      invitation
    })
  } catch (error: unknown) {
    console.error('Error in verify-magic:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to verify invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
