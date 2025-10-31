import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * Process a question through the AI pipeline
 *
 * This endpoint handles web-submitted questions by:
 * 1. Classifying the message as a question
 * 2. Querying relevant family data
 * 3. Generating an AI answer
 * 4. Storing the answer as a message
 */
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
    const { messageId } = body

    if (!messageId) {
      return NextResponse.json(
        { error: 'Message ID is required' },
        { status: 400 }
      )
    }

    // Get the message
    const { data: message, error: messageError } = await supabase
      .from('messages')
      .select('id, content, team_account_id, project_id')
      .eq('id', messageId)
      .eq('user_id', user.id) // Security: only process own messages
      .single()

    if (messageError || !message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      )
    }

    // Get project profile if specified
    let projectProfile = null
    if (message.project_id) {
      const { data: project } = await supabase
        .from('project_profiles')
        .select('*')
        .eq('id', message.project_id)
        .single()

      projectProfile = project
    }

    // Call the worker API to process the question
    const workerUrl = process.env.WORKER_URL || 'http://localhost:3001'
    const workerApiKey = process.env.WORKER_API_KEY

    const workerResponse = await fetch(`${workerUrl}/api/process-question`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(workerApiKey && { 'Authorization': `Bearer ${workerApiKey}` })
      },
      body: JSON.stringify({
        messageId: message.id,
        messageContent: message.content,
        teamContext: {
          teamAccountId: message.team_account_id,
          projectId: message.project_id,
          projectProfile
        }
      })
    })

    if (!workerResponse.ok) {
      const errorData = await workerResponse.json().catch(() => ({}))
      console.error('Worker API error:', errorData)

      return NextResponse.json(
        {
          error: 'Failed to process question',
          details: errorData.error || 'Worker service unavailable'
        },
        { status: 500 }
      )
    }

    const result = await workerResponse.json()

    return NextResponse.json({
      success: true,
      answer: result.answer,
      isQuestion: result.isQuestion
    })
  } catch (error) {
    console.error('Error processing question:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
