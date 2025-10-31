import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Automatically creates a family account and family member record
 * Called during signup Step 2 (after phone verification)
 * Does NOT require project details - family can exist without projectren initially
 */
export async function POST(request: NextRequest) {
  try {
    const { userId, phone, email } = await request.json()

    if (!userId || !phone) {
      return NextResponse.json(
        { error: 'Missing required fields: userId and phone' },
        { status: 400 }
      )
    }

    // Use service role for database operations
    const serviceSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Check if user already has a family account
    const { data: existingMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', userId)
      .maybeSingle()

    if (existingMember?.team_account_id) {
      // User already has a family (shouldn't happen, but handle gracefully)
      return NextResponse.json({
        success: true,
        teamAccountId: existingMember.team_account_id,
        alreadyExists: true
      })
    }

    // Create family account
    const { data: teamAccount, error: familyError } = await serviceSupabase
      .from('team_accounts')
      .insert({
        created_by: userId,
        billing_email: email || null
      })
      .select()
      .single()

    if (familyError) {
      console.error('Failed to create family account:', familyError)
      throw new Error(`Failed to create family account: ${familyError.message}`)
    }

    // Extract name from email (before @) as default
    const defaultName = email?.split('@')[0] || 'User'

    // Add user as admin family member
    const { error: memberError } = await serviceSupabase
      .from('team_members')
      .insert({
        team_account_id: teamAccount.id,
        user_id: userId,
        whatsapp_phone: phone,
        name: defaultName,
        role: 'admin',
        joined_at: new Date().toISOString()
      })

    if (memberError) {
      console.error('Failed to add family member:', memberError)
      throw new Error(`Failed to add family member: ${memberError.message}`)
    }

    console.log(`Auto-created family ${teamAccount.id} for user ${userId}`)

    return NextResponse.json({
      success: true,
      teamAccountId: teamAccount.id
    })

  } catch (error: unknown) {
    console.error('Error auto-creating family:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to auto-create family account'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
