import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { normalizePhone, isValidPhone } from '@/lib/utils/phone'

export async function POST(request: NextRequest) {
  try {
    const { email, phone, code, expires_at, name } = await request.json()

    if (!email || !phone || !code || !expires_at) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Normalize and validate phone number
    const normalizedPhone = normalizePhone(phone)
    if (!isValidPhone(normalizedPhone)) {
      return NextResponse.json({ error: 'Invalid phone number format' }, { status: 400 })
    }

    console.log('Storing verification code:', { email, normalizedPhone, code })

    const supabase = await createServiceRoleClient()

    // Check if this phone is already registered/verified
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('whatsapp_phone, whatsapp_connected')
      .eq('whatsapp_phone', normalizedPhone)
      .eq('whatsapp_connected', true)
      .single()

    if (existingProfile) {
      return NextResponse.json({
        error: 'This phone number is already registered to another account'
      }, { status: 409 })
    }

    const { error } = await supabase
      .from('verification_codes')
      .insert({
        email,
        phone: normalizedPhone,
        code,
        expires_at
      })

    if (error) {
      console.error('Failed to insert verification code:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // If name is provided, update the user's profile
    if (name) {
      const { data: { users }, error: userError } = await supabase.auth.admin.listUsers()
      const user = users?.find(u => u.email === email)

      if (user) {
        await supabase
          .from('profiles')
          .update({ full_name: name })
          .eq('id', user.id)
      }
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('Verification code storage error:', e)
    return NextResponse.json({ error: 'Failed to save verification code' }, { status: 500 })
  }
}










