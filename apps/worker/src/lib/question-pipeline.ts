import { MessageClassifier, QuestionClassification } from './message-classifier'
import { QuestionAnswerer, Answer } from './question-answerer'
import { DataSourceManager } from './data-sources/data-source-manager'
import { QueryContext } from './data-sources/base-data-source'
import { createClient } from '@supabase/supabase-js'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Family context for answering questions
 */
export interface TeamContext {
  teamAccountId: string
  projectId?: string
  projectProfile?: any
}

/**
 * Question Pipeline
 *
 * Orchestrates the entire question-answering workflow:
 * 1. Classify message (question vs log event)
 * 2. If question: Query relevant data sources
 * 3. Generate answer with citations
 *
 * This is the main entry point for the question answering system.
 */
export class QuestionPipeline {
  private classifier: MessageClassifier
  private answerer: QuestionAnswerer
  private dataSourceManager: DataSourceManager
  private supabase: any
  private featureEnabled: boolean = true

  constructor(
    geminiApiKey: string,
    supabaseUrl: string,
    supabaseServiceKey: string
  ) {
    this.classifier = new MessageClassifier(geminiApiKey, supabaseUrl, supabaseServiceKey)
    this.answerer = new QuestionAnswerer(geminiApiKey, supabaseUrl, supabaseServiceKey)
    this.dataSourceManager = new DataSourceManager()
    this.supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Check feature flag on initialization
    this.checkFeatureFlag().catch(err => {
      logger.warn({ error: err }, 'Failed to check feature flag, defaulting to enabled')
    })
  }

  /**
   * Check if question answering is enabled via feature flag
   */
  private async checkFeatureFlag(): Promise<void> {
    try {
      const { data, error } = await this.supabase
        .from('system_config')
        .select('value')
        .eq('key', 'feature_question_answering_enabled')
        .single()

      if (error) {
        logger.warn({
          error: error.message,
          errorCode: error.code,
          errorDetails: error.details
        }, 'Database error checking feature flag - defaulting to enabled')
        // Keep default value of true
        return
      }

      if (!data) {
        logger.warn('Feature flag row not found in system_config - defaulting to enabled')
        // Keep default value of true
        return
      }

      this.featureEnabled = data.value === 'true'
      logger.info({
        enabled: this.featureEnabled,
        rawValue: data.value,
        valueType: typeof data.value
      }, 'Question answering feature flag loaded successfully')
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : String(error)
      }, 'Unexpected error checking feature flag - defaulting to enabled')
    }
  }

  /**
   * Process a message through the question-answering pipeline
   *
   * @param onQuestionDetected - Optional callback invoked when message is classified as a question (before answer generation)
   * @returns Answer if message is a question, null if it's a log event
   */
  async process(
    messageId: string,
    messageContent: string,
    teamContext: TeamContext,
    onQuestionDetected?: () => void | Promise<void>
  ): Promise<Answer | null> {
    // Check feature flag
    if (!this.featureEnabled) {
      logger.warn({
        messageId,
        messageContent: messageContent.substring(0, 50)
      }, 'Question answering disabled via feature flag - returning null')
      return null
    }

    try {
      // Step 1: Classify the message
      logger.info({ messageId, messageContent: messageContent.substring(0, 50) }, 'Step 1: Classifying message')
      const classification = await this.classifier.classifyAndStore(
        messageId,
        messageContent
      )

      // If not a question, return null (will be treated as log event)
      if (!classification.isQuestion) {
        logger.info({
          messageId,
          classificationType: 'log_event',
          confidence: classification.confidence
        }, 'Message classified as log event')
        return null
      }

      logger.info({
        messageId,
        intent: classification.intent,
        domain: classification.domain,
        confidence: classification.confidence,
        requiresPersonalData: classification.requiresPersonalData,
        requiresExpertKnowledge: classification.requiresExpertKnowledge
      }, 'Message classified as question - proceeding to answer generation')

      // Notify caller that we detected a question (before expensive operations)
      if (onQuestionDetected) {
        await onQuestionDetected()
      }

      // Step 2: Query relevant data sources
      logger.info({ messageId, teamAccountId: teamContext.teamAccountId }, 'Step 2: Querying data sources')
      const dataSources = await this.queryDataSources(messageContent, classification, teamContext, messageId)

      logger.info({
        messageId,
        personalDataChunks: dataSources.personalData.length,
        knowledgeBaseChunks: dataSources.knowledgeBase.length
      }, 'Data sources queried successfully')

      // Step 2.5: Load family context document
      logger.info({ messageId, teamAccountId: teamContext.teamAccountId }, 'Step 2.5: Loading family context')
      const teamContextData = await this.loadTeamContext(teamContext.teamAccountId)

      if (teamContextData) {
        logger.info({
          messageId,
          contextLastUpdated: teamContextData.context_last_updated,
          contextMessageCount: teamContextData.context_message_count
        }, 'Family context loaded successfully')
      } else {
        logger.info({ messageId }, 'No family context available yet')
      }

      // Step 3: Generate answer
      logger.info({ messageId }, 'Step 3: Generating answer with AI')
      const answer = await this.answerer.generate({
        question: messageContent,
        personalData: dataSources.personalData,
        knowledgeBase: dataSources.knowledgeBase,
        projectProfile: teamContext.projectProfile,
        questionDomain: classification.domain || undefined,
        teamContext: teamContextData?.team_context || null
      })

      // Answer should never be null now (fallback answers returned instead)
      // But keep defensive check just in case
      if (!answer) {
        logger.error({ messageId }, 'Answer generation returned null unexpectedly, creating emergency fallback')
        return {
          text: "I'm having trouble answering that right now. Please try again!",
          confidence: 0.0,
          sourcesUsed: [],
          metadata: {
            model: 'fallback',
            dataSourcesQueried: [],
            totalChunksConsidered: 0,
            generatedAt: new Date().toISOString()
          }
        }
      }

      logger.info({
        messageId,
        confidence: answer.confidence,
        sourcesUsed: answer.sourcesUsed.length,
        answerLength: answer.text.length
      }, 'Answer generated successfully')

      return answer
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
        messageId,
        messageContent: messageContent.substring(0, 100),
        teamAccountId: teamContext.teamAccountId
      }, 'CRITICAL ERROR in question pipeline - returning null')
      return null
    }
  }

  /**
   * Load family context document
   */
  private async loadTeamContext(teamAccountId: string): Promise<any | null> {
    try {
      const { data, error } = await this.supabase
        .from('team_accounts')
        .select('team_context, context_last_updated, context_message_count')
        .eq('id', teamAccountId)
        .single()

      if (error) {
        logger.error({ error, teamAccountId }, 'Failed to load family context')
        return null
      }

      return data
    } catch (err) {
      logger.error({ error: err, teamAccountId }, 'Error loading family context')
      return null
    }
  }

  /**
   * Query relevant data sources based on classification
   */
  private async queryDataSources(
    question: string,
    classification: QuestionClassification,
    teamContext: TeamContext,
    currentMessageId?: string
  ) {
    // Build query context
    const queryContext: QueryContext = {
      question,
      teamAccountId: teamContext.teamAccountId,
      projectId: teamContext.projectId,
      currentMessageId, // Exclude current question from results
      intent: classification.intent || undefined,
      domain: classification.domain || undefined,
      requiresPersonalData: classification.requiresPersonalData,
      requiresExpertKnowledge: classification.requiresExpertKnowledge
    }

    // Query all relevant sources
    const results = await this.dataSourceManager.queryAll(queryContext)

    return {
      personalData: results.get('family_messages') || [],
      knowledgeBase: results.get('knowledge_base') || []
    }
  }

  /**
   * Get statistics about the pipeline
   */
  async getStatistics(teamAccountId: string, days: number = 7): Promise<any> {
    try {
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - days)

      // Get classification statistics
      const { data: classifications, error } = await this.supabase
        .from('message_classifications')
        .select('classification_type, question_intent, question_domain, confidence_score')
        .gte('classified_at', startDate.toISOString())
        .in('message_id',
          this.supabase
            .from('messages')
            .select('id')
            .eq('team_account_id', teamAccountId)
        )

      if (error) {
        logger.error({ error }, 'Failed to get statistics')
        return null
      }

      // Calculate statistics
      const total = classifications?.length || 0
      const questions = classifications?.filter(c => c.classification_type === 'question').length || 0
      const logEvents = total - questions

      const intentBreakdown = classifications
        ?.filter(c => c.question_intent)
        .reduce((acc, c) => {
          acc[c.question_intent] = (acc[c.question_intent] || 0) + 1
          return acc
        }, {} as Record<string, number>)

      const domainBreakdown = classifications
        ?.filter(c => c.question_domain)
        .reduce((acc, c) => {
          acc[c.question_domain] = (acc[c.question_domain] || 0) + 1
          return acc
        }, {} as Record<string, number>)

      const avgConfidence = classifications && classifications.length > 0
        ? classifications.reduce((sum, c) => sum + (c.confidence_score || 0), 0) / classifications.length
        : 0

      return {
        period_days: days,
        total_classified: total,
        questions,
        log_events: logEvents,
        question_percentage: total > 0 ? (questions / total * 100).toFixed(1) : 0,
        average_confidence: avgConfidence.toFixed(2),
        intent_breakdown: intentBreakdown,
        domain_breakdown: domainBreakdown
      }
    } catch (error) {
      logger.error({ error }, 'Error getting pipeline statistics')
      return null
    }
  }

  /**
   * Clear cached prompts (useful after updating prompts in database)
   */
  clearCache(): void {
    this.classifier.clearCache()
    this.answerer.clearCache()
    logger.info('Cleared all pipeline caches')
  }
}
