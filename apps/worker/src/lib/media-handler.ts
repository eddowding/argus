import * as baileys from '@whiskeysockets/baileys'
import type { WAMessage } from '@whiskeysockets/baileys'
import { createClient } from '@supabase/supabase-js'
import pino from 'pino'
import { randomUUID } from 'crypto'
import { MediaAIProcessor } from './media-ai-processor'

const logger = pino({ level: 'info' })

export class MediaHandler {
  private supabase: any
  private aiProcessor: MediaAIProcessor | null = null

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Initialize AI processor if Google AI API key is available
    if (process.env.GOOGLE_AI_API_KEY) {
      this.aiProcessor = new MediaAIProcessor(
        process.env.GOOGLE_AI_API_KEY,
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      logger.info('Media AI processor initialized')
    } else {
      logger.warn('GOOGLE_AI_API_KEY not found - media transcription/description will be disabled')
    }
  }

  async processMediaMessage(
    message: WAMessage,
    userId: string,
    messageId: string
  ): Promise<string | null> {
    try {
      const messageContent = message.message
      if (!messageContent) return null

      // Check if this is a media message
      const mediaType = this.getMediaType(messageContent)
      if (!mediaType) return null

      logger.info(`Processing ${mediaType} for message ${messageId}`)

      // Download the media
      const buffer = await baileys.downloadMediaMessage(
        message,
        'buffer',
        {},
        {
          logger,
          reuploadRequest: undefined
        }
      )

      if (!buffer) {
        logger.warn('Failed to download media buffer')
        return null
      }

      // Generate filename
      const mediaMessage = this.getMediaMessage(messageContent, mediaType)
      const extension = this.getFileExtension(mediaMessage?.mimetype || 'application/octet-stream')
      const filename = `${userId}/${messageId}_${randomUUID()}.${extension}`

      // Upload to Supabase Storage
      const { data, error } = await this.supabase.storage
        .from('whatsapp-media')
        .upload(filename, buffer, {
          contentType: mediaMessage?.mimetype || 'application/octet-stream',
          cacheControl: '3600'
        })

      if (error) {
        logger.error({ error }, 'Failed to upload media to storage')
        return null
      }

      // Store media reference in database
      await this.supabase
        .from('message_media')
        .insert({
          message_id: messageId,
          user_id: userId,
          media_type: mediaType,
          file_path: data.path,
          mimetype: mediaMessage?.mimetype,
          file_size: buffer.length,
          caption: mediaMessage?.caption || null
        })

      logger.info(`Media uploaded successfully: ${data.path}`)

      // Process media with AI (transcription/description) asynchronously
      if (this.aiProcessor && this.shouldProcessWithAI(mediaType)) {
        this.processMediaWithAI(messageId, mediaType, buffer, mediaMessage?.mimetype || 'application/octet-stream')
          .catch(err => {
            logger.error({ error: err, messageId }, 'Failed to process media with AI (non-blocking)')
          })
      }

      return data.path

    } catch (error: any) {
      logger.error({ error }, 'Failed to process media')
      return null
    }
  }

  /**
   * Determine if media type should be processed with AI
   */
  private shouldProcessWithAI(mediaType: string): boolean {
    return ['audio', 'image', 'video'].includes(mediaType)
  }

  /**
   * Process media with AI (transcription/description)
   * This runs asynchronously and updates the message content
   */
  private async processMediaWithAI(
    messageId: string,
    mediaType: string,
    buffer: Buffer,
    mimetype: string
  ): Promise<void> {
    try {
      if (!this.aiProcessor) {
        return
      }

      logger.info({ messageId, mediaType }, 'Processing media with AI')

      const result = await this.aiProcessor.processMedia(
        messageId,
        mediaType,
        buffer,
        mimetype
      )

      if (!result.success) {
        logger.error({ messageId, error: result.error }, 'AI processing failed')
        return
      }

      // Update message content with transcription or description
      const aiText = result.transcription || result.description
      if (aiText) {
        await this.aiProcessor.updateMessageContent(messageId, aiText)
        logger.info({ messageId, textLength: aiText.length }, 'Updated message with AI-generated text')
      }
    } catch (error: any) {
      logger.error({ error, messageId }, 'Error in AI media processing')
      throw error
    }
  }

  private getMediaType(messageContent: any): string | null {
    if (messageContent.imageMessage) return 'image'
    if (messageContent.videoMessage) return 'video'
    if (messageContent.ptvMessage) return 'video' // Push-to-video (video notes)
    if (messageContent.audioMessage) return 'audio'
    if (messageContent.documentMessage) return 'document'
    if (messageContent.stickerMessage) return 'sticker'
    return null
  }

  private getMediaMessage(messageContent: any, mediaType: string): any {
    switch (mediaType) {
      case 'image': return messageContent.imageMessage
      case 'video':
        // Handle both regular videos and video notes (PTV)
        return messageContent.videoMessage || messageContent.ptvMessage
      case 'audio': return messageContent.audioMessage
      case 'document': return messageContent.documentMessage
      case 'sticker': return messageContent.stickerMessage
      default: return null
    }
  }

  private getFileExtension(mimetype: string): string {
    const mimeMap: { [key: string]: string } = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
      'audio/mpeg': 'mp3',
      'audio/ogg': 'ogg',
      'application/pdf': 'pdf',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx'
    }

    return mimeMap[mimetype] || 'bin'
  }

  async getMediaUrl(filePath: string): Promise<string> {
    const { data } = await this.supabase.storage
      .from('whatsapp-media')
      .createSignedUrl(filePath, 3600) // 1 hour expiry

    return data?.signedUrl || ''
  }
}
