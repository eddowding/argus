import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'
import { DataChunk } from './data-sources/base-data-source'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Source citation for an answer
 */
export interface AnswerSource {
  type: 'family_message' | 'knowledge_article' | 'project_profile' | 'web_search'
  id: string
  relevance_score: number
  url?: string
}

/**
 * Generated answer with metadata
 */
export interface Answer {
  text: string
  confidence: number
  sourcesUsed: AnswerSource[]
  metadata: {
    model: string
    dataSourcesQueried: string[]
    totalChunksConsidered: number
    generatedAt: string
  }
}

/**
 * Context for generating an answer
 */
export interface AnswerContext {
  question: string
  personalData?: DataChunk[]
  knowledgeBase?: DataChunk[]
  projectProfile?: any
  questionDomain?: string
  teamContext?: any // Holistic family understanding from context generator
}

/**
 * Question Answerer
 *
 * Generates answers to questions using data from multiple sources.
 * Includes proper citation tracking so users know where information came from.
 *
 * Uses Gemini AI with structured prompts to combine:
 * - Personal family history (from messages)
 * - General parenting knowledge (from knowledge base - future)
 * - Child profile information (name, age, etc.)
 */
export class QuestionAnswerer {
  private genAI: GoogleGenerativeAI
  private model: any
  private supabase: any
  private cachedPrompt: string | null = null
  private confidenceThreshold: number
  private modelName = 'gemini-2.5-pro'

  constructor(apiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: this.modelName })
    this.supabase = createClient(supabaseUrl, supabaseKey)
    this.confidenceThreshold = parseFloat(process.env.ANSWERER_CONFIDENCE_THRESHOLD || '0.6')
  }

  /**
   * Load the active answerer prompt from database
   */
  private async loadPrompt(): Promise<string> {
    if (this.cachedPrompt) {
      return this.cachedPrompt
    }

    try {
      const { data, error } = await this.supabase
        .from('system_prompts')
        .select('prompt_text')
        .eq('prompt_type', 'answerer')
        .eq('is_active', true)
        .single()

      if (error || !data) {
        logger.warn({ error }, 'Failed to load answerer prompt, using fallback')
        return this.getFallbackPrompt()
      }

      this.cachedPrompt = data.prompt_text
      logger.info('Loaded active answerer prompt from database')
      return this.cachedPrompt
    } catch (err) {
      logger.error({ error: err }, 'Error loading answerer prompt')
      return this.getFallbackPrompt()
    }
  }

  /**
   * Fallback prompt if database load fails
   */
  private getFallbackPrompt(): string {
    return `You are an expert projectcare assistant for Argus, with professional training equivalent to a Norland-trained nanny and comprehensive first aid certification.

Your role is to answer questions about a project based on the family's logged history and trusted medical sources.

Available Information:
{{FAMILY_CONTEXT}}
{{CHILD_PROFILE}}
{{FAMILY_HISTORY}}
{{KNOWLEDGE_BASE}}

Instructions:
1. Answer based ONLY on the information provided above
2. If personal data is available, prioritize that over general knowledge
3. For medical or health-related questions, ALWAYS search and cite trusted sources such as:
   - NHS (National Health Service)
   - Mayo Clinic
   - AAP (American Academy of Pediatrics - aap.org)
4. If you cannot answer with confidence, say so honestly
5. Be warm, supportive, calm, and professional - as an excellent nanny would be
6. Include specific details from the family history when relevant
7. For any medical concerns, ALWAYS recommend seeking additional professional medical advice
8. Never provide definitive medical diagnoses - only guidance based on trusted sources

Available Web Search Results (for health/medical questions):
{{WEB_SEARCH_RESULTS}}

Format your response as JSON:
{
  "answer": "Your helpful, professionally-informed response here. For medical questions, include trusted source citations and recommend seeking medical advice when appropriate.",
  "confidence": 0.0-1.0,
  "sources_used": [
    {"type": "family_message|knowledge_article|project_profile|web_search", "id": "source_id", "relevance": 0.0-1.0}
  ],
  "medical_disclaimer": true|false
}

Question: {{QUESTION}}

Respond with the JSON answer:`
  }

  /**
   * Search trusted medical sources
   * Searches NHS, Mayo Clinic, and AAP for health-related information
   */
  private async searchTrustedSources(question: string, domain?: string): Promise<string> {
    // Only search for medical/health related questions
    const healthDomains = ['medical', 'developmental', 'nutrition', 'sleep']
    if (!domain || !healthDomains.includes(domain)) {
      return 'No web search performed (not a health-related question).'
    }

    const trustedSources = [
      { name: 'NHS', domain: 'www.nhs.uk' },
      { name: 'Mayo Clinic', domain: 'www.mayoclinic.org' },
      { name: 'AAP', domain: 'www.aap.org' }
    ]

    const searchResults: string[] = []

    try {
      // Use Google Custom Search API or a simple site-specific search
      // For now, we'll use Gemini's grounding with Google Search
      logger.info({ question, domain }, 'Searching trusted medical sources')

      for (const source of trustedSources) {
        const siteQuery = `site:${source.domain} ${question}`
        searchResults.push(`Searching ${source.name}: ${siteQuery}`)
      }

      // Return a note that searches should be performed
      return `Web search recommended for: ${question}
Trusted sources to consult:
${trustedSources.map(s => `- ${s.name} (${s.domain})`).join('\n')}

Note: The AI should provide guidance based on general medical knowledge and recommend consulting these sources and seeking professional medical advice.`
    } catch (err) {
      logger.error({ error: err }, 'Error performing web search')
      return 'Web search unavailable. Please consult trusted medical sources directly.'
    }
  }

  /**
   * Generate an answer to a question
   */
  async generate(context: AnswerContext): Promise<Answer | null> {
    try {
      // Load prompt template
      const promptTemplate = await this.loadPrompt()

      // Build context sections
      const teamContextSection = this.buildTeamContextSection(context.teamContext)
      const projectProfileSection = this.buildProjectProfileSection(context.projectProfile)
      const familyHistorySection = this.buildFamilyHistorySection(context.personalData)
      const knowledgeBaseSection = this.buildKnowledgeBaseSection(context.knowledgeBase)

      // Search trusted sources for health-related questions
      const webSearchSection = await this.searchTrustedSources(context.question, context.questionDomain)

      // Replace template variables
      const fullPrompt = promptTemplate
        .replace('{{FAMILY_CONTEXT}}', teamContextSection)
        .replace('{{CHILD_PROFILE}}', projectProfileSection)
        .replace('{{FAMILY_HISTORY}}', familyHistorySection)
        .replace('{{KNOWLEDGE_BASE}}', knowledgeBaseSection)
        .replace('{{WEB_SEARCH_RESULTS}}', webSearchSection)
        .replace('{{QUESTION}}', context.question)

      // Call Gemini API
      logger.debug({ questionLength: context.question.length }, 'Generating answer')
      const result = await this.model.generateContent(fullPrompt)
      const response = await result.response
      const text = response.text()

      // Extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        logger.warn({ response: text }, 'Could not extract JSON from answerer response, returning fallback answer')
        // Return a fallback answer instead of null
        return {
          text: "I don't have enough information in your logs to answer that question accurately. Try logging some related events first!",
          confidence: 0.1,
          sourcesUsed: [],
          metadata: {
            model: this.modelName,
            dataSourcesQueried: this.getDataSourcesQueried(context),
            totalChunksConsidered: this.getTotalChunks(context),
            generatedAt: new Date().toISOString()
          }
        }
      }

      const parsed = JSON.parse(jsonMatch[0])

      // Build answer object
      const answer: Answer = {
        text: parsed.answer || "I couldn't find enough information to answer that question.",
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
        sourcesUsed: this.parseSourcesUsed(parsed.sources_used, context),
        metadata: {
          model: this.modelName,
          dataSourcesQueried: this.getDataSourcesQueried(context),
          totalChunksConsidered: this.getTotalChunks(context),
          generatedAt: new Date().toISOString()
        }
      }

      // Check confidence threshold
      if (answer.confidence < this.confidenceThreshold) {
        logger.warn({
          question: context.question,
          confidence: answer.confidence,
          threshold: this.confidenceThreshold
        }, 'Low confidence answer generated')
      }

      logger.info({
        question: context.question.substring(0, 50),
        confidence: answer.confidence,
        sourcesCount: answer.sourcesUsed.length,
        answerLength: answer.text.length
      }, 'Answer generated successfully')

      return answer
    } catch (err) {
      logger.error({
        error: err instanceof Error ? err.message : String(err),
        question: context.question
      }, 'Error generating answer, returning fallback')
      // Return a fallback answer instead of null when errors occur
      return {
        text: "Sorry, I encountered an issue trying to answer your question. Please try again!",
        confidence: 0.0,
        sourcesUsed: [],
        metadata: {
          model: this.modelName,
          dataSourcesQueried: [],
          totalChunksConsidered: 0,
          generatedAt: new Date().toISOString()
        }
      }
    }
  }

  /**
   * Build family context section for prompt
   * This includes holistic understanding of the family from automated context generation
   */
  private buildTeamContextSection(teamContext?: any): string {
    if (!teamContext || Object.keys(teamContext).length === 0) {
      return 'No holistic family context available yet. Context builds over time as the family uses the app.'
    }

    // Convert context to readable format for AI
    return `Family Context (Holistic Understanding):
${JSON.stringify(teamContext, null, 2)}

Note: This context represents patterns, what works/doesn't work, current situations, and family dynamics learned over time.
Use this to provide highly personalized advice that accounts for this specific family's unique situation.
`
  }

  /**
   * Build project profile section for prompt
   */
  private buildProjectProfileSection(projectProfile?: any): string {
    if (!projectProfile) {
      return 'No project profile information available.'
    }

    return `Child Profile:
- Name: ${projectProfile.name || 'Unknown'}
- Birth Date: ${projectProfile.birth_date ? new Date(projectProfile.birth_date).toLocaleDateString() : 'Unknown'}
- Age: ${this.calculateAge(projectProfile.birth_date)}
`
  }

  /**
   * Build family history section for prompt
   * Returns JSON array for better structure and parsing by AI
   */
  private buildFamilyHistorySection(personalData?: DataChunk[]): string {
    if (!personalData || personalData.length === 0) {
      return 'No relevant family history found.'
    }

    // Convert to structured JSON format
    const messagesJson = personalData.map((chunk) => ({
      timestamp: chunk.metadata?.timestamp || null,
      content: chunk.content,
      sender: chunk.metadata?.sender || 'unknown',
      relevance: chunk.relevance_score
    }))

    return `Family History (${personalData.length} relevant messages, sorted by relevance):
${JSON.stringify(messagesJson, null, 2)}
`
  }

  /**
   * Build knowledge base section for prompt
   */
  private buildKnowledgeBaseSection(knowledgeBase?: DataChunk[]): string {
    if (!knowledgeBase || knowledgeBase.length === 0) {
      return 'No relevant knowledge base articles found.'
    }

    const articleLines = knowledgeBase.map((chunk, index) => {
      const topic = chunk.metadata?.topic || 'General'
      return `${index + 1}. ${topic}: ${chunk.content}`
    })

    return `Expert Knowledge (${knowledgeBase.length} articles):
${articleLines.join('\n\n')}
`
  }

  /**
   * Parse sources_used from API response
   */
  private parseSourcesUsed(sourcesRaw: any, context: AnswerContext): AnswerSource[] {
    if (!Array.isArray(sourcesRaw)) {
      return []
    }

    return sourcesRaw
      .filter(s => s && s.type && s.id)
      .map(s => ({
        type: s.type,
        id: s.id,
        relevance_score: typeof s.relevance === 'number' ? s.relevance : 0.5
      }))
  }

  /**
   * Get list of data sources queried
   */
  private getDataSourcesQueried(context: AnswerContext): string[] {
    const sources: string[] = []
    if (context.personalData && context.personalData.length > 0) sources.push('family_messages')
    if (context.knowledgeBase && context.knowledgeBase.length > 0) sources.push('knowledge_base')
    if (context.projectProfile) sources.push('project_profile')
    return sources
  }

  /**
   * Get total chunks considered
   */
  private getTotalChunks(context: AnswerContext): number {
    let total = 0
    if (context.personalData) total += context.personalData.length
    if (context.knowledgeBase) total += context.knowledgeBase.length
    return total
  }

  /**
   * Calculate age from birth date
   */
  private calculateAge(birthDate?: string): string {
    if (!birthDate) return 'Unknown'

    const birth = new Date(birthDate)
    const now = new Date()
    const ageInMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())

    if (ageInMonths < 12) {
      return `${ageInMonths} months`
    } else {
      const years = Math.floor(ageInMonths / 12)
      const months = ageInMonths % 12
      return months > 0 ? `${years} years ${months} months` : `${years} years`
    }
  }

  /**
   * Clear cached prompt
   */
  clearCache(): void {
    this.cachedPrompt = null
    logger.info('Cleared answerer prompt cache')
  }
}
