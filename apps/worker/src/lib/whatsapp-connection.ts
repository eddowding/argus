import * as baileys from '@whiskeysockets/baileys'
import type { WASocket, WAMessage } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import pino from 'pino'
import { createClient } from '@supabase/supabase-js'
import { DatabaseAuthState } from './database-auth-state'
import { MediaHandler } from './media-handler'
import { RateLimiterMemory } from 'rate-limiter-flexible'
import { GeminiAnalysisService } from './gemini-analysis'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

const {
  makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers
} = baileys

export class WhatsAppConnection {
  private userId: string
  private sock: WASocket | null = null
  private supabase: any
  private authState: DatabaseAuthState
  private mediaHandler: MediaHandler
  private geminiAnalysis: GeminiAnalysisService
  private reconnectAttempts = 0
  private maxReconnectAttempts = 10
  private rateLimiter: RateLimiterMemory

  constructor(userId: string) {
    this.userId = userId
    this.authState = new DatabaseAuthState(userId)
    this.mediaHandler = new MediaHandler()
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Initialize Gemini AI analysis service
    this.geminiAnalysis = new GeminiAnalysisService(
      process.env.GEMINI_API_KEY!,
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Conservative rate limiting
    this.rateLimiter = new RateLimiterMemory({
      points: 60, // messages
      duration: 60, // per minute
      blockDuration: 60
    })
  }

  async connect(): Promise<void> {
    try {
      logger.info(`Starting WhatsApp connection for user: ${this.userId}`)

      const { version } = await fetchLatestBaileysVersion()
      logger.info(`Using Baileys version: ${version}`)

      // Initialize database auth state first
      await this.authState.init()
      const { state, saveCreds } = await this.authState.getAuthState()
      logger.info('Auth state loaded from database successfully')

      await this.authState.updateConnectionStatus('connecting')

      this.sock = makeWASocket({
        version,
        logger,
        auth: state,
        browser: Browsers.appropriate('Argus'),
        printQRInTerminal: true, // Enable for debugging
        generateHighQualityLinkPreview: false,
        syncFullHistory: false,
        getMessage: async (key) => {
          return undefined
        }
      })

      logger.info('WhatsApp socket created successfully')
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
      logger.info('Event handlers set up')

      // Load tags for Gemini analysis
      await this.geminiAnalysis.loadTags()
      logger.info('Gemini analysis tags loaded')
    } catch (error: any) {
      logger.error({ error }, 'Failed to create WhatsApp connection')
      await this.authState.updateConnectionStatus('disconnected')
      throw error
    }
  }

  private setupEventHandlers(): void {
    if (!this.sock) return

    // Handle connection updates
    this.sock.ev.on('connection.update', async (update) => {
      await this.handleConnectionUpdate(update)
    })

    // Handle messages
    this.sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return

      for (const message of messages) {
        await this.processMessage(message)
      }
    })
  }

  private async handleConnectionUpdate(update: any): Promise<void> {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      // Store QR code for frontend to display
      logger.info(`QR code received for user: ${this.userId}`)
      logger.info(`QR code length: ${qr.length}`)
      await this.authState.updateConnectionStatus('qr_pending')

      // Store QR in a temporary location for API to retrieve
      const result = await this.supabase
        .from('whatsapp_sessions')
        .upsert({
          user_id: this.userId,
          qr_code: qr,
          updated_at: new Date().toISOString()
        })

      if (result.error) {
        logger.error({ error: result.error, userId: this.userId, qrLength: qr.length }, 'Database error storing QR code')
      } else {
        logger.info('QR code stored in database successfully')
      }
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut
      const errorMessage = lastDisconnect?.error?.message || 'Unknown error'

      logger.info({ userId: this.userId, error: lastDisconnect?.error, reconnecting: shouldReconnect }, `Connection closed for user ${this.userId}`)

      await this.authState.updateConnectionStatus('disconnected')

      // Handle device removal errors - clear auth state and allow reconnection
      if (statusCode === 401 || errorMessage.includes('device_removed')) {
        logger.warn({ userId: this.userId }, 'Device removed by WhatsApp - clearing auth state to allow fresh QR code generation')
        try {
          await this.authState.clearAuth()
          logger.info({ userId: this.userId }, 'Auth state cleared after device removal')
          // Reset reconnect attempts to allow fresh connection
          this.reconnectAttempts = 0
        } catch (clearError) {
          logger.error({ error: clearError, userId: this.userId }, 'Failed to clear auth state after device removal')
        }
      }

      if (shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
        const delay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts))
        logger.info(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1})`)
        this.reconnectAttempts++
        setTimeout(() => this.connect(), delay)
      }
    } else if (connection === 'open') {
      logger.info(`Connected to WhatsApp for user: ${this.userId}`)
      this.reconnectAttempts = 0
      await this.authState.updateConnectionStatus('connected')

      // Clear QR code
      await this.supabase
        .from('whatsapp_sessions')
        .upsert({
          user_id: this.userId,
          qr_code: null,
          updated_at: new Date().toISOString()
        })
    }
  }

  private async processMessage(message: WAMessage): Promise<void> {
    try {
      const messageId = message.key.id
      const sender = message.key.participant || message.key.remoteJid || ''
      const recipient = message.key.remoteJid || ''
      const isFromMe = message.key.fromMe || false
      const timestamp = new Date((message.messageTimestamp || 0) * 1000)

      // Extract message content
      const content =
        message.message?.conversation ||
        message.message?.extendedTextMessage?.text ||
        message.message?.imageMessage?.caption ||
        message.message?.videoMessage?.caption ||
        message.message?.ptvMessage?.caption ||
        message.message?.audioMessage?.caption ||
        ''

      // Get the actual message type, handling nested structures
      let messageType = 'unknown'
      const messageContent = message.message
      if (messageContent) {
        // Debug: Log the message structure for media messages
        const messageKeys = Object.keys(messageContent)
        if (messageKeys.some(k => k.includes('Message'))) {
          logger.info({ messageKeys }, 'Message structure keys')
        }

        // Check for media messages first
        if (messageContent.imageMessage) messageType = 'imageMessage'
        else if (messageContent.videoMessage) messageType = 'videoMessage'
        else if (messageContent.ptvMessage) messageType = 'ptvMessage' // Video notes/circular videos
        else if (messageContent.audioMessage) messageType = 'audioMessage'
        else if (messageContent.documentMessage) messageType = 'documentMessage'
        else if (messageContent.stickerMessage) messageType = 'stickerMessage'
        // Check for other message types
        else if (messageContent.conversation) messageType = 'conversation'
        else if (messageContent.extendedTextMessage) messageType = 'extendedTextMessage'
        else messageType = Object.keys(messageContent)[0] || 'unknown'
      }

      // Check rate limit
      const canProceed = await this.checkRateLimit()
      if (!canProceed) {
        logger.warn(`Rate limit exceeded for user ${this.userId}`)
        return
      }

      // Store message
      await this.supabase
        .from('messages')
        .upsert({
          id: messageId,
          user_id: this.userId,
          sender,
          recipient,
          content,
          message_type: messageType,
          is_from_me: isFromMe,
          timestamp,
          raw_data: message,
          created_at: new Date().toISOString()
        }, { onConflict: 'id', ignoreDuplicates: true })

      // Process media if present (async, don't wait)
      if (this.isMediaMessage(messageType)) {
        this.mediaHandler.processMediaMessage(message, this.userId, messageId!).catch(err =>
          logger.error({ error: err }, 'Media processing failed')
        )
      }

      // Get team_account_id for the message to enable proper analysis storage
      const { data: teamMember } = await this.supabase
        .from('team_members')
        .select('team_account_id')
        .eq('user_id', this.userId)
        .maybeSingle()

      const teamAccountId = teamMember?.team_account_id || null

      // Trigger Gemini AI analysis (async, don't wait)
      if (content) {
        this.geminiAnalysis.analyzeAndStore(
          messageId!,
          content,
          this.userId,
          teamAccountId
        ).catch(err =>
          logger.error({ error: err, messageId }, 'Gemini analysis failed')
        )
      }

      logger.info(`Message saved: ${messageId} for user ${this.userId}`)
    } catch (error: any) {
      logger.error({ error }, 'Failed to process message')
    }
  }

  private async checkRateLimit(): Promise<boolean> {
    try {
      await this.rateLimiter.consume(this.userId, 1)
      return true
    } catch {
      return false
    }
  }

  async disconnect(): Promise<void> {
    if (this.sock) {
      // Save current auth state before disconnecting
      await this.authState.saveCurrentState()

      this.sock.end(undefined)
      this.sock = null
      await this.authState.updateConnectionStatus('disconnected')

      logger.info(`WhatsApp connection for user ${this.userId} disconnected. State preserved.`)
    }
  }

  async getQRCode(): Promise<string | null> {
    const { data } = await this.supabase
      .from('whatsapp_sessions')
      .select('qr_code')
      .eq('user_id', this.userId)
      .single()

    return data?.qr_code || null
  }

  async getStatus(): Promise<string> {
    const { data } = await this.supabase
      .from('whatsapp_sessions')
      .select('connection_status')
      .eq('user_id', this.userId)
      .single()

    return data?.connection_status || 'disconnected'
  }

  private isMediaMessage(messageType: string): boolean {
    return ['imageMessage', 'videoMessage', 'ptvMessage', 'audioMessage', 'documentMessage', 'stickerMessage']
      .includes(messageType)
  }
}
