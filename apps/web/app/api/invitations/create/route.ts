import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

// Generate 6-digit alphanumeric code (excluding ambiguous chars: 0/O, 1/I)
function generateInvitationCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

export async function POST(request: NextRequest) {
  try {
    const { phoneNumber, email, name, role } = await request.json()

    // Validate input
    if (!phoneNumber || !name || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: phoneNumber, name, and role' },
        { status: 400 }
      )
    }

    // Normalize phone for consistency
    const phone = phoneNumber

    if (!['admin', 'contributor'].includes(role)) {
      return NextResponse.json(
        { error: 'Invalid role. Must be "admin" or "contributor"' },
        { status: 400 }
      )
    }

    // Validate email format if provided
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { error: 'Invalid email format' },
          { status: 400 }
        )
      }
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

    // Use service role for database operations (direct client to bypass RLS)
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Get user's family account and verify they're an admin
    const { data: teamMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id, role')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json(
        { error: 'You are not part of any family account' },
        { status: 403 }
      )
    }

    if (teamMember.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only admins can invite family members' },
        { status: 403 }
      )
    }

    const teamAccountId = teamMember.team_account_id

    // Check if phone is already a family member
    const { data: existingMember } = await serviceSupabase
      .from('team_members')
      .select('id')
      .eq('team_account_id', teamAccountId)
      .eq('whatsapp_phone', phone)
      .maybeSingle()

    if (existingMember) {
      return NextResponse.json(
        { error: 'This phone number is already a member of your family' },
        { status: 400 }
      )
    }

    // Check if there's already a pending invitation for this phone
    const { data: existingInvitation } = await serviceSupabase
      .from('team_invitations')
      .select('id, status')
      .eq('team_account_id', teamAccountId)
      .eq('phone_number', phone)
      .in('status', ['pending', 'sent'])
      .maybeSingle()

    if (existingInvitation) {
      return NextResponse.json(
        { error: 'An invitation has already been sent to this phone number' },
        { status: 400 }
      )
    }

    // Generate magic token
    const { data: tokenData } = await serviceSupabase
      .rpc('generate_magic_token')

    const magicToken = tokenData as unknown as string

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7) // 7 days from now

    // Create invitation record
    const { data: invitation, error: invitationError } = await serviceSupabase
      .from('team_invitations')
      .insert({
        team_account_id: teamAccountId,
        phone_number: phone,
        email: email || null,
        name,
        role,
        verification_code: generateInvitationCode(), // Keep for backwards compatibility
        magic_token: magicToken,
        expires_at: expiresAt.toISOString(),
        invited_by: user.id,
        status: 'pending'
      })
      .select()
      .single()

    if (invitationError) {
      console.error('Failed to create invitation:', invitationError)
      throw new Error(`Failed to create invitation: ${invitationError.message}`)
    }

    // Get inviter's profile info and projectren
    const { data: inviterProfile } = await serviceSupabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single()

    const { data: projectren } = await serviceSupabase
      .from('project_profiles')
      .select('name')
      .eq('team_account_id', teamAccountId)

    // Generate magic link
    const magicLink = `${process.env.NEXT_PUBLIC_APP_URL || 'https://pocketpoppins.com'}/accept/${magicToken}`

    // Send invitation email via worker if email provided
    let emailSent = false
    if (email) {
      try {
        const workerUrl = process.env.WORKER_URL || 'http://localhost:3003'
        const response = await fetch(`${workerUrl}/send-invitation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.WORKER_API_KEY || ''
          },
          body: JSON.stringify({
            inviteeEmail: email,
            inviteeName: name,
            teamAccountId: teamAccountId,
            inviterName: inviterProfile?.full_name || 'A family member',
            projectrenNames: projectren?.map(c => c.name) || [],
            invitationCode: invitation.verification_code,
            role,
            signupUrl: magicLink
          })
        })

        if (response.ok) {
          emailSent = true
          // Mark as sent
          await serviceSupabase
            .from('team_invitations')
            .update({ status: 'sent' })
            .eq('id', invitation.id)
        } else {
          console.error('Failed to send invitation email via worker:', await response.text())
        }
      } catch (error) {
        console.error('Error calling worker to send invitation email:', error)
      }
    }

    return NextResponse.json({
      success: true,
      invitationId: invitation.id,
      magicLink: magicLink,
      magicToken: magicToken,
      expiresAt: expiresAt.toISOString(),
      emailSent
    })

  } catch (error: unknown) {
    console.error('Error creating invitation:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to create invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}