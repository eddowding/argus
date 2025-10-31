import { createClient } from '@supabase/supabase-js'
import { DataSource, DataChunk, QueryContext } from './base-data-source'
import { EmbeddingService } from '../embedding-service'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Family Messages Data Source
 *
 * Queries the family's message history to answer questions about their project.
 * Examples:
 * - "How many doses of ibuprofen this week?"
 * - "When was Emma's last cold?"
 * - "What did we log yesterday?"
 */
export class FamilyMessagesSource extends DataSource {
  name = 'family_messages'
  private supabase: any
  private embeddingService: EmbeddingService | null = null
  private maxMessages: number

  constructor() {
    super()
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    // Initialize embedding service if available
    if (process.env.GOOGLE_AI_API_KEY) {
      this.embeddingService = new EmbeddingService(process.env.GOOGLE_AI_API_KEY)
      logger.info('Embedding service initialized for semantic message search')
    } else {
      logger.warn('GOOGLE_AI_API_KEY not set - will fall back to keyword matching')
    }
    this.maxMessages = 150 // Increased from 50 - let AI do more filtering
  }

  /**
   * Family messages are always relevant for questions
   * With semantic search, we let the AI determine relevance from returned messages
   * rather than pre-filtering based on classification
   */
  isRelevant(context: QueryContext): boolean {
    // Always query personal data - semantic search handles relevance filtering
    return true
  }

  /**
   * Query family message history using vector semantic search when available,
   * falling back to keyword matching if embeddings not available
   */
  async query(context: QueryContext): Promise<DataChunk[]> {
    try {
      // Try vector search first if embedding service is available
      if (this.embeddingService) {
        return await this.vectorSearch(context)
      } else {
        // Fall back to keyword-based search
        return await this.keywordSearch(context)
      }
    } catch (err) {
      logger.error({ error: err }, 'Error querying family messages')
      return []
    }
  }

  /**
   * Vector-based semantic search using embeddings
   */
  private async vectorSearch(context: QueryContext): Promise<DataChunk[]> {
    try {
      // Generate embedding for the question
      const questionEmbedding = await this.embeddingService!.generateEmbedding(context.question)

      if (!questionEmbedding) {
        logger.warn('Failed to generate question embedding, falling back to keyword search')
        return await this.keywordSearch(context)
      }

      // Use the match_messages PostgreSQL function for vector similarity search
      const { data: messages, error } = await this.supabase.rpc('match_messages', {
        query_embedding: questionEmbedding,
        p_team_account_id: context.teamAccountId,
        p_match_threshold: 0.35, // Minimum similarity threshold (lowered to catch broader context)
        p_match_count: this.maxMessages,
        p_current_message_id: context.currentMessageId || null
      })

      if (error) {
        logger.error({ error }, 'Vector search failed, falling back to keyword search')
        return await this.keywordSearch(context)
      }

      if (!messages || messages.length === 0) {
        logger.info({ teamAccountId: context.teamAccountId }, 'No semantically similar messages found')
        return []
      }

      // Convert to data chunks - similarity score is already calculated by the function
      const chunks: DataChunk[] = messages.map((msg: any) => ({
        content: msg.content,
        source_type: 'family_message' as const,
        source_id: msg.id,
        relevance_score: msg.similarity, // Use cosine similarity as relevance
        metadata: {
          timestamp: msg.msg_timestamp, // Note: function returns msg_timestamp (timestamp is reserved word)
          sender: msg.sender,
          message_type: msg.message_type
        }
      }))

      logger.info({
        teamAccountId: context.teamAccountId,
        semanticMatches: chunks.length,
        avgSimilarity: chunks.reduce((sum, c) => sum + c.relevance_score, 0) / chunks.length,
        topSimilarity: chunks[0]?.relevance_score
      }, 'Vector semantic search completed successfully')

      return chunks
    } catch (err) {
      logger.error({ error: err }, 'Error in vector search, falling back to keyword search')
      return await this.keywordSearch(context)
    }
  }

  /**
   * Keyword-based search (fallback when embeddings not available)
   */
  private async keywordSearch(context: QueryContext): Promise<DataChunk[]> {
    try {
      // Detect if this is a "last X" temporal query
      const isLastQuery = this.isLastQuery(context.question)

      // Extract temporal context from question (if any)
      const timeFilter = isLastQuery ? null : this.extractTimeFilter(context.question)

      // Extract keywords for relevance scoring
      const keywords = this.extractKeywords(context.question, context.domain)

      // Build query
      let query = this.supabase
        .from('messages')
        .select(`
          id,
          content,
          timestamp,
          sender,
          message_type
        `)
        .eq('team_account_id', context.teamAccountId)
        .eq('is_ai_response', false)
        .not('content', 'is', null)
        .order('timestamp', { ascending: false })
        .limit(this.maxMessages)

      if (context.currentMessageId) {
        query = query.neq('id', context.currentMessageId)
      }

      if (timeFilter) {
        query = query.gte('timestamp', timeFilter.startDate.toISOString())
        if (timeFilter.endDate) {
          query = query.lte('timestamp', timeFilter.endDate.toISOString())
        }
      }

      if (context.projectId) {
        query = query.eq('project_id', context.projectId)
      }

      const { data: messages, error } = await query

      if (error) {
        logger.error({ error }, 'Failed to query family messages')
        return []
      }

      if (!messages || messages.length === 0) {
        logger.info({ teamAccountId: context.teamAccountId }, 'No messages found')
        return []
      }

      // Convert to data chunks with keyword-based relevance scoring
      const chunks: DataChunk[] = messages
        .map(msg => {
          const relevanceScore = this.calculateRelevance(msg, keywords, context.domain, isLastQuery)
          return {
            content: msg.content,
            source_type: 'family_message' as const,
            source_id: msg.id,
            relevance_score: relevanceScore,
            metadata: {
              timestamp: msg.timestamp,
              sender: msg.sender,
              message_type: msg.message_type
            }
          }
        })
        .filter(chunk => chunk.relevance_score > 0.1)
        .sort((a, b) => b.relevance_score - a.relevance_score)
        .slice(0, this.maxMessages)

      logger.info({
        teamAccountId: context.teamAccountId,
        keywordMatches: chunks.length,
        method: 'keyword_fallback'
      }, 'Keyword search completed')

      return chunks
    } catch (err) {
      logger.error({ error: err }, 'Error in keyword search')
      return []
    }
  }

  /**
   * Detect if question is asking for "last X" (e.g., "when was the last ibuprofen?")
   */
  private isLastQuery(question: string): boolean {
    const lowerQuestion = question.toLowerCase()

    // Patterns that indicate "last X" queries
    const lastPatterns = [
      /(?:when|what).*(?:was|were).*(?:last|most recent)/i,
      /(?:last|most recent)\s+\w+/i,
      /when.*last\s+time/i
    ]

    return lastPatterns.some(pattern => pattern.test(lowerQuestion))
  }

  /**
   * Extract time filter from question
   * Examples: "this week", "today", "last month", "yesterday"
   */
  private extractTimeFilter(question: string): { startDate: Date; endDate?: Date } | null {
    const lowerQuestion = question.toLowerCase()
    const now = new Date()

    // Today
    if (lowerQuestion.includes('today')) {
      const startOfDay = new Date(now)
      startOfDay.setHours(0, 0, 0, 0)
      return { startDate: startOfDay }
    }

    // Yesterday
    if (lowerQuestion.includes('yesterday')) {
      const yesterday = new Date(now)
      yesterday.setDate(yesterday.getDate() - 1)
      yesterday.setHours(0, 0, 0, 0)
      const endOfYesterday = new Date(yesterday)
      endOfYesterday.setHours(23, 59, 59, 999)
      return { startDate: yesterday, endDate: endOfYesterday }
    }

    // This week
    if (lowerQuestion.includes('this week')) {
      const startOfWeek = new Date(now)
      const dayOfWeek = startOfWeek.getDay()
      const diff = startOfWeek.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1) // Monday
      startOfWeek.setDate(diff)
      startOfWeek.setHours(0, 0, 0, 0)
      return { startDate: startOfWeek }
    }

    // Last week
    if (lowerQuestion.includes('last week')) {
      const startOfLastWeek = new Date(now)
      const dayOfWeek = startOfLastWeek.getDay()
      const diff = startOfLastWeek.getDate() - dayOfWeek - 6 // Previous Monday
      startOfLastWeek.setDate(diff)
      startOfLastWeek.setHours(0, 0, 0, 0)
      const endOfLastWeek = new Date(startOfLastWeek)
      endOfLastWeek.setDate(endOfLastWeek.getDate() + 6)
      endOfLastWeek.setHours(23, 59, 59, 999)
      return { startDate: startOfLastWeek, endDate: endOfLastWeek }
    }

    // This month
    if (lowerQuestion.includes('this month')) {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      return { startDate: startOfMonth }
    }

    // Last N days
    const daysMatch = lowerQuestion.match(/(?:last|past)\s+(\d+)\s+days?/)
    if (daysMatch) {
      const days = parseInt(daysMatch[1], 10)
      const startDate = new Date(now)
      startDate.setDate(startDate.getDate() - days)
      startDate.setHours(0, 0, 0, 0)
      return { startDate }
    }

    return null
  }

  /**
   * Extract keywords from question for relevance scoring
   */
  private extractKeywords(question: string, domain?: string): string[] {
    const lowerQuestion = question.toLowerCase()
    const keywords: string[] = []

    // Domain-specific keywords
    const domainKeywords: Record<string, string[]> = {
      medical: ['fever', 'temperature', 'medicine', 'medication', 'doctor', 'sick', 'ill', 'cough', 'cold', 'dose', 'ibuprofen', 'calpol', 'paracetamol', 'symptom'],
      developmental: ['milestone', 'first', 'word', 'step', 'crawl', 'walk', 'talk', 'say', 'said', 'development'],
      behavioral: ['tantrum', 'cry', 'upset', 'angry', 'happy', 'mood', 'behavior', 'behaviour'],
      nutrition: ['eat', 'food', 'meal', 'breakfast', 'lunch', 'dinner', 'snack', 'milk', 'bottle', 'feed'],
      sleep: ['sleep', 'nap', 'bedtime', 'wake', 'night', 'tired']
    }

    // Add domain-specific keywords
    if (domain && domainKeywords[domain]) {
      keywords.push(...domainKeywords[domain].filter(kw => lowerQuestion.includes(kw)))
    }

    // Extract quoted phrases
    const quotedMatches = question.match(/"([^"]+)"/g)
    if (quotedMatches) {
      keywords.push(...quotedMatches.map(q => q.replace(/"/g, '').toLowerCase()))
    }

    // Extract capitalized words (likely names or important terms)
    const capitalizedWords = question.match(/\b[A-Z][a-z]+\b/g)
    if (capitalizedWords) {
      keywords.push(...capitalizedWords.map(w => w.toLowerCase()))
    }

    return [...new Set(keywords)] // Remove duplicates
  }

  /**
   * Calculate relevance score for a message
   * Simplified: keywords matter most, recency is secondary
   */
  private calculateRelevance(
    message: any,
    keywords: string[],
    domain?: string,
    isLastQuery?: boolean
  ): number {
    let score = 0.2 // Base score

    const content = message.content?.toLowerCase() || ''

    // Keyword matching (0.0 - 0.7) - primary relevance signal
    if (keywords.length > 0) {
      const matchedKeywords = keywords.filter(kw => content.includes(kw))
      const keywordRatio = matchedKeywords.length / keywords.length
      score += keywordRatio * 0.7
    }

    // Recency boost (0.0 - 0.2) - secondary signal
    const messageDate = new Date(message.timestamp)
    const daysSince = (Date.now() - messageDate.getTime()) / (1000 * 60 * 60 * 24)
    if (daysSince < 7) {
      score += 0.2 * (1 - daysSince / 7)
    } else if (daysSince < 30) {
      score += 0.1 * (1 - daysSince / 30)
    }

    return Math.min(score, 1.0) // Cap at 1.0
  }
}
