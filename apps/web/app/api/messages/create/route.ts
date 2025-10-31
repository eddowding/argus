import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { content, type } = body

    if (!content || !content.trim()) {
      return NextResponse.json(
        { error: 'Content is required' },
        { status: 400 }
      )
    }

    // Get user's family account and name
    const { data: teamMember, error: familyError } = await supabase
      .from('team_members')
      .select('team_account_id, name, whatsapp_phone')
      .eq('user_id', user.id)
      .single()

    if (familyError || !teamMember) {
      return NextResponse.json(
        { error: 'Family account not found' },
        { status: 404 }
      )
    }

    // Use family member name if available, otherwise use profile
    const senderName = teamMember.name || 'Unknown'
    const phoneNumber = teamMember.whatsapp_phone || ''

    // Determine message type based on compose type
    let messageType = 'general'
    if (type === 'question') {
      messageType = 'question'
    } else if (type === 'update') {
      messageType = 'milestone' // or 'general', depending on your preference
    }

    // Insert the message
    const { data: message, error: insertError } = await supabase
      .from('messages')
      .insert({
        id: `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        team_account_id: teamMember.team_account_id,
        user_id: user.id,
        sender: phoneNumber || senderName,
        recipient: teamMember.team_account_id, // Family's shared number
        sender_user_id: user.id,
        content: content.trim(),
        message_type: messageType,
        timestamp: new Date().toISOString(),
        is_from_me: true // Message from user, not external source
      })
      .select('id')
      .single()

    if (insertError) {
      console.error('Error inserting message:', {
        error: insertError,
        message: insertError.message,
        details: insertError.details,
        hint: insertError.hint,
        code: insertError.code,
        attemptedInsert: {
          team_account_id: teamMember.team_account_id,
          user_id: user.id,
          sender: phoneNumber || senderName,
          sender_user_id: user.id,
          content: content.trim(),
          message_type: messageType,
          is_from_me: true
        }
      })
      return NextResponse.json(
        { error: 'Failed to create message', details: insertError.message },
        { status: 500 }
      )
    }

    // If this is a question, trigger the question-answering pipeline
    if (type === 'question') {
      try {
        // Get project profile if exists
        const { data: projectData } = await supabase
          .from('project_profiles')
          .select('*')
          .eq('team_account_id', teamMember.team_account_id)
          .maybeSingle()

        // Call the worker API to process the question (fire and forget)
        const workerUrl = process.env.WORKER_URL || 'http://localhost:3003'
        const workerApiKey = process.env.WORKER_API_KEY

        fetch(`${workerUrl}/api/process-question`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(workerApiKey && { 'Authorization': `Bearer ${workerApiKey}` })
          },
          body: JSON.stringify({
            messageId: message.id,
            messageContent: content.trim(),
            teamContext: {
              teamAccountId: teamMember.team_account_id,
              projectId: projectData?.id || null,
              projectProfile: projectData || null
            }
          })
        }).catch(error => {
          // Log error but don't fail the message creation
          console.error('Failed to trigger question processing:', error)
        })
      } catch (error) {
        // Log error but don't fail the message creation
        console.error('Error triggering question pipeline:', error)
      }
    }

    return NextResponse.json({
      success: true,
      messageId: message?.id
    })
  } catch (error) {
    console.error('Error in message creation:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
