import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'

interface Message {
  id: string
  content: string
  msg_timestamp: string
  sender: string
  is_from_me: boolean
  is_ai_response: boolean
  message_type: string
}

interface TeamContext {
  last_updated: string
  message_count: number
  messages_analyzed_from: string
  messages_analyzed_to: string
  [key: string]: any // Flexible structure - AI determines what's relevant
}

interface ContextGenerationResult {
  context: TeamContext
  message_count: number
  messages_analyzed_from: string
  messages_analyzed_to: string
}

export class TeamContextGenerator {
  private genAI: GoogleGenerativeAI
  private model: any
  private supabase: any
  private modelName = 'gemini-2.0-flash-exp'

  constructor(apiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: this.modelName })
    this.supabase = createClient(supabaseUrl, supabaseKey)
  }

  /**
   * Build system prompt for context generation
   */
  private buildSystemPrompt(): string {
    return `You are building a comprehensive understanding of a family for Argus, an AI parenting assistant.

Your job is to analyze family messages and create/update a holistic context document that captures:
1. Family composition and dynamics (parents, projectren, relationships)
2. Current situations and focus areas (what's happening now)
3. Patterns observed (what works, what doesn't)
4. Communication style (how does this family communicate?)
5. Important information (medical, developmental, allergies, etc.)
6. Recent significant events

**Instructions:**
- Be comprehensive but concise
- Focus on actionable insights that help provide personalized advice
- Use flexible JSON structure - adapt based on what's relevant for this family
- Track both facts and patterns
- Note what strategies have been tried and their outcomes
- Capture communication tone and parent's concerns
- Exclude AI responses to avoid double-logging Q&A pairs

**Output Format:**
Return ONLY valid JSON. Structure should be flexible based on the family's needs. Example structure:

{
  "family_overview": {
    "parents": ["Sarah"],
    "projectren": [
      {"name": "Emma", "age": "3y 2m", "notes": "Eldest, spirited temperament"},
      {"name": "Jake", "age": "18m", "notes": "Just started walking"}
    ],
    "household": "Single parent, works full-time"
  },
  "current_focus": [
    {
      "topic": "Emma's preschool adjustment",
      "status": "improving",
      "details": "Started Sept 2025, initial separation anxiety resolved after 2 weeks"
    },
    {
      "topic": "Sleep challenges with Jake",
      "status": "ongoing",
      "details": "Waking 3-4x per night since learning to walk, parent exhausted"
    }
  ],
  "patterns": {
    "what_works": [
      "Visual schedules for Emma",
      "Early bedtimes prevent meltdowns",
      "Outdoor time improves behavior"
    ],
    "what_doesnt_work": [
      "Timeouts escalate Emma's emotions",
      "Rushed transitions cause resistance"
    ],
    "triggers": {
      "emma": ["hunger", "overtiredness", "sudden transitions"],
      "jake": ["teething", "missed naps"]
    }
  },
  "communication_style": {
    "tone": "Direct, appreciates practical advice",
    "concerns": ["development", "sleep", "behavior management"],
    "frequency": "Daily check-ins, detailed logging"
  },
  "important_info": [
    "Emma allergic to peanuts",
    "Jake has eczema",
    "Parent works from home 3 days/week"
  ],
  "recent_events": [
    {"date": "2025-01-14", "event": "Family trip disrupted routines"},
    {"date": "2025-01-10", "event": "Jake started walking independently"}
  ]
}

**Guidelines:**
- Adapt structure based on family's unique situation
- Include only relevant information
- Be specific about ages, dates, outcomes
- Capture parent's emotional state when relevant
- Note which project each pattern applies to
- Track evolution over time (what changed, what improved)

Now analyze the messages below and generate context:`
  }

  /**
   * Generate updated context from messages
   */
  async generateContext(
    familyId: string,
    existingContext: any = {}
  ): Promise<ContextGenerationResult | null> {
    try {
      // Get configuration from system_config
      const { data: config } = await this.supabase
        .from('system_config')
        .select('key, value')
        .in('key', ['team_context_message_limit', 'team_context_days_lookback'])

      const messageLimit = parseInt(config?.find((c: any) => c.key === 'team_context_message_limit')?.value || '200')
      const daysLookback = parseInt(config?.find((c: any) => c.key === 'team_context_days_lookback')?.value || '7')

      // Get messages using the database function that excludes AI responses
      const { data: messages, error: messagesError } = await this.supabase
        .rpc('get_messages_for_context', {
          p_team_account_id: familyId,
          p_limit: messageLimit,
          p_days_lookback: daysLookback
        })

      if (messagesError) {
        console.error(`[TeamContextGenerator] Failed to fetch messages for family ${familyId}:`, messagesError)
        return null
      }

      if (!messages || messages.length === 0) {
        console.log(`[TeamContextGenerator] No messages found for family ${familyId}`)
        return null
      }

      console.log(`[TeamContextGenerator] Analyzing ${messages.length} messages for family ${familyId}`)

      // Format messages for AI analysis
      const formattedMessages = messages
        .map((msg: Message) => {
          const sender = msg.is_from_me ? 'Parent' : msg.sender
          // Safely handle timestamps
          let timestamp = 'unknown-date'
          try {
            const date = new Date(msg.msg_timestamp)
            if (!isNaN(date.getTime())) {
              timestamp = date.toISOString().split('T')[0] // Just date
            }
          } catch (e) {
            console.warn(`[TeamContextGenerator] Invalid timestamp for message ${msg.id}: ${msg.msg_timestamp}`)
          }
          return `[${timestamp}] ${sender}: ${msg.content}`
        })
        .reverse() // Oldest to newest
        .join('\n')

      // Build prompt with existing context
      const existingContextStr = Object.keys(existingContext).length > 0
        ? `\n\nEXISTING CONTEXT (update/expand as needed):\n${JSON.stringify(existingContext, null, 2)}\n`
        : ''

      const prompt = `${this.buildSystemPrompt()}${existingContextStr}\n\nMESSAGES:\n${formattedMessages}\n\nGenerate updated context in JSON format:`

      // Generate context with AI
      const result = await this.model.generateContent(prompt)
      const response = await result.response
      const text = response.text()

      // Extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        console.error(`[TeamContextGenerator] Could not extract JSON from Gemini response for family ${familyId}:`, text.substring(0, 200))
        return null
      }

      console.log(`[TeamContextGenerator] Parsing AI response for family ${familyId}`)
      const generatedContext: TeamContext = JSON.parse(jsonMatch[0])
      console.log(`[TeamContextGenerator] Successfully generated context for family ${familyId}`)

      // Add metadata - use msg_timestamp field
      console.log(`[TeamContextGenerator] Processing timestamps for ${messages.length} messages`)

      const timestamps = messages
        .map((m: Message, idx: number) => {
          const time = new Date(m.msg_timestamp).getTime()
          if (isNaN(time)) {
            console.warn(`[TeamContextGenerator] Invalid timestamp at index ${idx}:`, m.msg_timestamp)
            return null
          }
          return time
        })
        .filter((t): t is number => t !== null)

      console.log(`[TeamContextGenerator] Valid timestamps: ${timestamps.length} out of ${messages.length}`)

      if (timestamps.length === 0) {
        console.error(`[TeamContextGenerator] No valid timestamps found in messages for family ${familyId}`)
        return null
      }

      const oldestTimestamp = new Date(Math.min(...timestamps)).toISOString()
      const newestTimestamp = new Date(Math.max(...timestamps)).toISOString()

      const contextWithMetadata: TeamContext = {
        ...generatedContext,
        last_updated: new Date().toISOString(),
        message_count: messages.length,
        messages_analyzed_from: oldestTimestamp,
        messages_analyzed_to: newestTimestamp
      }

      return {
        context: contextWithMetadata,
        message_count: messages.length,
        messages_analyzed_from: oldestTimestamp,
        messages_analyzed_to: newestTimestamp
      }

    } catch (err) {
      console.error('Error generating family context:', err, 'Family ID:', familyId)
      return null
    }
  }

  /**
   * Update family context in database
   */
  async updateTeamContext(
    familyId: string,
    context: TeamContext,
    snapshotReason: string = 'hourly_update'
  ): Promise<void> {
    try {
      // Update team_accounts table with new context
      const { error: updateError } = await this.supabase
        .from('team_accounts')
        .update({
          team_context: context,
          context_last_updated: new Date().toISOString(),
          context_message_count: context.message_count
        })
        .eq('id', familyId)

      if (updateError) {
        console.error('Failed to update family context:', updateError, 'Family ID:', familyId)
        return
      }

      // Create snapshot in history table
      const { error: snapshotError } = await this.supabase
        .from('team_context_snapshots')
        .insert({
          team_account_id: familyId,
          context_data: context,
          snapshot_reason: snapshotReason,
          message_count: context.message_count,
          messages_analyzed_from: context.messages_analyzed_from,
          messages_analyzed_to: context.messages_analyzed_to,
          created_at: new Date().toISOString()
        })

      if (snapshotError) {
        console.error('Failed to create context snapshot:', snapshotError, 'Family ID:', familyId)
      } else {
        console.log(`Updated context for family ${familyId} - ${context.message_count} messages analyzed`)
      }

    } catch (err) {
      console.error('Error updating family context in database:', err, 'Family ID:', familyId)
    }
  }

  /**
   * Generate and store context - convenience method
   */
  async generateAndStore(
    familyId: string,
    snapshotReason: string = 'hourly_update'
  ): Promise<boolean> {
    try {
      console.log(`[TeamContextGenerator] Starting generateAndStore for family ${familyId}`)

      // Get existing context
      const { data: family, error: fetchError } = await this.supabase
        .from('team_accounts')
        .select('team_context')
        .eq('id', familyId)
        .single()

      if (fetchError) {
        console.error(`[TeamContextGenerator] Failed to fetch existing context for family ${familyId}:`, fetchError)
        return false
      }

      const existingContext = family?.team_context || {}
      console.log(`[TeamContextGenerator] Retrieved existing context for family ${familyId}, keys: ${Object.keys(existingContext).length}`)

      // Generate new context
      console.log(`[TeamContextGenerator] Calling generateContext for family ${familyId}`)
      const result = await this.generateContext(familyId, existingContext)

      if (!result) {
        console.error(`[TeamContextGenerator] generateContext returned null for family ${familyId}`)
        return false
      }

      console.log(`[TeamContextGenerator] Context generated successfully for family ${familyId}, storing in database...`)

      // Store in database
      await this.updateTeamContext(familyId, result.context, snapshotReason)

      console.log(`[TeamContextGenerator] Successfully stored context for family ${familyId}`)
      return true
    } catch (err) {
      console.error(`[TeamContextGenerator] Exception in generateAndStore for family ${familyId}:`, err)
      return false
    }
  }

  /**
   * Get active families that need context updates
   */
  async getActiveFamilies(hoursLookback: number = 48): Promise<Array<{
    team_account_id: string
    message_count: number
    last_message_at: string
  }>> {
    try {
      const { data, error } = await this.supabase
        .rpc('get_active_families', { hours_lookback: hoursLookback })

      if (error) {
        console.error('[TeamContextGenerator] Failed to get active families:', error)
        throw new Error(`RPC call failed: ${error.message}`)
      }

      console.log(`[TeamContextGenerator] Found ${data?.length || 0} active families`)
      return data || []
    } catch (err) {
      console.error('[TeamContextGenerator] Error getting active families:', err)
      throw err // Don't swallow the error!
    }
  }

  /**
   * Check if feature is enabled
   */
  async isContextFeatureEnabled(): Promise<boolean> {
    try {
      const { data } = await this.supabase
        .from('system_config')
        .select('value')
        .eq('key', 'feature_team_context_enabled')
        .single()

      return data?.value === 'true'
    } catch {
      return false
    }
  }
}
