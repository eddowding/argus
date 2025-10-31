import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { normalizePhone, isValidPhone } from '@/lib/utils/phone'

/**
 * Send a WhatsApp-only invitation
 * Invitee can join by simply replying "YES" to the WhatsApp message
 * No web signup required
 */
export async function POST(request: NextRequest) {
  try {
    const { phoneNumber, name, role = 'contributor' } = await request.json()

    if (!phoneNumber || !name) {
      return NextResponse.json(
        { error: 'Phone number and name are required' },
        { status: 400 }
      )
    }

    // Validate and normalize phone
    const normalizedPhone = normalizePhone(phoneNumber)
    if (!isValidPhone(normalizedPhone)) {
      return NextResponse.json(
        { error: 'Invalid phone number format. Use international format (e.g., +447775791814)' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Use service role for database operations
    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get user's family account
    const { data: teamMember } = await serviceSupabase
      .from('team_members')
      .select('team_account_id, role')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json(
        { error: 'You must be part of a family to send invitations' },
        { status: 403 }
      )
    }

    if (teamMember.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can send invitations' },
        { status: 403 }
      )
    }

    // Check if this phone is already a family member
    const { data: existingMember } = await serviceSupabase
      .from('team_members')
      .select('id')
      .eq('whatsapp_phone', normalizedPhone)
      .eq('team_account_id', teamMember.team_account_id)
      .maybeSingle()

    if (existingMember) {
      return NextResponse.json(
        { error: 'This phone number is already part of your family' },
        { status: 409 }
      )
    }

    // Get family and project details for the invitation message
    const { data: projectren } = await serviceSupabase
      .from('project_profiles')
      .select('name')
      .eq('team_account_id', teamMember.team_account_id)

    const projectNames = projectren?.map(c => c.name) || []

    // Generate verification code (6-character alphanumeric)
    const verificationCode = Math.random().toString(36).substring(2, 8).toUpperCase()

    // Create invitation record with WhatsApp flag
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    const { data: invitation, error: inviteError } = await serviceSupabase
      .from('team_invitations')
      .insert({
        team_account_id: teamMember.team_account_id,
        email: `${normalizedPhone}@whatsapp.invite`, // Placeholder email for WhatsApp invites
        name: name,
        role: role,
        verification_code: verificationCode,
        expires_at: expiresAt.toISOString(),
        phone: normalizedPhone, // Store phone number
        invitation_type: 'whatsapp', // Flag this as WhatsApp invitation
        invited_by: user.id, // Track who sent the invitation
        status: 'pending'
      })
      .select()
      .single()

    if (inviteError) {
      console.error('Failed to create invitation:', inviteError)
      throw new Error('Failed to create invitation')
    }

    // Get inviter's name
    const inviterName = user.email?.split('@')[0] || 'A family member'

    // Send WhatsApp message via worker
    let whatsappSent = false
    let whatsappError = null

    try {
      const workerUrl = process.env.NEXT_PUBLIC_WORKER_URL || 'https://groupbioworker-production.up.railway.app'
      const messageText = projectNames.length > 0
        ? `Hi! ${inviterName} invited you to join their family on Argus to help log moments about ${projectNames.join(', ')}.\n\nReply YES to join, or ignore this message.`
        : `Hi! ${inviterName} invited you to join their family on Argus.\n\nReply YES to join, or ignore this message.`

      console.log(`Sending WhatsApp invitation to ${normalizedPhone}`)

      const sendResp = await fetch(`${workerUrl}/send-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.WORKER_API_KEY || ''
        },
        body: JSON.stringify({
          phone: normalizedPhone,
          message: messageText
        })
      })

      if (!sendResp.ok) {
        const errorText = await sendResp.text()
        whatsappError = `Worker returned ${sendResp.status}: ${errorText}`
        console.error('Failed to send WhatsApp invitation:', whatsappError)
        console.error('Phone:', normalizedPhone, 'Invitation ID:', invitation.id)

        // Store error in database
        await serviceSupabase
          .from('team_invitations')
          .update({
            whatsapp_sent: false,
            whatsapp_error: whatsappError
          })
          .eq('id', invitation.id)
      } else {
        whatsappSent = true
        console.log('WhatsApp invitation sent successfully to', normalizedPhone)

        // Update invitation status to 'sent' and mark WhatsApp as delivered
        await serviceSupabase
          .from('team_invitations')
          .update({
            status: 'sent',
            whatsapp_sent: true,
            whatsapp_sent_at: new Date().toISOString(),
            whatsapp_error: null
          })
          .eq('id', invitation.id)
      }
    } catch (sendError) {
      whatsappError = sendError instanceof Error ? sendError.message : 'Unknown error'
      console.error('Error sending WhatsApp message:', whatsappError)
      console.error('Phone:', normalizedPhone, 'Invitation ID:', invitation.id)

      // Store error in database
      await serviceSupabase
        .from('team_invitations')
        .update({
          whatsapp_sent: false,
          whatsapp_error: whatsappError
        })
        .eq('id', invitation.id)
    }

    return NextResponse.json({
      success: true,
      invitationId: invitation.id,
      verificationCode: verificationCode,
      expiresAt: expiresAt.toISOString(),
      whatsappSent,
      whatsappError
    })

  } catch (error: unknown) {
    console.error('Error sending WhatsApp invitation:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to send invitation'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}
