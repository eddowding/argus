import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Get family member
    const { data: teamMember } = await supabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', user.id)
      .single()

    if (!teamMember) {
      return NextResponse.json({ error: 'No family member found' }, { status: 404 })
    }

    // Check if we have Gemini API key
    if (!process.env.GOOGLE_AI_API_KEY) {
      return NextResponse.json({
        error: 'GOOGLE_AI_API_KEY not configured in environment'
      }, { status: 500 })
    }

    // Import and initialize context generator
    const { GoogleGenerativeAI } = await import('@google/generative-ai')
    const serviceSupabase = await createServiceRoleClient()

    // Get messages for context
    const { data: messages, error: messagesError } = await serviceSupabase
      .rpc('get_messages_for_context', {
        p_team_account_id: teamMember.team_account_id,
        p_limit: 200,
        p_days_lookback: 7
      })

    if (messagesError) {
      return NextResponse.json({
        error: `Failed to fetch messages: ${messagesError.message}`
      }, { status: 500 })
    }

    if (!messages || messages.length === 0) {
      return NextResponse.json({
        error: 'No messages found to generate context from'
      }, { status: 400 })
    }

    // Get existing context
    const { data: teamAccount } = await serviceSupabase
      .from('team_accounts')
      .select('team_context')
      .eq('id', teamMember.team_account_id)
      .single()

    const existingContext = teamAccount?.team_context || {}

    // Prepare message content for AI
    const messageTexts = messages.map((m: any) =>
      `[${new Date(m.timestamp).toISOString()}] ${m.sender}: ${m.content}`
    ).join('\n\n')

    // Generate context using Gemini
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY)
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

    const prompt = `You are analyzing messages from a family tracking their project's development and daily activities.

EXISTING CONTEXT:
${JSON.stringify(existingContext, null, 2)}

RECENT MESSAGES (${messages.length} messages):
${messageTexts}

Generate an updated family context document in JSON format that captures:
1. family_overview: Basic family structure, projectren's names and ages, household type
2. current_focus: Array of current topics/concerns the family is focused on (e.g., sleep training, potty training, school adjustment)
3. patterns: Object with keys:
   - what_works: Array of strategies/routines that have been successful
   - what_doesnt_work: Array of things that haven't worked well
   - triggers: Object mapping projectren's names to their known triggers or challenges
4. communication_style: Object describing how the family communicates (tone, frequency, main concerns)
5. important_info: Array of critical information (allergies, medical conditions, special needs)
6. recent_events: Array of significant recent events or milestones

Return ONLY valid JSON, no markdown formatting or explanation.`

    const result = await model.generateContent(prompt)
    const responseText = result.response.text()

    // Parse the AI response
    let newContext
    try {
      // Remove markdown code blocks if present
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      newContext = JSON.parse(cleanedText)
    } catch (parseError: any) {
      return NextResponse.json({
        error: `Failed to parse AI response: ${parseError.message}`,
        raw_response: responseText
      }, { status: 500 })
    }

    // Add metadata
    newContext.last_updated = new Date().toISOString()
    newContext.message_count = messages.length
    newContext.messages_analyzed_from = messages[messages.length - 1]?.timestamp
    newContext.messages_analyzed_to = messages[0]?.timestamp

    // Update family account
    const { error: updateError } = await serviceSupabase
      .from('team_accounts')
      .update({
        team_context: newContext,
        context_last_updated: new Date().toISOString(),
        context_message_count: messages.length
      })
      .eq('id', teamMember.team_account_id)

    if (updateError) {
      return NextResponse.json({
        error: `Failed to save context: ${updateError.message}`
      }, { status: 500 })
    }

    // Create snapshot
    const { error: snapshotError } = await serviceSupabase
      .from('team_context_snapshots')
      .insert({
        team_account_id: teamMember.team_account_id,
        context_data: newContext,
        snapshot_reason: 'manual_generation',
        message_count: messages.length,
        messages_analyzed_from: messages[messages.length - 1]?.timestamp,
        messages_analyzed_to: messages[0]?.timestamp,
        created_by: user.id
      })

    if (snapshotError) {
      console.error('Failed to create snapshot:', snapshotError)
    }

    return NextResponse.json({
      success: true,
      messages_analyzed: messages.length,
      context_keys: Object.keys(newContext),
      context: newContext
    })
  } catch (error: any) {
    return NextResponse.json({
      error: error.message,
      stack: error.stack
    }, { status: 500 })
  }
}
