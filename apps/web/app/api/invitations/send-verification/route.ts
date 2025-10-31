import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

// Generate 6-digit alphanumeric code
function generateVerificationCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

export async function POST(request: NextRequest) {
  try {
    const { phone, email, name } = await request.json()

    if (!phone) {
      return NextResponse.json(
        { error: 'Missing phone number' },
        { status: 400 }
      )
    }

    const supabase = await createServiceRoleClient()

    // Generate verification code
    const code = generateVerificationCode()
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24) // 24 hours

    // Save verification code to database
    const { error: saveError } = await supabase
      .from('verification_codes')
      .insert({
        email: email || '',
        phone,
        code,
        expires_at: expiresAt.toISOString()
      })

    if (saveError) {
      console.error('Failed to save verification code:', saveError)
      throw new Error('Failed to save verification code')
    }

    return NextResponse.json({
      success: true,
      code // Return code so UI can display it
    })
  } catch (error: unknown) {
    console.error('Error sending verification:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to send verification'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
