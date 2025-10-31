import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'
import pino from 'pino'
import { MessageClassifier } from './message-classifier'
import { EmbeddingService } from './embedding-service'
import { GeminiAnalysisService } from './gemini-analysis'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

export interface MediaProcessingResult {
  transcription?: string
  description?: string
  success: boolean
  error?: string
}

/**
 * MediaAIProcessor
 *
 * Processes media files using Gemini AI:
 * - Transcribes audio messages to text
 * - Generates descriptions for images
 * - Stores results in message_media table
 */
export class MediaAIProcessor {
  private genAI: GoogleGenerativeAI
  private model: any
  private supabase: any
  private modelName = 'gemini-2.0-flash-exp'
  private classifier: MessageClassifier
  private embeddingService: EmbeddingService
  private geminiAnalysis: GeminiAnalysisService

  constructor(apiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
    this.model = this.genAI.getGenerativeModel({ model: this.modelName })
    this.supabase = createClient(supabaseUrl, supabaseKey)
    this.classifier = new MessageClassifier(apiKey, supabaseUrl, supabaseKey)
    this.embeddingService = new EmbeddingService(apiKey)
    this.geminiAnalysis = new GeminiAnalysisService(apiKey, supabaseUrl, supabaseKey)

    // Load tags for Gemini analysis
    this.geminiAnalysis.loadTags().catch(err => {
      logger.error({ error: err }, 'Failed to load tags for Gemini analysis (non-critical)')
    })
  }

  /**
   * Process media file - transcribe audio or describe image
   */
  async processMedia(
    messageId: string,
    mediaType: string,
    buffer: Buffer,
    mimetype: string
  ): Promise<MediaProcessingResult> {
    try {
      if (mediaType === 'audio') {
        return await this.transcribeAudio(messageId, buffer, mimetype)
      } else if (mediaType === 'image') {
        return await this.describeImage(messageId, buffer, mimetype)
      } else if (mediaType === 'video') {
        // For videos, we can generate descriptions/summaries
        return await this.describeVideo(messageId, buffer, mimetype)
      }

      return { success: false, error: `Unsupported media type: ${mediaType}` }
    } catch (error: any) {
      logger.error({ error, messageId, mediaType }, 'Failed to process media with AI')
      return { success: false, error: error.message }
    }
  }

  /**
   * Transcribe audio message using Gemini
   */
  private async transcribeAudio(
    messageId: string,
    buffer: Buffer,
    mimetype: string
  ): Promise<MediaProcessingResult> {
    try {
      logger.info({ messageId, mimetype }, 'Transcribing audio message')

      // Convert buffer to base64 for Gemini API
      const audioData = {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType: mimetype
        }
      }

      const prompt = `Transcribe this audio message accurately. Only return the transcription text, nothing else. If the audio is unclear or cannot be transcribed, return "[Unable to transcribe audio]".`

      const result = await this.model.generateContent([prompt, audioData])
      const response = await result.response
      const transcription = response.text().trim()

      if (!transcription) {
        throw new Error('Empty transcription received from Gemini')
      }

      // Store transcription in database
      await this.storeProcessingResult(messageId, {
        transcription,
        ai_processed: true,
        ai_model: this.modelName,
        ai_processed_at: new Date().toISOString()
      })

      logger.info({ messageId, transcriptionLength: transcription.length }, 'Audio transcribed successfully')

      return {
        transcription,
        success: true
      }
    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to transcribe audio')
      return { success: false, error: error.message }
    }
  }

  /**
   * Describe image using Gemini vision with comprehensive text extraction
   */
  private async describeImage(
    messageId: string,
    buffer: Buffer,
    mimetype: string
  ): Promise<MediaProcessingResult> {
    try {
      logger.info({ messageId, mimetype }, 'Describing image with text extraction')

      // Convert buffer to base64 for Gemini API
      const imageData = {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType: mimetype
        }
      }

      const prompt = `Analyze this image and provide two things:

1. TEXT EXTRACTION: If this image contains any visible text (signs, posters, documents, captions, labels, printed text, handwriting, etc.), extract ALL of it exactly as written. Preserve all details including:
   - Names, dates, times, numbers
   - Titles, headings, bullet points
   - Any structured information
   - Maintain the layout and organization where relevant
   If there is no text or only minimal text, write "None".

2. VISUAL DESCRIPTION: Briefly describe what the image shows visually - people, objects, setting, activities, mood, colors. Keep this concise (under 100 words). If it's a photo of a project, describe what they're doing, their expression, and the setting.

Format your response EXACTLY like this:
TEXT: [all extracted text or "None"]
DESCRIPTION: [visual description]`

      const result = await this.model.generateContent([prompt, imageData])
      const response = await result.response
      const fullText = response.text().trim()

      if (!fullText) {
        throw new Error('Empty response received from Gemini')
      }

      // Parse the structured response
      const textMatch = fullText.match(/TEXT:\s*([\s\S]*?)(?=DESCRIPTION:|$)/i)
      const descMatch = fullText.match(/DESCRIPTION:\s*([\s\S]*?)$/i)

      const extractedText = textMatch?.[1]?.trim() || ''
      const visualDesc = descMatch?.[1]?.trim() || ''

      // Combine for storage - if there's meaningful text, include both sections
      let description = ''
      const hasText = extractedText && extractedText.toLowerCase() !== 'none' && extractedText.length > 0

      if (hasText) {
        description = `TEXT: ${extractedText}\n\nDESCRIPTION: ${visualDesc}`
        logger.info({ messageId, textLength: extractedText.length, descLength: visualDesc.length }, 'Image processed with text extraction')
      } else {
        description = visualDesc
        logger.info({ messageId, descLength: visualDesc.length }, 'Image processed (no text found)')
      }

      if (!description) {
        throw new Error('Empty description generated from Gemini response')
      }

      // Store description in database
      await this.storeProcessingResult(messageId, {
        description,
        ai_processed: true,
        ai_model: this.modelName,
        ai_processed_at: new Date().toISOString()
      })

      logger.info({ messageId, descriptionLength: description.length }, 'Image described successfully')

      return {
        description,
        success: true
      }
    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to describe image')
      return { success: false, error: error.message }
    }
  }

  /**
   * Describe video using Gemini
   */
  private async describeVideo(
    messageId: string,
    buffer: Buffer,
    mimetype: string
  ): Promise<MediaProcessingResult> {
    try {
      logger.info({ messageId, mimetype }, 'Describing video')

      // Convert buffer to base64 for Gemini API
      const videoData = {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType: mimetype
        }
      }

      const prompt = `Describe this video concisely. What's happening? Who's in it? What are they doing? Keep it under 200 words.`

      const result = await this.model.generateContent([prompt, videoData])
      const response = await result.response
      const description = response.text().trim()

      if (!description) {
        throw new Error('Empty description received from Gemini')
      }

      // Store description in database
      await this.storeProcessingResult(messageId, {
        description,
        ai_processed: true,
        ai_model: this.modelName,
        ai_processed_at: new Date().toISOString()
      })

      logger.info({ messageId, descriptionLength: description.length }, 'Video described successfully')

      return {
        description,
        success: true
      }
    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to describe video')
      return { success: false, error: error.message }
    }
  }

  /**
   * Store AI processing results in message_media table
   */
  private async storeProcessingResult(
    messageId: string,
    data: {
      transcription?: string
      description?: string
      ai_processed: boolean
      ai_model: string
      ai_processed_at: string
    }
  ): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('message_media')
        .update(data)
        .eq('message_id', messageId)

      if (error) {
        throw error
      }

      logger.info({ messageId }, 'Stored AI processing result in database')
    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to store AI processing result')
      throw error
    }
  }

  /**
   * Get media buffer from Supabase storage
   */
  async getMediaBuffer(filePath: string): Promise<Buffer | null> {
    try {
      const { data, error } = await this.supabase.storage
        .from('whatsapp-media')
        .download(filePath)

      if (error) {
        logger.error({ error, filePath }, 'Failed to download media from storage')
        return null
      }

      // Convert Blob to Buffer
      const arrayBuffer = await data.arrayBuffer()
      return Buffer.from(arrayBuffer)
    } catch (error: any) {
      logger.error({ error, filePath }, 'Error downloading media')
      return null
    }
  }

  /**
   * Process media from storage (for batch processing or retries)
   */
  async processMediaFromStorage(
    messageId: string,
    filePath: string,
    mediaType: string,
    mimetype: string
  ): Promise<MediaProcessingResult> {
    const buffer = await this.getMediaBuffer(filePath)

    if (!buffer) {
      return { success: false, error: 'Failed to download media from storage' }
    }

    return await this.processMedia(messageId, mediaType, buffer, mimetype)
  }

  /**
   * Update message content with transcription/description
   * This appends the AI-generated text to the message content field
   * Handles both structured text extraction and simple descriptions
   *
   * IMPORTANT: After updating content, this method also:
   * 1. Classifies the message content (for tagging questions, log events, etc.)
   * 2. Generates embeddings for the content (for vector search)
   */
  async updateMessageContent(messageId: string, aiText: string): Promise<void> {
    try {
      // Get existing message
      const { data: message, error: fetchError } = await this.supabase
        .from('messages')
        .select('content, team_account_id')
        .eq('id', messageId)
        .single()

      if (fetchError) {
        throw fetchError
      }

      // Format AI text based on whether it contains extracted text
      let formattedAiText = ''

      // Check if this is a structured response with extracted text
      if (aiText.includes('TEXT:') && aiText.includes('DESCRIPTION:')) {
        // Parse out the two sections
        const textMatch = aiText.match(/TEXT:\s*([\s\S]*?)(?=DESCRIPTION:|$)/i)
        const descMatch = aiText.match(/DESCRIPTION:\s*([\s\S]*?)$/i)

        const extractedText = textMatch?.[1]?.trim() || ''
        const visualDesc = descMatch?.[1]?.trim() || ''

        // Format with clear labels for searchability and readability
        formattedAiText = `[AI Text: ${extractedText}]\n\n[AI Description: ${visualDesc}]`
      } else {
        // Simple description or transcription
        formattedAiText = `[AI: ${aiText}]`
      }

      // Append AI text to existing content (or use as content if empty)
      const existingContent = message?.content || ''
      const newContent = existingContent
        ? `${existingContent}\n\n${formattedAiText}`
        : formattedAiText

      // Update message
      const { error: updateError } = await this.supabase
        .from('messages')
        .update({ content: newContent })
        .eq('id', messageId)

      if (updateError) {
        throw updateError
      }

      logger.info({ messageId, hasExtractedText: aiText.includes('TEXT:') }, 'Updated message content with AI text')

      // Now classify and embed the updated content
      await this.classifyAndEmbedContent(messageId, newContent)

    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to update message content')
      throw error
    }
  }

  /**
   * Classify and embed message content after AI processing
   * This enables:
   * 1. Audio messages to be tagged as questions/log events based on transcribed content
   * 2. Media content to be searchable via vector embeddings
   * 3. Audio questions to trigger automatic answer generation
   * 4. Audio/media messages to receive Gemini smart tags
   */
  private async classifyAndEmbedContent(messageId: string, content: string): Promise<void> {
    try {
      logger.info({ messageId }, 'Classifying and embedding AI-processed content')

      // Get message details needed for Gemini tagging
      const { data: message } = await this.supabase
        .from('messages')
        .select('sender_id, team_account_id')
        .eq('id', messageId)
        .single()

      // Step 1: Classify the content and capture the result
      const classification = await this.classifier.classifyAndStore(messageId, content)
        .catch(err => {
          logger.error({ error: err, messageId }, 'Failed to classify AI-processed content (non-blocking)')
          return null
        })

      // Step 1.5: Run Gemini tagging analysis (in parallel with embedding)
      const geminiTaggingPromise = message
        ? this.geminiAnalysis.analyzeAndStore(
            messageId,
            content,
            message.sender_id,
            message.team_account_id
          ).catch(err => {
            logger.error({ error: err, messageId }, 'Failed to run Gemini tagging for AI-processed content (non-blocking)')
          })
        : Promise.resolve()

      // Step 2: Generate embedding for the content (run in parallel)
      const embeddingPromise = this.embeddingService.generateEmbedding(content)
        .then(async (embedding) => {
          if (embedding) {
            // Store embedding in messages table as JSON string for pgvector
            const { error } = await this.supabase
              .from('messages')
              .update({ embedding: JSON.stringify(embedding) })
              .eq('id', messageId)

            if (error) {
              logger.error({ error, messageId }, 'Failed to store embedding for AI-processed content')
            } else {
              logger.info({ messageId }, 'Embedding stored for AI-processed content')
            }
          } else {
            logger.warn({ messageId }, 'Failed to generate embedding for AI-processed content')
          }
        })
        .catch(err => {
          logger.error({ error: err, messageId }, 'Failed to generate/store embedding (non-blocking)')
        })

      // Wait for both embedding and Gemini tagging to complete
      await Promise.all([embeddingPromise, geminiTaggingPromise])

      logger.info({ messageId, isQuestion: classification?.isQuestion }, 'Classification, tagging, and embedding complete for AI-processed content')

      // Step 3: If this is a question, trigger the question answering pipeline
      if (classification?.isQuestion) {
        logger.info({ messageId, intent: classification.intent, domain: classification.domain }, 'Audio message detected as question - triggering answer generation')
        await this.triggerQuestionPipeline(messageId)
      }

    } catch (error: any) {
      logger.error({ error, messageId }, 'Error in classifyAndEmbedContent')
      // Non-blocking - don't throw
    }
  }

  /**
   * Trigger the question answering pipeline for a message
   * This is called when an audio/media message is classified as a question
   */
  private async triggerQuestionPipeline(messageId: string): Promise<void> {
    try {
      // Get the message details to pass to the question pipeline
      const { data: message, error } = await this.supabase
        .from('messages')
        .select('content, team_account_id, sender_id')
        .eq('id', messageId)
        .single()

      if (error || !message) {
        logger.error({ error, messageId }, 'Failed to fetch message for question pipeline')
        return
      }

      // Call the worker's question processing endpoint
      const workerUrl = process.env.WORKER_URL || 'http://localhost:3001'

      logger.info({ messageId, workerUrl }, 'Calling question pipeline endpoint')

      const response = await fetch(`${workerUrl}/api/process-question`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.WORKER_API_KEY || 'dev-key'}`
        },
        body: JSON.stringify({
          messageId,
          messageContent: message.content,
          teamAccountId: message.team_account_id
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.error({ messageId, status: response.status, error: errorText }, 'Question pipeline endpoint returned error')
        return
      }

      const result = await response.json()
      logger.info({ messageId, result }, 'Question pipeline triggered successfully for audio message')

    } catch (error: any) {
      logger.error({ error, messageId }, 'Failed to trigger question pipeline for audio message')
      // Non-blocking - don't throw
    }
  }
}
