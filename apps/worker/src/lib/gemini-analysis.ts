import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'

interface MessageTag {
  tag_name: string
  description: string
  category_key: string
  examples: string[]
}

interface AnalysisResult {
  tags: string[]
  new_tags?: Array<{
    tag_name: string
    description: string
    category_key: string
    examples: string[]
  }>
  sentiment: {
    label: 'positive' | 'negative' | 'neutral' | 'concerned' | 'proud' | 'mixed'
    score: number
    context?: string
  } | null
  confidence: number
  metadata?: {
    developmental_significance?: 'high' | 'medium' | 'low'
    requires_followup?: boolean
    involves_other_people?: boolean
    location_context?: string
  }
}

export class GeminiAnalysisService {
  private genAI: GoogleGenerativeAI
  private model: any
  private supabase: any
  private tags: MessageTag[] = []
  private modelName = 'gemini-2.0-flash-exp'

  constructor(apiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: this.modelName })
    this.supabase = createClient(supabaseUrl, supabaseKey)
  }

  /**
   * Load canonical tags from database on service startup
   */
  async loadTags(): Promise<void> {
    try {
      const { data, error } = await this.supabase
        .from('tags_with_categories')
        .select('tag_name, description, category_key, examples')

      if (error) {
        console.error('Failed to load message tags from database:', error)
        // Continue with empty tags - service will still work but less consistent
        this.tags = []
        return
      }

      this.tags = data || []
      console.log(`Loaded ${this.tags.length} message tags for analysis`)
    } catch (err) {
      console.error('Error loading message tags:', err)
      this.tags = []
    }
  }

  /**
   * Build system prompt with tag taxonomy and few-shot examples
   */
  private buildSystemPrompt(): string {
    // Group tags by category for better organization
    const tagsByCategory = this.tags.reduce((acc, tag) => {
      if (!acc[tag.category_key]) {
        acc[tag.category_key] = []
      }
      acc[tag.category_key].push(tag)
      return acc
    }, {} as Record<string, MessageTag[]>)

    const tagList = Object.entries(tagsByCategory)
      .map(([category, tags]) => {
        const categoryTags = tags
          .map(tag => `  - ${tag.tag_name}: ${tag.description}`)
          .join('\n')
        return `\n${category.toUpperCase().replace(/_/g, ' ')}:\n${categoryTags}`
      })
      .join('\n')

    return `You are a message classifier for a parenting app called Argus. Your job is to analyze WhatsApp messages between family members about their projectren and tag them with rich, multi-dimensional classifications.

**Available Tags (organized by category):**
${tagList}

**Fixed Categories (CANNOT create new categories):**
- developmental_stage: Milestones, learning, skills
- health_wellness: Physical health, sleep, eating, medical
- emotional_state: Emotional experiences and states
- behavior_pattern: Behavioral patterns and changes
- activity: Play, learning, social, recreational
- content_type: Message/media type
- communication_intent: Purpose of communication
- context: Location and timing

**Instructions:**
1. Read the message carefully - it may be text, or contain image/audio/video descriptions
2. Select ALL applicable tags from the existing tags above
3. If NO existing tag fits well, you MAY create a NEW tag within one of the 8 categories
4. Use 3-8 tags per message to capture full context
5. Determine sentiment with nuanced labels: positive, negative, neutral, concerned, proud, or mixed
6. Add metadata about developmental significance and follow-up needs
7. Return ONLY valid JSON in this exact format:

{
  "tags": ["existing_tag1", "existing_tag2", "new_tag_name"],
  "new_tags": [
    {
      "tag_name": "new_tag_name",
      "description": "Brief description of what this tag means",
      "category_key": "developmental_stage",
      "examples": ["example phrase 1", "example phrase 2"]
    }
  ],
  "sentiment": {
    "label": "positive",
    "score": 0.85,
    "context": "celebration of milestone"
  },
  "confidence": 0.92,
  "metadata": {
    "developmental_significance": "high",
    "requires_followup": false,
    "involves_other_people": true,
    "location_context": "nursery"
  }
}

**Guidelines for Creating New Tags:**
- Only create a new tag if existing tags don't capture the message well
- New tag names should be lowercase with underscores (e.g., "first_day_school")
- Keep descriptions clear and concise
- MUST assign to one of the 8 fixed categories using category_key
- Provide 2-3 example phrases that would trigger this tag
- If you create a new tag, include it in the "tags" array AND define it in "new_tags" array

**Tag Selection Strategy:**
- ALWAYS include content_type tags (photo, video, observation, question, etc.)
- ALWAYS include communication_intent tags (sharing_moment, seeking_advice, celebration, etc.)
- Include activity tags when activities are mentioned
- Include emotional_state tags when emotions are expressed or observed
- Include health_wellness tags for sleep, eating, medical issues
- Include developmental_stage tags for learning, milestones, skills
- Include behavior_pattern tags for notable behaviors
- Include context tags (nursery, home, outing, etc.)

**Sentiment Guidelines:**
- "positive" - Joy, celebration, happiness
- "negative" - Distress, sadness, frustration
- "concerned" - Worry or concern (even if expressed calmly)
- "proud" - Pride in achievement
- "mixed" - Complex emotions (e.g., proud but worried)
- "neutral" - Purely informational
- Set to null only for very brief acknowledgments like "ok" or "thanks"

**Metadata Guidelines:**
- developmental_significance: "high" for firsts/milestones, "medium" for notable progress, "low" for routine
- requires_followup: true if expressing concern, asking for advice, or noting problems
- involves_other_people: true if mentions other projectren, teachers, family members
- location_context: where the event occurred (nursery, home, park, etc.)

**Few-Shot Examples:**

Message: "Emma just said her first word! She said 'mama' 🥰"
Response: {"tags": ["milestone", "language", "happy", "sharing_moment", "celebration", "achievement", "observation"], "sentiment": {"label": "proud", "score": 0.95, "context": "first word milestone"}, "confidence": 0.98, "metadata": {"developmental_significance": "high", "requires_followup": false, "involves_other_people": false}}

Message: "Doctor appointment tomorrow at 3pm for vaccination"
Response: {"tags": ["medical", "vaccination", "planning", "reminder", "update"], "sentiment": null, "confidence": 0.95, "metadata": {"developmental_significance": "medium", "requires_followup": false}}

Message: "He's been crying all night, I'm so worried. Should I call the doctor?"
Response: {"tags": ["sleep_disruption", "upset", "worried", "question", "seeking_advice", "medical", "concern", "sleep"], "sentiment": {"label": "concerned", "score": 0.8, "context": "worried parent seeking guidance"}, "confidence": 0.88, "metadata": {"developmental_significance": "medium", "requires_followup": true, "involves_other_people": false}}

Message: "Had a great playdate at the park today! She shared her toys with everyone 😊"
Response: {"tags": ["social", "social_skill", "outdoor", "playing", "happy", "sharing_moment", "achievement", "observation", "outing"], "sentiment": {"label": "positive", "score": 0.9, "context": "celebrating social development"}, "confidence": 0.92, "metadata": {"developmental_significance": "medium", "requires_followup": false, "involves_other_people": true, "location_context": "park"}}

Message: "Aurora woke up about an hour ago and was difficult to get back to sleep. Kind of insecure wanted holding and carrying and walking around for a bit. Mama is in London and so she wanted the comfort of presence."
Response: {"tags": ["sleep_disruption", "clingy", "attachment_seeking", "separation_anxiety", "upset", "worried", "observation", "sleep", "concern", "home"], "sentiment": {"label": "concerned", "score": 0.6, "context": "separation anxiety affecting sleep"}, "confidence": 0.85, "metadata": {"developmental_significance": "medium", "requires_followup": false, "involves_other_people": true, "location_context": "home"}}

Message: "[AI Description: A group of young projectren are sitting on a grey mat outdoors, observing a reddish-brown snake held by an adult. The projectren are looking intently at the snake with expressions of curiosity.]"
Response: {"tags": ["photo", "educational", "outdoor", "exploration", "social", "learning", "nursery", "observation", "sharing_moment", "professional_update"], "sentiment": {"label": "positive", "score": 0.75, "context": "educational nature experience"}, "confidence": 0.88, "metadata": {"developmental_significance": "medium", "requires_followup": false, "involves_other_people": true, "location_context": "nursery"}}

Message: "What time can you pick him up from daycare?"
Response: {"tags": ["planning", "question", "update", "nursery", "routine"], "sentiment": null, "confidence": 0.95, "metadata": {"developmental_significance": "low", "requires_followup": false}}

**IMPORTANT for Images/Videos/Audio:**
- When analyzing content that starts with "[AI Description:" or "[AI Text:" or "[AI:", this is AI-generated description of media content
- Apply ALL relevant tags based on what's shown/described in the media
- Always include the appropriate content_type tag: "photo", "video", or "voice_note"
- Consider both what the media shows AND why it was shared

Now analyze the following message:`
  }

  /**
   * Create new tags in the database that were suggested by AI
   */
  private async createNewTags(newTags: Array<{
    tag_name: string
    description: string
    category_key: string
    examples: string[]
  }>): Promise<string[]> {
    const createdTagNames: string[] = []

    for (const newTag of newTags) {
      try {
        console.log('Creating new AI-generated tag:', newTag.tag_name, 'in category:', newTag.category_key)

        const { data, error } = await this.supabase.rpc('upsert_tag', {
          p_tag_name: newTag.tag_name,
          p_description: newTag.description,
          p_category_key: newTag.category_key,
          p_examples: newTag.examples
        })

        if (error) {
          console.error('Failed to create new tag:', newTag.tag_name, error)
        } else {
          console.log('Successfully created new tag:', newTag.tag_name)
          createdTagNames.push(newTag.tag_name)
        }
      } catch (err) {
        console.error('Error creating new tag:', newTag.tag_name, err)
      }
    }

    // Reload tags to include the newly created ones
    if (createdTagNames.length > 0) {
      await this.loadTags()
    }

    return createdTagNames
  }

  /**
   * Analyze a message using Gemini API
   */
  async analyzeMessage(messageContent: string): Promise<AnalysisResult | null> {
    if (!messageContent?.trim()) {
      return null
    }

    // If tags haven't been loaded yet, load them
    if (this.tags.length === 0) {
      await this.loadTags()
    }

    try {
      const prompt = `${this.buildSystemPrompt()}\n\nMessage: "${messageContent}"`

      const result = await this.model.generateContent(prompt)
      const response = await result.response
      const text = response.text()

      // Extract JSON from response (sometimes wrapped in markdown code blocks)
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        console.warn('Could not extract JSON from Gemini response:', text)
        return null
      }

      const analysis: AnalysisResult = JSON.parse(jsonMatch[0])

      // Handle new tag creation
      if (analysis.new_tags && analysis.new_tags.length > 0) {
        console.log('Gemini suggested new tags:', analysis.new_tags.map(t => t.tag_name).join(', '))
        await this.createNewTags(analysis.new_tags)
      }

      // Validate tags against known tags (now includes newly created ones)
      const validTags = analysis.tags.filter(tag =>
        this.tags.some(t => t.tag_name === tag)
      )

      const invalidTags = analysis.tags.filter(tag =>
        !this.tags.some(t => t.tag_name === tag)
      )

      if (invalidTags.length > 0) {
        console.warn('Gemini returned invalid tags that could not be created:', invalidTags)
      }

      return {
        ...analysis,
        tags: validTags
      }

    } catch (err) {
      console.error('Error analyzing message with Gemini:', err, 'Message:', messageContent)
      return null
    }
  }

  /**
   * Store analysis results in database
   */
  async storeAnalysis(
    messageId: string,
    userId: string,
    teamAccountId: string | null,
    analysis: AnalysisResult
  ): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('message_analysis')
        .insert({
          message_id: messageId,
          user_id: userId,
          team_account_id: teamAccountId,
          classification: analysis.tags.length > 0 ? analysis.tags : null,
          sentiment: analysis.sentiment,
          confidence_score: analysis.confidence,
          llm_model: this.modelName,
          metadata: analysis.metadata || null,
          analyzed_at: new Date().toISOString()
        })

      if (error) {
        console.error('Failed to store message analysis:', error, 'Message ID:', messageId)
      } else {
        console.log('Stored message analysis for message:', messageId, 'Tags:', analysis.tags, 'Metadata:', analysis.metadata)
      }
    } catch (err) {
      console.error('Error storing message analysis:', err, 'Message ID:', messageId)
    }
  }

  /**
   * Analyze and store in one call - convenience method
   */
  async analyzeAndStore(
    messageId: string,
    messageContent: string,
    userId: string,
    teamAccountId: string | null
  ): Promise<void> {
    const analysis = await this.analyzeMessage(messageContent)

    if (analysis) {
      await this.storeAnalysis(messageId, userId, teamAccountId, analysis)
    }
  }
}
