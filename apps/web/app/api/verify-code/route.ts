import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { normalizePhone, getPhoneVariants } from '@/lib/utils/phone'

export async function POST(request: NextRequest) {
  try {
    const { phone, code } = await request.json()
    if (!phone || !code) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Normalize phone and get variants for flexible matching
    const normalizedPhone = normalizePhone(phone)
    const phoneVariants = getPhoneVariants(normalizedPhone)

    console.log('Checking verification for phone:', normalizedPhone, 'variants:', phoneVariants, 'code:', code)

    const supabase = await createServiceRoleClient()

    // First, check if any verification code exists for this phone/code combination
    const { data: allCodes, error: queryError } = await supabase
      .from('verification_codes')
      .select('*')
      .in('phone', phoneVariants)
      .eq('code', code)
      .order('created_at', { ascending: false })

    console.log('All verification codes found:', {
      count: allCodes ? allCodes.length : 0,
      error: queryError?.message
    })

    if (queryError || !allCodes || allCodes.length === 0) {
      console.log('No verification codes found for this phone/code combination')
      return NextResponse.json({ verified: false })
    }

    // Check if any of the codes have been verified (verified_at is not null)
    const verifiedCode = allCodes.find(code => code.verified_at !== null)

    console.log('Verification status:', {
      totalCodes: allCodes.length,
      hasVerifiedCode: !!verifiedCode,
      verifiedAt: verifiedCode?.verified_at
    })

    if (!verifiedCode) {
      console.log('Code exists but has not been verified yet')
      return NextResponse.json({ verified: false })
    }

    // Use the verified code
    const verification = verifiedCode

    // If verification is successful and we have an email, also confirm the email in Supabase Auth
    if (verification.email) {
      try {
        // Find the user by email
        const { data: authUsers, error: listError } = await supabase.auth.admin.listUsers()

        if (!listError && authUsers?.users) {
          const user = authUsers.users.find((u: any) => u.email === verification.email)

          if (user && !user.email_confirmed_at) {
            // Confirm the user's email
            const { error: updateError } = await supabase.auth.admin.updateUserById(
              user.id,
              { email_confirm: true }
            )

            if (updateError) {
              console.error('Failed to confirm email for user:', updateError)
              // Don't fail the verification if email confirmation fails
            }
          }
        }
      } catch (emailConfirmError) {
        console.error('Error during email confirmation:', emailConfirmError)
        // Don't fail the verification if email confirmation fails
      }
    }

    return NextResponse.json({ verified: true })
  } catch (e) {
    return NextResponse.json({ error: 'Failed to check verification' }, { status: 500 })
  }
}










