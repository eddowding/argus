import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { projectName, projectBirthDate } = await request.json()

    if (!projectName || !projectBirthDate) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Get the authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Use service role for database operations
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get the user's phone number - try profiles table first, then verification records
    let userPhone: string | null = null

    // First try to get phone from user's profile (most reliable)
    const { data: profile } = await serviceSupabase
      .from('profiles')
      .select('whatsapp_phone')
      .eq('id', user.id)
      .single()

    if (profile?.whatsapp_phone) {
      userPhone = profile.whatsapp_phone
    } else {
      // Fallback: try verification records
      const { data: verificationRecord } = await serviceSupabase
        .from('verification_codes')
        .select('phone')
        .eq('email', user.email)
        .not('verified_at', 'is', null)
        .order('verified_at', { ascending: false })
        .limit(1)
        .single()

      if (verificationRecord?.phone) {
        userPhone = verificationRecord.phone
      }
    }

    if (!userPhone) {
      return NextResponse.json(
        { error: 'No verified phone number found for this user. Please complete phone verification first.' },
        { status: 400 }
      )
    }

    // Step 1: Check if user already has a family account
    const { data: existingMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', user.id)
      .maybeSingle()

    let teamAccountId: string

    if (existingMember?.team_account_id) {
      // User already has a family - just add another project
      teamAccountId = existingMember.team_account_id
    } else {
      // First project - create family account and add parent as member
      const { data: teamAccount, error: familyError } = await serviceSupabase
        .from('team_accounts')
        .insert({
          created_by: user.id
        })
        .select()
        .single()

      if (familyError) {
        throw new Error(`Failed to create family account: ${familyError.message}`)
      }

      teamAccountId = teamAccount.id

      // Add user as admin family member
      // Extract name from email (before @) as default
      const defaultName = user.email?.split('@')[0] || 'Me'

      const { error: memberError } = await serviceSupabase
        .from('team_members')
        .insert({
          team_account_id: teamAccountId,
          user_id: user.id,
          whatsapp_phone: userPhone,
          name: defaultName, // Use email prefix as default name
          role: 'admin',
          joined_at: new Date().toISOString()
        })

      if (memberError) {
        throw new Error(`Failed to add family member: ${memberError.message}`)
      }
    }

    // Step 2: Create project profile
    const { data: projectProfile, error: projectError } = await serviceSupabase
      .from('project_profiles')
      .insert({
        team_account_id: teamAccountId,
        name: projectName,
        birth_date: projectBirthDate
      })
      .select()
      .single()

    if (projectError) {
      throw new Error(`Failed to create project profile: ${projectError.message}`)
    }

    return NextResponse.json({
      success: true,
      teamAccountId: teamAccountId,
      projectProfileId: projectProfile.id
    })

  } catch (error: unknown) {
    console.error('Error creating family:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to create family account'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}