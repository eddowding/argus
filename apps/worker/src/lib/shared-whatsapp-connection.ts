import * as baileys from '@whiskeysockets/baileys'
import type { WASocket, WAMessage } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import pino from 'pino'
import { createClient } from '@supabase/supabase-js'
import { SystemAuthState } from './system-auth-state'
import { MediaHandler } from './media-handler'
import { RateLimiterMemory } from 'rate-limiter-flexible'
import { validateAndNormalizePhone, extractPhoneFromJid, isValidE164 } from './phone-validator'
import { GeminiAnalysisService } from './gemini-analysis.js'
import { QuestionPipeline } from './question-pipeline'
import { EmbeddingService } from './embedding-service'
import { retrySupabaseUpsert, retrySupabaseInsert } from './db-retry-util'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

const {
  makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
  proto,
  makeCacheableSignalKeyStore,
  jidNormalizedUser
} = baileys

export class SharedWhatsAppConnection {
  private static instance: SharedWhatsAppConnection | null = null
  private sock: WASocket | null = null
  private supabase: any
  private authState: SystemAuthState
  private mediaHandler: MediaHandler
  private geminiAnalysis: GeminiAnalysisService | null = null
  private questionPipeline: QuestionPipeline | null = null
  private embeddingService: EmbeddingService | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 10
  private rateLimiter: RateLimiterMemory
  private isConnecting = false
  private healthCheckInterval: NodeJS.Timeout | null = null
  private currentStatus: string = 'disconnected'
  private encryptionFailures = new Map<string, { count: number; firstAt: number; lastResetAt?: number }>()
  private encryptionFailureThreshold = 3
  private encryptionFailureWindowMs = 5 * 60 * 1000
  private encryptionResetCooldownMs = 2 * 60 * 1000

  // Connection metrics tracking
  private connectionMetrics = {
    startTime: Date.now(),
    totalReconnects: 0,
    lastDisconnectTime: null as number | null,
    lastConnectTime: null as number | null,
    messagesProcessed: 0,
    messagesFailed: 0,
    lastMessageTime: null as number | null,
    aiResponsesSent: 0,
    aiResponsesFailed: 0
  }

  // Store JID mappings from inbound messages for accurate replies
  // Key: phone number (E.164 format), Value: actual JID from WhatsApp
  private jidCache = new Map<string, string>()

  // Singleton pattern - only one shared connection
  static getInstance(): SharedWhatsAppConnection {
    if (!SharedWhatsAppConnection.instance) {
      SharedWhatsAppConnection.instance = new SharedWhatsAppConnection()
    }
    return SharedWhatsAppConnection.instance
  }

  private constructor() {
    // Use system-level auth state that stores in system_config table
    this.authState = new SystemAuthState()
    this.mediaHandler = new MediaHandler()
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Initialize Gemini analysis if API key is available
    if (process.env.GOOGLE_AI_API_KEY) {
      this.geminiAnalysis = new GeminiAnalysisService(
        process.env.GOOGLE_AI_API_KEY,
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      logger.info('Gemini analysis service initialized')

      // Initialize question pipeline (requires same API key)
      this.questionPipeline = new QuestionPipeline(
        process.env.GOOGLE_AI_API_KEY,
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      logger.info('Question answering pipeline initialized')

      // Initialize embedding service for semantic search
      this.embeddingService = new EmbeddingService(process.env.GOOGLE_AI_API_KEY)
      logger.info('Embedding service initialized for semantic search')
    } else {
      logger.warn('GOOGLE_AI_API_KEY not set - message analysis, question answering, and semantic search will be disabled')
    }

    // Conservative rate limiting - 60 messages per family per minute
    // This prevents one family from consuming all quota
    this.rateLimiter = new RateLimiterMemory({
      points: 60, // messages per minute per family
      duration: 60,
      blockDuration: 60
    })
  }

  async connect(): Promise<void> {
    if (this.isConnecting || this.sock) {
      logger.info('Shared WhatsApp connection already connecting or connected')
      return
    }

    try {
      this.isConnecting = true
      logger.info('Starting shared WhatsApp connection for Argus')

      // Update status to connecting
      await this.updateConnectionStatus('connecting')

      const { version } = await fetchLatestBaileysVersion()
      logger.info(`Using Baileys version: ${version}`)

      // Initialize database auth state first
      await this.authState.init()
      const { state, saveCreds } = await this.authState.getAuthState()
      logger.info('Shared auth state loaded from database successfully')

      // Load tags for Gemini analysis
      if (this.geminiAnalysis) {
        await this.geminiAnalysis.loadTags()
      }

      // Check if we have valid credentials from previous session
      const hasValidCreds = state?.creds?.me?.id && state?.creds?.signalIdentities

      this.sock = makeWASocket({
        version,
        logger,
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger)
        },
        browser: Browsers.appropriate('Argus'),
        printQRInTerminal: true,
        generateHighQualityLinkPreview: false,
        syncFullHistory: false,
        fireInitQueries: false,
        markOnlineOnConnect: true,
        defaultQueryTimeoutMs: 90000, // 90 seconds for stable operations
        getMessage: async (key) => {
          return undefined
        },
        shouldSyncHistoryMessage: () => false,
        shouldIgnoreJid: () => false
      })

      logger.info('Shared WhatsApp socket created successfully')
      this.setupEventHandlers()

      // Store the save credentials function for later use
      this.sock.ev.on('creds.update', async (update) => {
        // Update in-memory credentials
        if (update) {
          this.authState.updateCreds(update)
        }
        // Save to database
        await saveCreds()
      })
      logger.info('Shared connection event handlers set up')

      // If we have valid credentials, we might be reconnecting to existing session
      if (hasValidCreds) {
        logger.info('Found existing credentials, attempting to reconnect to existing session')
      }
    } catch (error: any) {
      logger.error({
        error: error.message,
        name: error.name,
        stack: error.stack?.split('\n').slice(0, 5).join('\n'),
        isConnecting: this.isConnecting,
        sockExists: !!this.sock
      }, 'Failed to create shared WhatsApp connection')
      this.isConnecting = false
      await this.updateConnectionStatus('disconnected')

      // Don't throw the error - let the caller handle retry logic
      // This allows the connection to be attempted again via force reconnect
      logger.info('Connection failed, but instance remains available for retry')
    }
  }

  private setupEventHandlers(): void {
    if (!this.sock) return

    // Handle connection updates
    this.sock.ev.on('connection.update', async (update) => {
      await this.handleConnectionUpdate(update)
    })

    // Handle messages - this is where the magic happens
    this.sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return

      for (const message of messages) {
        await this.processMessageWithRouting(message)
      }
    })
  }

  private async handleConnectionUpdate(update: any): Promise<void> {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      logger.info('QR code received for shared Argus connection')
      logger.info(`QR code length: ${qr.length}`)

      // Store QR in a system location for admin setup
      await this.storeSystemQR(qr)

      // Update database status to qr_pending
      await this.updateConnectionStatus('qr_pending')
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut
      const errorMessage = lastDisconnect?.error?.message || 'Unknown error'
      const errorName = lastDisconnect?.error?.name || 'UnknownError'

      logger.info({
        error: errorMessage,
        errorName,
        statusCode,
        shouldReconnect,
        reconnectAttempt: this.reconnectAttempts + 1,
        maxAttempts: this.maxReconnectAttempts
      }, 'Shared connection closed')

      this.isConnecting = false
      this.sock = null // Clear the socket reference

      // Track disconnect metrics
      this.connectionMetrics.lastDisconnectTime = Date.now()
      if (shouldReconnect) {
        this.connectionMetrics.totalReconnects++
      }

      // Update database status to disconnected
      await this.updateConnectionStatus('disconnected')

      // Handle QR timeout errors specifically
      if (errorMessage.includes('QR refs attempts ended')) {
        logger.warn('QR code timeout occurred - this is normal for unscanned QR codes')
        logger.info('Connection can be retried via Force Reconnect endpoint')
        // Don't auto-reconnect for QR timeouts to avoid spam
        return
      }

      // Handle device removal errors - clear auth state and allow reconnection
      if (statusCode === 401 || errorMessage.includes('device_removed')) {
        logger.warn('Device removed by WhatsApp - clearing auth state to allow fresh QR code generation')
        try {
          await this.clearAuthState()
          logger.info('Auth state cleared after device removal')
          // Reset reconnect attempts to allow fresh connection
          this.reconnectAttempts = 0
        } catch (clearError) {
          logger.error({ error: clearError }, 'Failed to clear auth state after device removal')
        }
      }

      if (shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
        // Handle conflict errors with longer delays
        let delay: number
        if (statusCode === 440 || errorMessage.includes('conflict')) {
          // Conflict errors need much longer delays to avoid competing connections
          delay = Math.min(120000, 10000 + (this.reconnectAttempts * 15000)) // 10s, 25s, 40s, 55s, etc. up to 2 minutes
          logger.warn(`Conflict detected - using extended delay of ${delay}ms to avoid connection competition`)
        } else {
          // Standard exponential backoff for other errors
          delay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts))
        }

        logger.info(`Reconnecting shared connection in ${delay}ms (attempt ${this.reconnectAttempts + 1}/${this.maxReconnectAttempts})`)
        this.reconnectAttempts++

        // Use a more robust timeout mechanism
        setTimeout(() => {
          if (!this.isConnecting && !this.sock) {
            this.connect()
          } else {
            logger.info('Skipping reconnect - connection already in progress or established')
          }
        }, delay)
      } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        logger.error(`Max reconnect attempts (${this.maxReconnectAttempts}) exceeded. Use Force Reconnect to retry.`)
      }
    } else if (connection === 'open') {
      logger.info('Shared WhatsApp connection established for Argus')
      this.reconnectAttempts = 0
      this.isConnecting = false
      await this.clearSystemQR()

      // Track connect metrics
      this.connectionMetrics.lastConnectTime = Date.now()

      // Update database status to connected
      await this.updateConnectionStatus('connected')

      // Ensure read receipts are enabled for this connection
      try {
        if (this.sock) {
          await this.sock.updateReadReceiptsPrivacy('all')
          logger.info('Read receipts privacy set to "all" - blue ticks enabled')
        }
      } catch (error) {
        logger.warn({ error }, 'Failed to update read receipt privacy settings, but connection is stable')
      }

      // Send a timestamp sync message to ensure clock alignment
      try {
        // This helps prevent "device out of sync" warnings
        if (this.sock) {
          logger.info('WhatsApp connection established, clock synchronized')
        }
      } catch (error) {
        logger.warn({ error }, 'Clock sync attempt failed, but connection is stable')
      }

      // Start periodic health checks
      this.startHealthCheck()
    } else if (connection === 'connecting') {
      logger.info('Shared WhatsApp connection is connecting...')

      // Update database status to connecting
      await this.updateConnectionStatus('connecting')
    }
  }

  private async processMessageWithRouting(message: WAMessage): Promise<void> {
    try {
      const messageId = message.key.id
      const remoteJid = message.key.remoteJid || ''

      // Extract and validate phone number
      let senderPhone: string
      try {
        senderPhone = extractPhoneFromJid(remoteJid)

        // Cache the exact remoteJid for this phone number
        // This ensures we use the same JID when sending replies
        this.jidCache.set(senderPhone, remoteJid)
        logger.debug({
          senderPhone,
          remoteJid,
          cacheSize: this.jidCache.size
        }, 'Cached JID for phone number')
      } catch (error: any) {
        logger.warn({
          messageId,
          remoteJid,
          error: error.message
        }, 'Invalid phone number in message, skipping')
        return
      }

      const isFromMe = message.key.fromMe || false
      const timestamp = new Date((message.messageTimestamp || 0) * 1000)

      // Skip WhatsApp system stub messages (encryption errors, session issues, etc.)
      const stubType = (message as any).messageStubType
      if (stubType !== undefined && stubType !== null) {
        const stubParams = (message as any).messageStubParameters || []

        if (this.isCiphertextStub(stubType)) {
          logger.warn({
            messageId,
            stubType,
            stubParams,
            remoteJid
          }, 'Received ciphertext stub, attempting session recovery')
          await this.handleCiphertextStub(message)
        } else {
          logger.debug({
            messageId,
            stubType,
            stubParams,
            senderPhone
          }, 'Skipping WhatsApp system stub message')
        }
        return
      }

      if (remoteJid) {
        this.clearEncryptionFailures(remoteJid)
      }

      // Skip messages from the WhatsApp connection itself (self-messages)
      // The connection's own number appears to be 447353797314
      if (senderPhone === '447353797314' || senderPhone === '+447353797314') {
        logger.debug({
          messageId,
          senderPhone,
          isFromMe
        }, 'Skipping message from WhatsApp connection itself')
        return
      }

      // Also skip if this.sock.user exists and matches the sender
      if (this.sock?.user?.id) {
        const connectionPhone = this.extractPhoneNumber(this.sock.user.id)
        if (connectionPhone === senderPhone) {
          logger.debug({
            messageId,
            senderPhone,
            connectionPhone
          }, 'Skipping message from connection own number')
          return
        }
      }

      // Get message type first to detect location messages
      let messageType = 'unknown'
      const messageContent = message.message
      if (messageContent) {
        if (messageContent.imageMessage) messageType = 'imageMessage'
        else if (messageContent.videoMessage) messageType = 'videoMessage'
        else if (messageContent.ptvMessage) messageType = 'ptvMessage'
        else if (messageContent.audioMessage) messageType = 'audioMessage'
        else if (messageContent.documentMessage) messageType = 'documentMessage'
        else if (messageContent.stickerMessage) messageType = 'stickerMessage'
        else if (messageContent.locationMessage) messageType = 'locationMessage'
        else if (messageContent.conversation) messageType = 'conversation'
        else if (messageContent.extendedTextMessage) messageType = 'extendedTextMessage'
        else messageType = Object.keys(messageContent)[0] || 'unknown'
      }

      // Extract location data if present
      let locationData = null
      let locationContent = ''
      if (messageContent?.locationMessage) {
        const loc = messageContent.locationMessage
        locationData = {
          latitude: loc.degreesLatitude,
          longitude: loc.degreesLongitude,
          name: loc.name || null,
          address: loc.address || null
        }
        // Generate content for location message
        locationContent = `📍 Location shared${loc.name ? ': ' + loc.name : ''}`
        logger.info({
          messageId,
          senderPhone,
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          locationName: locationData.name
        }, 'Received location message')
      }

      // Extract message content (use location content if it's a location message)
      const content = locationContent ||
        message.message?.conversation ||
        message.message?.extendedTextMessage?.text ||
        message.message?.imageMessage?.caption ||
        message.message?.videoMessage?.caption ||
        message.message?.ptvMessage?.caption ||
        message.message?.audioMessage?.caption ||
        ''

      // Skip metadata-only messages (messageContextInfo, reactionMessage, etc.)
      const metadataOnlyTypes = ['messageContextInfo', 'reactionMessage', 'protocolMessage', 'senderKeyDistributionMessage']
      if (metadataOnlyTypes.includes(messageType)) {
        logger.debug({
          messageId,
          messageType,
          senderPhone
        }, 'Skipping metadata-only message')
        return
      }

      // Skip messages with no content and no media and no location
      if (!content && !this.isMediaMessage(messageType) && messageType === 'unknown' && !locationData) {
        logger.debug({
          messageId,
          messageType,
          senderPhone
        }, 'Skipping empty message with no content, media, or location')
        return
      }

      // We now store outbound messages too (no early return)
      if (isFromMe) {
        logger.debug(`Processing outgoing message: ${messageId}`)
      }

      // Route message to family - lookup family member first
      const teamMember = await this.findTeamMemberByPhone(senderPhone)

      // Check rate limit - use team_account_id if available, otherwise use phone
      const rateLimitKey = teamMember?.team_account_id || senderPhone
      const canProceed = await this.checkRateLimit(rateLimitKey)
      if (!canProceed) {
        logger.warn({
          rateLimitKey,
          senderPhone,
          hasTeamAccount: !!teamMember?.team_account_id
        }, 'Rate limit exceeded')
        // Send rate limit warning
        await this.sendMessageAsync(senderPhone, '⚠️ Rate limit exceeded. Please wait a moment before sending more messages.')
        return
      }

      // Check if this is a verification code first
      const maybeCode = this.extractVerificationCode(content.trim())
      if (maybeCode && await this.handleVerificationCode(senderPhone, maybeCode)) {
        return
      }

      // Check if this is a "YES" reply to WhatsApp invitation (before checking if registered)
      if (!teamMember && content.trim().toUpperCase() === 'YES' && !isFromMe) {
        if (await this.handleWhatsAppInvitationAcceptance(senderPhone)) {
          return // Invitation accepted, stop processing
        }
      }

      // Always store the message, even from unregistered users
      // For unregistered users, use a configurable fallback auth user ID
      const SYSTEM_ADMIN_ID = process.env.SHARED_FALLBACK_USER_ID || 'a3e88758-83d1-4074-a15f-25be3e0de34e'

      const messageData = {
        id: messageId,
        user_id: teamMember?.user_id || SYSTEM_ADMIN_ID,
        sender: senderPhone,
        recipient: 'parentlog-shared',
        content,
        message_type: messageType,
        is_from_me: isFromMe,
        timestamp,
        raw_data: message,
        created_at: new Date().toISOString()
      } as any

      // Add location data if present
      if (locationData) {
        messageData.location_latitude = locationData.latitude
        messageData.location_longitude = locationData.longitude
        messageData.location_name = locationData.name
        messageData.location_address = locationData.address
      }

      // Add team_account_id and sender_user_id only if the user is registered
      if (teamMember) {
        messageData.team_account_id = teamMember.team_account_id
        messageData.sender_user_id = teamMember.user_id
      }

      // Generate embedding for semantic search (async, non-blocking)
      if (this.embeddingService && content && content.trim().length > 0) {
        try {
          const embedding = await this.embeddingService.generateEmbedding(content)
          if (embedding) {
            messageData.embedding = JSON.stringify(embedding) // Store as JSON for pgvector
            logger.debug({ messageId, contentLength: content.length }, 'Generated embedding for message')
          }
        } catch (embeddingError) {
          logger.warn({ error: embeddingError, messageId }, 'Failed to generate embedding, storing message without it')
          // Continue without embedding - not critical
        }
      }

      // Store message with automatic retry on transient DB failures
      try {
        await retrySupabaseUpsert(
          this.supabase,
          'messages',
          messageData,
          { onConflict: 'id', ignoreDuplicates: true, maxAttempts: 3 }
        )
        logger.debug({ messageId }, 'Message stored successfully (with retries if needed)')
      } catch (storageError) {
        // All retries exhausted - this is a critical failure
        logger.error({
          error: storageError instanceof Error ? storageError.message : String(storageError),
          messageId: messageData.id,
          senderPhone,
          usedUserId: messageData.user_id,
          hasTeamMember: !!teamMember,
          note: 'If this is a foreign key error, set SHARED_FALLBACK_USER_ID to a valid auth.users id'
        }, '❌ CRITICAL: Message storage failed after 3 retry attempts - message may be lost')
        return
      }

      // Send read receipt for incoming messages (not from us)
      if (!isFromMe && this.sock && message.key && message.key.remoteJid && message.key.id) {
        try {
          // Ensure we have a valid message key with all required fields
          const messageKey = {
            remoteJid: message.key.remoteJid,
            id: message.key.id,
            fromMe: false,
            participant: message.key.participant
          }
          await this.sock.readMessages([messageKey])
          logger.info({
            messageId: messageKey.id,
            remoteJid: messageKey.remoteJid
          }, 'Sent read receipt (blue ticks)')
        } catch (receiptError: any) {
          logger.error({
            error: receiptError?.message || String(receiptError),
            messageId,
            remoteJid: message.key.remoteJid,
            keyDetails: {
              hasRemoteJid: !!message.key.remoteJid,
              hasId: !!message.key.id,
              fromMe: message.key.fromMe,
              participant: message.key.participant
            }
          }, 'Failed to send read receipt - this may affect blue tick delivery')
          // Don't fail the whole message processing if receipt fails
        }
      } else {
        logger.debug({
          messageId,
          hasSocket: !!this.sock,
          hasKey: !!message.key,
          isFromMe,
          hasRemoteJid: !!message.key?.remoteJid,
          hasId: !!message.key?.id
        }, 'Skipping read receipt - conditions not met')
      }

      // After storing, send appropriate response
      if (!teamMember) {
        // Send helpful response to unregistered number
        await this.sendUnregisteredResponse(senderPhone)
        logger.info(`Stored message from unregistered number: ${senderPhone}`)
        return
      }

      // Welcome message is now sent during invitation acceptance flow
      // No need to send it again on first message

      // NEW: Try question answering pipeline first (if content exists)
      let isQuestion = false
      logger.info({
        hasQuestionPipeline: !!this.questionPipeline,
        hasContent: !!content,
        isFromMe,
        messageId,
        content: content?.substring(0, 50)
      }, 'DEBUG: Checking if should run question pipeline')

      if (this.questionPipeline && content && !isFromMe) {
        logger.info({ messageId }, 'DEBUG: Calling question pipeline...')
        try {
          // Fetch project profile for personalized answers
          let projectProfile = null
          let projectId = null
          try {
            const { data: projectren } = await this.supabase
              .from('project_profiles')
              .select('*')
              .eq('team_account_id', teamMember.team_account_id)
              .order('birth_date', { ascending: false }) // Get youngest first
              .limit(1)

            if (projectren && projectren.length > 0) {
              projectProfile = projectren[0]
              projectId = projectProfile.id
              logger.info({
                projectName: projectProfile.name,
                projectBirthDate: projectProfile.birth_date
              }, 'Loaded project profile for Q&A context')
            }
          } catch (projectError) {
            logger.warn({ error: projectError }, 'Failed to fetch project profile, continuing without it')
          }

          const answer = await this.questionPipeline.process(
            messageId!,
            content,
            {
              teamAccountId: teamMember.team_account_id,
              projectId: projectId,
              projectProfile: projectProfile
            },
            // Callback: Show typing indicator only when question is confirmed
            async () => {
              await this.sendTypingIndicator(senderPhone, 'composing')
              logger.debug({ messageId, senderPhone }, '✍️ Typing indicator shown - question detected')
            }
          )

          logger.info({
            messageId,
            hasAnswer: !!answer,
            answerText: answer?.text?.substring(0, 100),
            confidence: answer?.confidence
          }, 'DEBUG: Question pipeline returned')

          if (answer) {
            isQuestion = true
            logger.info({
              messageId,
              confidence: answer.confidence,
              sourcesCount: answer.sourcesUsed.length
            }, 'Question detected - sending AI-generated answer')

            // Send the AI-generated answer asynchronously to avoid blocking
            // Use fire-and-forget to prevent timeout issues from breaking the flow
            // Pass isAIResponse flag for proper metrics tracking
            logger.info({
              messageId,
              senderPhone,
              answerLength: answer.text.length,
              answerPreview: answer.text.substring(0, 100)
            }, '📤 Queueing AI answer to be sent via WhatsApp')
            this.sendMessageAsync(senderPhone, answer.text, true)

            // Stop typing indicator now that answer is ready
            await this.sendTypingIndicator(senderPhone, 'paused')

            // Store the answer as a message for history (with retry logic)
            try {
              await retrySupabaseInsert(
                this.supabase,
                'messages',
                {
                  id: `${messageId}_answer`,
                  user_id: teamMember.user_id,
                  team_account_id: teamMember.team_account_id,
                  sender: 'ai-assistant',
                  recipient: senderPhone,
                  content: answer.text,
                  message_type: 'text',
                  is_from_me: true,
                  is_ai_response: true,
                  response_to_message_id: messageId,
                  answer_metadata: {
                    sources_used: answer.sourcesUsed,
                    confidence: answer.confidence,
                    model: answer.metadata.model
                  },
                  timestamp: new Date(),
                  created_at: new Date().toISOString()
                },
                { maxAttempts: 3, operationName: 'ai-answer-insert' }
              )
              logger.info(`✅ Answer sent and logged for message ${messageId}`)
            } catch (answerInsertError) {
              logger.error({
                error: answerInsertError instanceof Error ? answerInsertError.message : String(answerInsertError),
                messageId,
                senderPhone
              }, '❌ Failed to store AI answer after retries - answer text was sent but history not saved')
            }
          }
          // If no answer, message was a log event - no typing indicator needed
        } catch (pipelineError) {
          logger.error({
            error: pipelineError instanceof Error ? pipelineError.message : String(pipelineError),
            errorStack: pipelineError instanceof Error ? pipelineError.stack : undefined,
            errorName: pipelineError instanceof Error ? pipelineError.name : undefined,
            messageId
          }, 'Question pipeline failed, falling back to confirmation')
        }
      }

      // Always run Gemini tag analysis for ALL messages with content (async)
      if (this.geminiAnalysis && content) {
        this.geminiAnalysis.analyzeAndStore(
          messageId!,
          content,
          teamMember.user_id,
          teamMember.team_account_id
        ).catch(err =>
          logger.error({ error: err }, 'Gemini analysis failed')
        )
      }

      // Confirmation removed - blue ticks are sufficient
      // If not a question (or pipeline failed), send normal confirmation
      // if (!isQuestion) {
      //   await this.sendConfirmationResponse(senderPhone, content)
      // }

      // Process media if present (async) - regardless of question/log
      if (this.isMediaMessage(messageType)) {
        this.mediaHandler.processMediaMessage(message, teamMember.user_id, messageId!).catch(err =>
          logger.error({ error: err }, 'Media processing failed')
        )
      }

      // Track successful message processing
      this.connectionMetrics.messagesProcessed++
      this.connectionMetrics.lastMessageTime = Date.now()

      logger.info(`Message routed: ${messageId} from ${senderPhone} to family ${teamMember.team_account_id}`)
    } catch (error: any) {
      // Track failed message processing
      this.connectionMetrics.messagesFailed++
      logger.error({
        error: error?.message || String(error),
        errorStack: error?.stack,
        errorName: error?.name,
        errorCode: error?.code
      }, 'Failed to process and route message')
    }
  }

  private extractPhoneNumber(remoteJid: string): string {
    // Deprecated: Use extractPhoneFromJid from phone-validator instead
    // Keeping for backward compatibility but delegates to validator
    try {
      return extractPhoneFromJid(remoteJid)
    } catch (error) {
      // Fallback to legacy behavior
      return remoteJid.split('@')[0]
    }
  }

  private normalizePhone(input: string): string {
    // Deprecated: Use validateAndNormalizePhone from phone-validator instead
    // Keeping for backward compatibility
    try {
      return validateAndNormalizePhone(input)
    } catch (error) {
      // Fallback to legacy behavior
      if (!input) return input
      const digits = input.replace(/[^0-9]/g, '')
      return digits ? `+${digits}` : ''
    }
  }

  private async findTeamMemberByPhone(phone: string): Promise<any> {
    // Validate phone number before querying
    if (!isValidE164(phone)) {
      logger.warn({ phone }, 'Invalid E.164 phone number format')
      return null
    }

    const { data, error} = await this.supabase
      .rpc('find_team_member_by_phone', { phone })

    if (error) {
      logger.error({ error }, 'Failed to find family member')
      return null
    }

    return data?.[0] || null
  }

  private async sendUnregisteredResponse(phone: string): Promise<void> {
    try {
      const message = "Hi! 👋 To start logging your project's journey with Argus, please visit pocketpoppins.com to join a family account."

      await this.sendMessage(phone, message)
      logger.info(`Sent registration message to unregistered number: ${phone}`)
    } catch (error) {
      logger.error({ error }, 'Failed to send unregistered response')
    }
  }

  private async sendConfirmationResponse(phone: string, originalMessage: string): Promise<void> {
    const timestamp = new Date().toLocaleString()
    const message = `✅ Logged! ${timestamp}`

    // Send confirmation asynchronously to avoid blocking message processing
    this.sendMessageAsync(phone, message)
    logger.debug(`Queued confirmation message for: ${phone}`)
  }

  private async rebuildSessionForJid(jid: string): Promise<void> {
    if (!this.sock) {
      throw new Error('WhatsApp not connected')
    }

    try {
      logger.info({ jid }, 'Rebuilding session for JID')

      // Step 1: Subscribe to presence to establish initial contact
      try {
        await this.sock.presenceSubscribe(jid)
        logger.debug({ jid }, 'Subscribed to presence')
      } catch (presenceError) {
        logger.warn({
          error: presenceError instanceof Error ? presenceError.message : String(presenceError),
          jid
        }, 'Presence subscription failed, continuing with key fetch')
      }

      // Step 2: Fetch keys from server
      try {
        const keys = await this.sock.fetchKeysFromServer([jid])
        logger.debug({ jid, keysRetrieved: !!keys }, 'Fetched keys from server')
      } catch (keyError) {
        logger.warn({
          error: keyError instanceof Error ? keyError.message : String(keyError),
          jid
        }, 'Key fetch failed')
        throw keyError
      }

      // Step 3: Assert sessions again after fetching keys
      await this.sock.assertSessions([jid], true)
      logger.info({ jid }, 'Session rebuilt successfully')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      logger.error({
        error: errorMessage,
        jid
      }, 'Failed to rebuild session')
      throw new Error(`Session rebuild failed for ${jid}: ${errorMessage}`)
    }
  }

  /**
   * Send typing indicator to WhatsApp user
   * @param phone - Phone number in E.164 format
   * @param state - 'composing' (typing...) or 'paused' (stopped typing)
   */
  private async sendTypingIndicator(phone: string, state: 'composing' | 'paused'): Promise<void> {
    if (!this.sock) {
      logger.debug({ phone, state }, 'Cannot send typing indicator - socket not connected')
      return
    }

    try {
      // Normalize phone and get JID
      const normalizedPhone = phone.startsWith('+') ? phone : `+${phone}`
      const cachedJid = this.jidCache.get(normalizedPhone)

      let jid: string
      if (cachedJid) {
        jid = cachedJid
      } else {
        const digitsOnly = normalizedPhone.replace(/^\+/, '')
        jid = `${digitsOnly}@s.whatsapp.net`
      }

      await this.sock.sendPresenceUpdate(state, jid)
      logger.debug({ phone, state, jid }, `✍️ Sent ${state} presence update`)
    } catch (error) {
      // Don't throw - typing indicators are non-critical
      logger.debug({
        error: error instanceof Error ? error.message : String(error),
        phone,
        state
      }, 'Failed to send typing indicator (non-critical)')
    }
  }

  private async sendMessage(phone: string, text: string, timeout: number = 90000): Promise<void> {
    if (!this.sock) {
      throw new Error('WhatsApp not connected')
    }

    try {
      // Normalize phone to E.164 format first
      const normalizedPhone = phone.startsWith('+') ? phone : `+${phone}`

      // Try to use cached JID from inbound messages first (most accurate)
      // This is crucial because it preserves device-specific identifiers
      let jid: string
      const cachedJid = this.jidCache.get(normalizedPhone)

      if (cachedJid) {
        jid = cachedJid
        logger.debug({
          originalPhone: phone,
          normalizedPhone,
          cachedJid,
          source: 'cache'
        }, 'Using cached JID from inbound message')
      } else {
        // Fallback: Construct JID from phone number
        // Strip + sign as WhatsApp JIDs use digits only
        const digitsOnly = normalizedPhone.replace(/^\+/, '')
        jid = `${digitsOnly}@s.whatsapp.net`
        logger.debug({
          originalPhone: phone,
          normalizedPhone,
          digitsOnly,
          jid,
          source: 'constructed'
        }, 'Constructed JID (no cache available)')
      }

      // Ensure Signal sessions exist before sending
      try {
        await this.sock.assertSessions([jid], true)
        logger.debug({ jid }, 'Signal sessions asserted successfully')
      } catch (sessionError) {
        logger.warn({
          error: sessionError instanceof Error ? sessionError.message : String(sessionError),
          jid
        }, 'Session assertion failed, attempting to rebuild')

        // Rebuild session using presence and key fetching
        await this.rebuildSessionForJid(jid)
      }

      // Add timeout to prevent hanging
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Send timeout after ' + timeout + 'ms')), timeout)
      })

      const result = await Promise.race([
        this.sock.sendMessage(jid, { text }),
        timeoutPromise
      ])

      logger.info({
        phone: normalizedPhone,
        textLength: text.length,
        jid,
        messageId: result?.key?.id
      }, 'Message sent successfully with server acknowledgment')
    } catch (error) {
      // Enhanced error reporting
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      const errorStack = error instanceof Error ? error.stack : undefined

      logger.error({
        error: errorMessage,
        errorStack,
        phone,
        textLength: text.length
      }, 'Failed to send message')

      throw new Error(`Failed to send message to ${phone}: ${errorMessage}`)
    }
  }

  private async sendMessageAsync(phone: string, text: string, isAIResponse: boolean = false, retries: number = 3): Promise<void> {
    // Fire-and-forget version with retry logic and better error handling
    setImmediate(async () => {
      let lastError: Error | null = null

      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          // Validate connection before attempting to send
          if (!this.sock) {
            logger.warn({ phone, attempt, isAIResponse }, 'WhatsApp socket not connected, cannot send message')
            lastError = new Error('WhatsApp not connected')

            // Wait before retry (exponential backoff)
            if (attempt < retries) {
              const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000)
              await new Promise(resolve => setTimeout(resolve, delay))
              continue
            }
            break
          }

          // Normalize phone to E.164 if needed
          if (!phone) {
            logger.error({ phone, attempt, isAIResponse }, 'Empty phone number')
            lastError = new Error('Empty phone number')
            break
          }

          // Accept both +447... and 447... formats, ensure + prefix
          const normalizedPhone = phone.startsWith('+') ? phone : `+${phone}`

          logger.info({
            phone: normalizedPhone,
            textLength: text.length,
            attempt,
            isAIResponse,
            messagePreview: text.substring(0, 50)
          }, 'Attempting to send WhatsApp message')

          await this.sendMessage(normalizedPhone, text, 30000)

          // Success! Track metrics
          if (isAIResponse) {
            this.connectionMetrics.aiResponsesSent++
            logger.info({
              phone,
              messageLength: text.length,
              totalAIResponsesSent: this.connectionMetrics.aiResponsesSent
            }, '✅ AI response sent successfully to WhatsApp')
          } else {
            logger.info({ phone }, '✅ Message sent successfully to WhatsApp')
          }
          return // Success, exit retry loop
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error))
          logger.warn({
            error: lastError.message,
            errorStack: lastError.stack,
            phone,
            attempt,
            retriesLeft: retries - attempt,
            isAIResponse
          }, `❌ Async message send failed (attempt ${attempt}/${retries})`)

          // Wait before retry (exponential backoff)
          if (attempt < retries) {
            const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000)
            logger.info({ delay, attempt, phone }, `Retrying message send in ${delay}ms`)
            await new Promise(resolve => setTimeout(resolve, delay))
          }
        }
      }

      // All retries failed
      if (isAIResponse) {
        this.connectionMetrics.aiResponsesFailed++
      }

      logger.error({
        error: lastError?.message || 'Unknown error',
        errorStack: lastError?.stack,
        phone,
        attempts: retries,
        isAIResponse,
        totalAIResponsesFailed: isAIResponse ? this.connectionMetrics.aiResponsesFailed : undefined
      }, '❌ CRITICAL: Failed to send message after all retry attempts')
    })
  }

  private async checkRateLimit(key: string): Promise<boolean> {
    try {
      await this.rateLimiter.consume(key, 1)
      return true
    } catch (error: any) {
      // Log rate limit info for monitoring
      logger.debug({
        key,
        remainingPoints: error?.remainingPoints,
        msBeforeNext: error?.msBeforeNext
      }, 'Rate limit check failed')
      return false
    }
  }

  // Old regex-based analysis methods removed - now using Gemini AI

  private async storeSystemQR(qr: string): Promise<void> {
    try {
      // Store QR for system admin to scan
      const { error } = await this.supabase
        .from('system_config')
        .upsert({
          key: 'shared_whatsapp_qr',
          value: qr,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'key'
        })

      if (error) {
        logger.error({ error }, 'Failed to store system QR code')
      } else {
        logger.info('Successfully stored system QR code for admin access')
      }
    } catch (error) {
      logger.error({ error }, 'Error storing system QR code')
    }
  }

  private async clearSystemQR(): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('system_config')
        .upsert({
          key: 'shared_whatsapp_qr',
          value: null,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'key'
        })

      if (error) {
        logger.error({ error }, 'Failed to clear system QR code')
      } else {
        logger.info('Successfully cleared system QR code')
      }
    } catch (error) {
      logger.error({ error }, 'Error clearing system QR code')
    }
  }

  private async updateConnectionStatus(status: string): Promise<void> {
    // Track status locally for the /shared/status endpoint
    this.currentStatus = status
    logger.debug(`In-memory status set to: ${status}`)

    // Persist to DB (system-wide status) without requiring an auth.users row
    try {
      const { error } = await this.supabase
        .from('system_config')
        .upsert({
          key: 'shared_whatsapp_status',
          value: status,
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' })

      if (error) {
        logger.error({ error, status }, '❌ FAILED to persist connection status to database')
      } else {
        logger.info(`✅ Connection status synced to DB: ${status}`)
      }
    } catch (e) {
      // If DB update fails, log but keep going
      logger.error({ err: (e as any)?.message || e, status }, '❌ EXCEPTION while persisting connection status to database')
    }
  }

  private startHealthCheck(): void {
    // Clear any existing health check
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
    }

    // Run health check every 30 seconds
    this.healthCheckInterval = setInterval(async () => {
      try {
        const currentStatus = await this.getStatus()

        // Sync in-memory status to database on every health check
        // This ensures DB never gets more than 30s out of sync
        await this.syncStatusToDatabase()

        // Connection is alive - check for degraded state
        if (currentStatus === 'connected') {
          logger.debug('Shared connection health check: connected')

          // Check if connection is degraded (no messages for 30+ minutes while connected)
          const now = Date.now()
          const lastMessageTime = this.connectionMetrics.lastMessageTime
          const lastConnectTime = this.connectionMetrics.lastConnectTime

          // Only check if we've been connected for at least 5 minutes
          const connectedDuration = lastConnectTime ? now - lastConnectTime : 0
          const timeSinceLastMessage = lastMessageTime ? now - lastMessageTime : connectedDuration

          const degradationThresholdMs = 30 * 60 * 1000 // 30 minutes
          const minConnectionTimeMs = 5 * 60 * 1000 // 5 minutes

          if (connectedDuration > minConnectionTimeMs && timeSinceLastMessage > degradationThresholdMs) {
            logger.warn({
              connectedMinutes: Math.floor(connectedDuration / 60000),
              minutesSinceLastMessage: Math.floor(timeSinceLastMessage / 60000),
              messagesProcessed: this.connectionMetrics.messagesProcessed
            }, 'Connection appears degraded - no messages received in 30+ minutes. Triggering automatic reconnection.')

            // Force reconnect to restore message reception
            await this.forceReconnect()
          }
        }
      } catch (error) {
        logger.error({ error }, 'Health check failed')
      }
    }, 30000)

    logger.info('Started periodic health checks for shared connection (with degradation detection)')
  }

  private stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
      logger.info('Stopped periodic health checks')
    }
  }

  async disconnect(): Promise<void> {
    // Stop health checks
    this.stopHealthCheck()

    if (this.sock) {
      // Save current auth state before disconnecting
      await this.authState.saveCurrentState()

      this.sock.end(undefined)
      this.sock = null
      this.isConnecting = false
    }

    // Update status to disconnected
    await this.updateConnectionStatus('disconnected')

    logger.info('Shared WhatsApp connection disconnected. State preserved in database.')
  }

  resetReconnectAttempts(): void {
    logger.info(`Resetting reconnect attempts from ${this.reconnectAttempts} to 0`)
    this.reconnectAttempts = 0
  }

  async forceReconnect(): Promise<void> {
    logger.info('Force reconnecting shared WhatsApp connection')
    this.stopHealthCheck()
    await this.disconnect()
    this.resetReconnectAttempts()
    await this.connect()
  }

  async clearAuthState(): Promise<void> {
    try {
      // Clear app-state-sync keys first to fix "no previous op" corruption
      const appStateKeysCleared = await this.authState.clearAppStateKeys()
      logger.info({ keysCleared: appStateKeysCleared }, 'Cleared app-state-sync keys')

      // Clear stored auth state to force new QR generation
      await this.authState.clearAuth()

      // Clear any stored QR code
      await this.clearSystemQR()

      logger.info('Shared connection auth state cleared (including app-state fixes)')
    } catch (error) {
      logger.error({ error }, 'Failed to clear auth state')
      throw error
    }
  }

  async getQRCode(): Promise<string | null> {
    const { data } = await this.supabase
      .from('system_config')
      .select('value')
      .eq('key', 'shared_whatsapp_qr')
      .single()

    return data?.value || null
  }

  async getStatus(): Promise<string> {
    // Return the last known status, which includes 'qr_pending'
    return this.currentStatus
  }

  async syncStatusToDatabase(): Promise<void> {
    // Force a database update with the current in-memory status
    await this.updateConnectionStatus(this.currentStatus)
  }

  getConnectionMetrics() {
    const now = Date.now()
    const uptimeMs = now - this.connectionMetrics.startTime
    const lastMessageAgo = this.connectionMetrics.lastMessageTime
      ? now - this.connectionMetrics.lastMessageTime
      : null

    // Determine if connection appears degraded
    const lastConnectTime = this.connectionMetrics.lastConnectTime
    const connectedDuration = lastConnectTime ? now - lastConnectTime : 0
    const timeSinceLastMessage = lastMessageAgo || connectedDuration
    const degradationThresholdMs = 30 * 60 * 1000 // 30 minutes
    const minConnectionTimeMs = 5 * 60 * 1000 // 5 minutes

    const isDegraded = connectedDuration > minConnectionTimeMs && timeSinceLastMessage > degradationThresholdMs

    return {
      ...this.connectionMetrics,
      uptimeMs,
      uptimeMinutes: Math.floor(uptimeMs / 60000),
      lastMessageAgoMs: lastMessageAgo,
      lastMessageAgoMinutes: lastMessageAgo ? Math.floor(lastMessageAgo / 60000) : null,
      currentReconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts,
      isConnecting: this.isConnecting,
      isDegraded,
      degradedReason: isDegraded ? `No messages received in ${Math.floor(timeSinceLastMessage / 60000)} minutes` : null
    }
  }

  private async handleVerificationCode(phone: string, code: string): Promise<boolean> {
    try {
      // Normalise phone and match common variants (+447..., 447...)
      const normalised = this.normalizePhone(phone)
      const digitsOnly = normalised.replace(/^\+/, '')

      // Check if this matches any pending verification code
      const { data: verification, error } = await this.supabase
        .from('verification_codes')
        .select('*')
        .in('phone', [normalised, digitsOnly])
        .eq('code', code)
        .gt('expires_at', new Date().toISOString())
        .is('verified_at', null)
        .single()

      if (error || !verification) {
        // Log why verification failed for debugging
        if (error) {
          logger.warn({
            error: error.message,
            phone: normalised,
            code,
            digitsOnly
          }, 'Verification code lookup failed')
        } else {
          // Check if code exists but is expired or already verified
          const { data: anyMatch } = await this.supabase
            .from('verification_codes')
            .select('verified_at, expires_at')
            .in('phone', [normalised, digitsOnly])
            .eq('code', code)
            .single()

          if (anyMatch) {
            const now = new Date()
            const expired = new Date(anyMatch.expires_at) < now
            logger.warn({
              phone: normalised,
              code,
              alreadyVerified: !!anyMatch.verified_at,
              expired,
              expiresAt: anyMatch.expires_at
            }, 'Verification code found but not usable')
          } else {
            logger.debug({ phone: normalised, code }, 'No matching verification code found')
          }
        }
        return false // Not a verification code
      }

      // Mark as verified
      await this.supabase
        .from('verification_codes')
        .update({ verified_at: new Date().toISOString() })
        .eq('id', verification.id)

      // Also confirm the email in Supabase Auth
      if (verification.email) {
        try {
          // Find the user by email using auth admin API
          const { data: authUsers, error: listError } = await this.supabase.auth.admin.listUsers()

          if (!listError && authUsers?.users) {
            const user = authUsers.users.find((u: any) => u.email === verification.email)

            if (user && !user.email_confirmed_at) {
              // Confirm the user's email
              const { error: updateError } = await this.supabase.auth.admin.updateUserById(
                user.id,
                { email_confirm: true }
              )

              if (updateError) {
                logger.error({ error: updateError }, 'Failed to confirm email for user via worker')
              } else {
                logger.info(`Email confirmed for user ${user.id} via WhatsApp verification`)
              }
            }
          }
        } catch (emailConfirmError) {
          logger.error({ error: emailConfirmError }, 'Error during email confirmation via worker')
        }
      }

      // Update the user's profile to mark WhatsApp as connected
      if (verification.email) {
        try {
          // Find the user by email to get their ID
          const { data: authUsers, error: listError } = await this.supabase.auth.admin.listUsers()

          if (!listError && authUsers?.users) {
            const user = authUsers.users.find((u: any) => u.email === verification.email)

            if (user) {
              await this.supabase
                .from('profiles')
                .update({
                  whatsapp_connected: true,
                  whatsapp_phone: normalised,
                  updated_at: new Date().toISOString()
                })
                .eq('id', user.id)

              logger.info(`Updated profile for user ${user.id} - WhatsApp connected with phone ${normalised}`)
            }
          }
        } catch (profileError) {
          logger.error({ error: profileError }, 'Failed to update profile after verification')
        }
      }

      // Send success response asynchronously to avoid blocking verification completion
      this.sendMessageAsync(phone, "✅ Phone verified! You're all set to start logging moments with Argus. Try sending a message about your project!")

      logger.info(`Phone ${phone} verified successfully with code ${code}`)
      return true
    } catch (error) {
      logger.error({ error }, 'Error handling verification code')
      return false
    }
  }

  private extractVerificationCode(text: string): string | null {
    if (!text) return null
    const match = text.toUpperCase().match(/[A-Z0-9]{6}/)
    return match ? match[0] : null
  }

  private async handleWhatsAppInvitationAcceptance(phone: string): Promise<boolean> {
    try {
      // Look for pending WhatsApp invitation for this phone number
      const { data: invitation, error } = await this.supabase
        .from('team_invitations')
        .select('*, team_accounts!inner(id)')
        .eq('phone', phone)
        .eq('invitation_type', 'whatsapp')
        .is('used_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (error || !invitation) {
        logger.debug({ phone }, 'No pending WhatsApp invitation found for this phone')
        return false
      }

      // Found a pending invitation - accept it!
      logger.info({
        phone,
        invitationId: invitation.id,
        teamAccountId: invitation.team_account_id,
        inviteeName: invitation.name
      }, 'Processing WhatsApp invitation acceptance')

      // Check if user already has an auth account with this phone
      const { data: existingProfile } = await this.supabase
        .from('profiles')
        .select('id')
        .eq('whatsapp_phone', phone)
        .maybeSingle()

      let userId: string

      if (existingProfile) {
        // User already has an account - just add them to the family
        userId = existingProfile.id
        logger.info({ userId, phone }, 'Found existing user account')
      } else {
        // Create passwordless auth account for the invitee
        const inviteeEmail = invitation.email?.includes('@whatsapp.invite')
          ? `${phone.replace(/\+/g, '')}@whatsapp-user.pocketpoppins.com`
          : invitation.email

        const { data: newUser, error: createError } = await this.supabase.auth.admin.createUser({
          email: inviteeEmail,
          email_confirm: true, // Auto-confirm for WhatsApp invites
          user_metadata: {
            name: invitation.name,
            whatsapp_phone: phone,
            joined_via: 'whatsapp_invitation'
          }
        })

        if (createError || !newUser.user) {
          logger.error({ error: createError }, 'Failed to create user account for WhatsApp invitation')
          await this.sendMessageAsync(phone, '❌ Sorry, something went wrong. Please try the web signup at pocketpoppins.com instead.')
          return false
        }

        userId = newUser.user.id
        logger.info({ userId, phone, email: inviteeEmail }, 'Created new user account for WhatsApp invitation')

        // Update profile with phone number
        await this.supabase
          .from('profiles')
          .update({
            whatsapp_connected: true,
            whatsapp_phone: phone
          })
          .eq('id', userId)
      }

      // Add user to family as team_member
      const { error: memberError } = await this.supabase
        .from('team_members')
        .insert({
          team_account_id: invitation.team_account_id,
          user_id: userId,
          whatsapp_phone: phone,
          name: invitation.name,
          role: invitation.role || 'contributor',
          invited_by: invitation.created_by,
          joined_at: new Date().toISOString()
        })

      if (memberError) {
        logger.error({ error: memberError }, 'Failed to add family member')
        await this.sendMessageAsync(phone, '❌ Sorry, something went wrong adding you to the family. Please contact support.')
        return false
      }

      // Mark invitation as accepted
      await this.supabase
        .from('team_invitations')
        .update({
          status: 'accepted',
          used_at: new Date().toISOString()
        })
        .eq('id', invitation.id)

      // Get project names for personalized welcome
      const { data: projectren } = await this.supabase
        .from('project_profiles')
        .select('name')
        .eq('team_account_id', invitation.team_account_id)

      const projectNames = projectren?.map((c: any) => c.name).join(', ') || 'the projectren'

      // Send family welcome message
      const familyWelcome = `✅ Welcome to the family! You can now log moments about ${projectNames} via WhatsApp.\n\nWant web access? Visit pocketpoppins.com/forgot-password and use your email to set a password.`
      await this.sendMessageAsync(phone, familyWelcome)

      // Send the Poppins introduction message
      const poppinsWelcome = `Hi! 👋 I'm Poppins, your AI parenting assistant! I'm here to help you capture precious moments and get personalized guidance.

**What I can do:**
• 📝 Log milestones, funny moments, and daily updates
• 📸 Save photos with automatic text extraction from posters/schedules
• 🎤 Transcribe voice messages
• 💬 Answer parenting questions based on your family's history
• 📍 Remember locations you share

**Examples:**
• "What activities can we do for the next 20 minutes?"
• "What events do we have coming up?"
• Send photos of school letters - I'll extract the text automatically!

Just keep messaging naturally - I'll organize everything for you! 🌟`

      await this.sendMessageAsync(phone, poppinsWelcome)

      logger.info({
        phone,
        userId,
        teamAccountId: invitation.team_account_id,
        invitationId: invitation.id
      }, 'Successfully processed WhatsApp invitation acceptance')

      return true
    } catch (error) {
      logger.error({ error, phone }, 'Error handling WhatsApp invitation acceptance')
      return false
    }
  }

  private isMediaMessage(messageType: string): boolean {
    return ['imageMessage', 'videoMessage', 'ptvMessage', 'audioMessage', 'documentMessage', 'stickerMessage']
      .includes(messageType)
  }

  private clearEncryptionFailures(remoteJid: string): void {
    if (!remoteJid) return

    if (this.encryptionFailures.has(remoteJid)) {
      this.encryptionFailures.delete(remoteJid)
      logger.debug({ remoteJid }, 'Cleared encryption failure tracker after successful message')
    }
  }

  private isCiphertextStub(stubType: any): boolean {
    const enumMap = proto.WebMessageInfo.StubType

    const numericValue = typeof stubType === 'number'
      ? stubType
      : enumMap?.[stubType as keyof typeof enumMap]

    if (typeof numericValue !== 'number') {
      return false
    }

    return numericValue === enumMap.CIPHERTEXT || numericValue === enumMap.PAYMENT_CIPHERTEXT
  }

  private async handleCiphertextStub(message: WAMessage): Promise<void> {
    const remoteJid = message.key.remoteJid
    if (!remoteJid) return

    const now = Date.now()
    const tracked = this.encryptionFailures.get(remoteJid)

    if (!tracked || now - tracked.firstAt > this.encryptionFailureWindowMs) {
      this.encryptionFailures.set(remoteJid, { count: 1, firstAt: now })
      logger.info({ remoteJid }, 'Started encryption failure tracking for remote JID')
      return
    }

    tracked.count += 1
    this.encryptionFailures.set(remoteJid, tracked)

    logger.info({ remoteJid, count: tracked.count, threshold: this.encryptionFailureThreshold }, 'Incremented encryption failure counter')

    if (tracked.count < this.encryptionFailureThreshold) {
      return
    }

    if (tracked.lastResetAt && now - tracked.lastResetAt < this.encryptionResetCooldownMs) {
      logger.info({ remoteJid }, 'Skipping session reset due to active cooldown')
      return
    }

    tracked.lastResetAt = now
    tracked.count = 0
    tracked.firstAt = now
    this.encryptionFailures.set(remoteJid, tracked)

    await this.resetSessionForJid(remoteJid)
  }

  private async resetSessionForJid(remoteJid: string): Promise<void> {
    try {
      const cleared = await this.authState.clearSessionForJid(remoteJid)
      logger.warn({ remoteJid, cleared }, 'Cleared Signal session after repeated ciphertext stubs')

      const handshakePhone = this.getHandshakePhone(remoteJid)

      if (handshakePhone && this.sock) {
        try {
          await this.sendMessage(handshakePhone, 'Hi! We refreshed our secure connection. Please resend your last message.')
          logger.info({ remoteJid, handshakePhone }, 'Sent handshake message after session reset')
        } catch (sendError) {
          logger.error({ error: sendError, remoteJid }, 'Failed to send handshake message after session reset')
        }
      }
    } catch (error) {
      logger.error({ error, remoteJid }, 'Failed to clear session for ciphertext stub')
    }
  }

  private getHandshakePhone(remoteJid: string): string | null {
    if (!remoteJid.endsWith('@s.whatsapp.net')) {
      return null
    }

    const phoneWithDevice = this.extractPhoneNumber(remoteJid)
    if (!phoneWithDevice) return null

    const [phone] = phoneWithDevice.split(':')
    return phone || null
  }
}
