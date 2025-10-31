import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'
import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Question Classification Result
 */
export interface QuestionClassification {
  isQuestion: boolean
  intent: 'factual_recall' | 'general_knowledge' | 'advice_seeking' | 'comparison' | null
  domain: 'medical' | 'developmental' | 'behavioral' | 'nutrition' | 'sleep' | 'other' | null
  requiresPersonalData: boolean
  requiresExpertKnowledge: boolean
  confidence: number
}

/**
 * Message Classifier
 *
 * Uses Gemini AI to classify incoming messages:
 * - Is this a question or a log event?
 * - What type of question is it?
 * - What domain does it relate to?
 * - What data sources are needed to answer it?
 *
 * This enables intelligent routing to appropriate data sources and answer generation.
 */
export class MessageClassifier {
  private genAI: GoogleGenerativeAI
  private model: any
  private supabase: any
  private cachedPrompt: string | null = null
  private confidenceThreshold: number

  constructor(apiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' })
    this.supabase = createClient(supabaseUrl, supabaseKey)
    this.confidenceThreshold = parseFloat(process.env.CLASSIFIER_CONFIDENCE_THRESHOLD || '0.7')
  }

  /**
   * Load the active classifier prompt from database
   */
  private async loadPrompt(): Promise<string> {
    // Return cached prompt if available
    if (this.cachedPrompt) {
      return this.cachedPrompt
    }

    try {
      const { data, error } = await this.supabase
        .from('system_prompts')
        .select('prompt_text')
        .eq('prompt_type', 'classifier')
        .eq('is_active', true)
        .single()

      if (error || !data) {
        logger.warn({ error }, 'Failed to load classifier prompt, using fallback')
        return this.getFallbackPrompt()
      }

      this.cachedPrompt = data.prompt_text
      logger.info('Loaded active classifier prompt from database')
      return this.cachedPrompt
    } catch (err) {
      logger.error({ error: err }, 'Error loading classifier prompt')
      return this.getFallbackPrompt()
    }
  }

  /**
   * Fallback prompt if database load fails
   */
  private getFallbackPrompt(): string {
    return `You are a message classifier for Argus, a parenting app.

Classify each incoming WhatsApp message into one of these categories:
1. **question** - User is asking something (wants information back)
2. **log_event** - User is recording something that happened
3. **other** - Greetings, acknowledgments, unclear messages

For questions, also determine:
- **intent**: factual_recall (about their project), general_knowledge (parenting advice), advice_seeking (what should I do?), comparison (is this normal?)
- **domain**: medical, developmental, behavioral, nutrition, sleep, other
- **requires_personal_data**: true if answer needs family history
- **requires_expert_knowledge**: true if answer needs general parenting knowledge

Return ONLY valid JSON in this format:
{
  "classification_type": "question|log_event|other",
  "question_intent": "factual_recall|general_knowledge|advice_seeking|comparison|null",
  "question_domain": "medical|developmental|behavioral|nutrition|sleep|other|null",
  "requires_personal_data": true|false,
  "requires_expert_knowledge": true|false,
  "confidence": 0.0-1.0
}

Now classify the following message:`
  }

  /**
   * Classify a message
   */
  async classify(messageContent: string): Promise<QuestionClassification> {
    if (!messageContent?.trim()) {
      return {
        isQuestion: false,
        intent: null,
        domain: null,
        requiresPersonalData: false,
        requiresExpertKnowledge: false,
        confidence: 0.0
      }
    }

    try {
      // Load prompt
      const promptTemplate = await this.loadPrompt()
      const fullPrompt = `${promptTemplate}\n\nMessage: "${messageContent}"`

      // Call Gemini API
      const result = await this.model.generateContent(fullPrompt)
      const response = await result.response
      const text = response.text()

      // Extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        logger.warn({ response: text }, 'Could not extract JSON from classifier response')
        return this.getDefaultClassification()
      }

      const parsed = JSON.parse(jsonMatch[0])

      // Validate and convert to our interface
      const classification: QuestionClassification = {
        isQuestion: parsed.classification_type === 'question',
        intent: parsed.question_intent || null,
        domain: parsed.question_domain || null,
        requiresPersonalData: parsed.requires_personal_data === true,
        requiresExpertKnowledge: parsed.requires_expert_knowledge === true,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5
      }

      // Log low confidence classifications
      if (classification.confidence < this.confidenceThreshold) {
        logger.warn({
          messageContent,
          classification,
          confidence: classification.confidence,
          threshold: this.confidenceThreshold
        }, 'Low confidence classification')
      }

      logger.debug({
        messageContent,
        isQuestion: classification.isQuestion,
        intent: classification.intent,
        domain: classification.domain,
        confidence: classification.confidence
      }, 'Message classified')

      return classification
    } catch (err) {
      logger.error({
        error: err instanceof Error ? err.message : String(err),
        messageContent
      }, 'Error classifying message')
      return this.getDefaultClassification()
    }
  }

  /**
   * Classify and store in database
   */
  async classifyAndStore(
    messageId: string,
    messageContent: string
  ): Promise<QuestionClassification> {
    const classification = await this.classify(messageContent)

    try {
      const { error } = await this.supabase
        .from('message_classifications')
        .insert({
          message_id: messageId,
          classification_type: classification.isQuestion ? 'question' : 'log_event',
          question_intent: classification.intent,
          question_domain: classification.domain,
          requires_personal_data: classification.requiresPersonalData,
          requires_expert_knowledge: classification.requiresExpertKnowledge,
          confidence_score: classification.confidence,
          classified_at: new Date().toISOString()
        })

      if (error) {
        logger.error({ error, messageId }, 'Failed to store classification')
      } else {
        logger.debug({ messageId }, 'Classification stored')
      }
    } catch (err) {
      logger.error({ error: err, messageId }, 'Error storing classification')
    }

    return classification
  }

  /**
   * Default classification when errors occur
   */
  private getDefaultClassification(): QuestionClassification {
    return {
      isQuestion: false,
      intent: null,
      domain: null,
      requiresPersonalData: false,
      requiresExpertKnowledge: false,
      confidence: 0.0
    }
  }

  /**
   * Clear cached prompt (useful when prompt is updated)
   */
  clearCache(): void {
    this.cachedPrompt = null
    logger.info('Cleared classifier prompt cache')
  }
}
