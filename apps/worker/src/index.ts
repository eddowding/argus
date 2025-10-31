import 'dotenv/config'
import pino from 'pino'
import { createClient } from '@supabase/supabase-js'
import { WhatsAppConnection } from './lib/whatsapp-connection'
import { SharedWhatsAppConnection } from './lib/shared-whatsapp-connection'
import { EmailService } from './lib/email-service'
import { AccountDeletionService } from './lib/account-deletion-service'
import { TeamContextGenerator } from './lib/family-context-generator'

// Validate required environment variables
const requiredEnvVars = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar])

if (missingEnvVars.length > 0) {
  console.error('Missing required environment variables:', missingEnvVars.join(', '))
  process.exit(1)
}

const logger = pino({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport: process.env.NODE_ENV === 'production' ? undefined : {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
})

// Store active connections (legacy individual connections)
const connections = new Map<string, WhatsAppConnection>()

// Shared WhatsApp connection for Argus
let sharedConnection: SharedWhatsAppConnection | null = null

// App startup status
let appReady = false
let startupError: Error | null = null

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Initialize shared connection for Argus
async function initializeSharedConnection() {
  try {
    logger.info('Initializing shared WhatsApp connection for Argus...')

    // Check if connection was active before last shutdown (for auto-reconnect after deployment)
    const { data: wasActiveData } = await supabase
      .from('system_config')
      .select('value')
      .eq('key', 'shared_connection_was_active')
      .maybeSingle()

    const wasActive = wasActiveData?.value === 'true'
    if (wasActive) {
      logger.info('🔄 Connection was active before shutdown - will attempt auto-reconnect')
    }

    // Always create the instance, even if connection fails
    // This ensures sharedConnection is never null
    sharedConnection = SharedWhatsAppConnection.getInstance()

    // Attempt to connect, but don't fail if it doesn't work initially
    try {
      await sharedConnection.connect()
      logger.info('✅ Shared WhatsApp connection initialized and connected successfully')

      // Clear the "was active" flag after successful reconnection
      if (wasActive) {
        await supabase
          .from('system_config')
          .upsert({
            key: 'shared_connection_was_active',
            value: 'false',
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' })
        logger.info('🎉 Auto-reconnection successful after deployment!')
      }
    } catch (connectionError: any) {
      logger.warn({
        error: connectionError.message,
        name: connectionError.name,
        stack: connectionError.stack?.split('\n').slice(0, 3).join('\n')
      }, 'Initial shared connection failed, but instance is available for retry')

      if (wasActive) {
        logger.warn('⚠️  Connection was active before deployment but failed to auto-reconnect')
        logger.warn('This may require manual QR scan via /shared/qr endpoint')
      }

      logger.info('Shared connection instance created, can be connected via Force Reconnect')
    }

  } catch (error: any) {
    logger.error({
      error: error.message,
      name: error.name,
      stack: error.stack?.split('\n').slice(0, 5).join('\n')
    }, 'Failed to create shared connection instance')

    // Even if getInstance fails, set startupError so health check reports it
    startupError = error
  }
}

// Legacy: Restore existing individual connections (for backward compatibility)
async function restoreConnections() {
  if (process.env.ENABLE_LEGACY_INDIVIDUAL !== 'true') {
    logger.info('Skipping legacy individual WhatsApp connections (shared mode active)')
    return
  }
  try {
    logger.info('Restoring existing individual WhatsApp connections...')

    const { data: sessions, error } = await supabase
      .from('whatsapp_sessions')
      .select('user_id, connection_status')
      .in('connection_status', ['connected', 'connecting', 'qr_pending'])
      .neq('user_id', '00000000-0000-0000-0000-000000000001') // Exclude shared connection

    if (error) {
      logger.error({ error }, 'Failed to fetch existing sessions')
      return
    }

    if (!sessions || sessions.length === 0) {
      logger.info('No existing individual sessions to restore')
      return
    }

    for (const session of sessions) {
      logger.info(`Restoring connection for user: ${session.user_id}`)

      const connection = new WhatsAppConnection(session.user_id)
      connections.set(session.user_id, connection)

      // Connect in background
      connection.connect().catch(err => {
        logger.error({ error: err, userId: session.user_id }, `Failed to restore connection for ${session.user_id}`)
        connections.delete(session.user_id)
      })
    }

    logger.info(`Restored ${sessions.length} individual connections`)
  } catch (error) {
    logger.error({ error }, 'Failed to restore individual connections')
  }
}

// Simple HTTP server for health checks and control
import { createServer } from 'http'

// Authentication middleware
function requireAuth(req: any, res: any, url: URL): boolean {
  // Public endpoints that don't require auth
  const publicEndpoints = ['/health']
  if (publicEndpoints.includes(url.pathname)) {
    return true
  }

  // Check for API key in Authorization header or x-api-key header
  const authHeader = req.headers.authorization
  const apiKeyHeader = req.headers['x-api-key']
  const expectedKey = process.env.WORKER_API_KEY

  if (!expectedKey) {
    logger.warn('WORKER_API_KEY not configured - all endpoints are unprotected')
    return true
  }

  const providedKey = authHeader?.replace('Bearer ', '') || apiKeyHeader

  if (providedKey !== expectedKey) {
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      error: 'Unauthorized',
      message: 'Valid API key required'
    }))
    return false
  }

  return true
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url!, `http://${req.headers.host}`)

  // Set CORS headers for all responses
  const allowedOrigins = [
    'http://localhost:3000',
    'https://localhost:3000',
    process.env.NEXT_PUBLIC_APP_URL,
    /https:\/\/.*\.vercel\.app$/
  ].filter(Boolean)

  const origin = req.headers.origin
  const isAllowedOrigin = allowedOrigins.some(allowed => {
    if (!allowed) return false
    return typeof allowed === 'string' ? allowed === origin : allowed.test(origin || '')
  })

  if (isAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin!)
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key')
  res.setHeader('Access-Control-Allow-Credentials', 'true')

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.writeHead(200)
    res.end()
    return
  }

  // Check authentication
  if (!requireAuth(req, res, url)) {
    return
  }

  // Health check endpoint
  if (url.pathname === '/health') {
    try {
      // Return unhealthy if startup failed
      if (startupError) {
        res.writeHead(503, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          status: 'unhealthy',
          error: startupError.message,
          timestamp: new Date().toISOString()
        }))
        return
      }

      // Enhanced health check with connection stability metrics
      const sharedStatus = sharedConnection ? await sharedConnection.getStatus() : 'not_initialized'
      const connectionMetrics = sharedConnection ? sharedConnection.getConnectionMetrics() : null

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        status: 'healthy',
        ready: appReady,
        individual_connections: connections.size,
        shared_connection: sharedStatus,
        connection_metrics: connectionMetrics,
        timestamp: new Date().toISOString(),
        uptime_seconds: process.uptime()
      }))
    } catch (error: any) {
      logger.error({ error }, 'Health check error')
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      }))
    }
    return
  }

  // Shared connection QR code endpoint
  if (url.pathname === '/shared/qr' && req.method === 'GET') {
    try {
      const qrCode = sharedConnection ? await sharedConnection.getQRCode() : null
      const status = sharedConnection ? await sharedConnection.getStatus() : 'disconnected'

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Surrogate-Control': 'no-store'
      })
      res.end(JSON.stringify({
        qr: qrCode,
        status
      }))
    } catch (error: any) {
      logger.error({ error }, 'Failed to get shared QR')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: error.message }))
    }
    return
  }

  // Shared connection status endpoint
  if (url.pathname === '/shared/status' && req.method === 'GET') {
    try {
      const status = sharedConnection ? await sharedConnection.getStatus() : 'disconnected'

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Surrogate-Control': 'no-store'
      })
      res.end(JSON.stringify({ status }))
    } catch (error: any) {
      logger.error({ error }, 'Failed to get shared status')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: error.message }))
    }
    return
  }

  // Shared connection disconnect endpoint
  if (url.pathname === '/shared/disconnect' && req.method === 'POST') {
    try {
      if (sharedConnection) {
        await sharedConnection.disconnect()
        logger.info('Shared WhatsApp connection disconnected via API')
      }

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ message: 'Shared connection disconnected' }))
    } catch (error: any) {
      logger.error({ error }, 'Failed to disconnect shared connection')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: error.message }))
    }
    return
  }

  // Shared connection reconnect endpoint
  if (url.pathname === '/shared/reconnect' && req.method === 'POST') {
    try {
      // If no shared connection instance, create one first
      if (!sharedConnection) {
        logger.info('No shared connection instance found, creating one for Force Reconnect')
        try {
          sharedConnection = SharedWhatsAppConnection.getInstance()
          logger.info('Shared connection instance created successfully')
        } catch (instanceError: any) {
          logger.error({
            error: instanceError.message,
            name: instanceError.name
          }, 'Failed to create shared connection instance')
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({
            error: `Failed to create connection instance: ${instanceError.message}`,
            details: instanceError.name
          }))
          return
        }
      }

      logger.info('Starting force reconnect for shared WhatsApp connection')

      // Reset reconnect attempts counter
      logger.info('Step 1: Resetting reconnect attempts counter')
      sharedConnection.resetReconnectAttempts()

      // Disconnect if connected
      logger.info('Step 2: Disconnecting existing connection')
      await sharedConnection.disconnect()

      // Wait a moment for cleanup
      logger.info('Step 3: Waiting for cleanup (1 second)')
      await new Promise(resolve => setTimeout(resolve, 1000))

      // Clear auth state to force new QR generation
      logger.info('Step 4: Clearing auth state to force new QR generation')
      await sharedConnection.clearAuthState()

      // Reconnect
      logger.info('Step 5: Initiating new connection')
      await sharedConnection.connect()

      logger.info('Shared WhatsApp connection force reconnect completed successfully via API')

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ message: 'Shared connection force reconnect initiated successfully' }))
    } catch (error: any) {
      logger.error({
        error: error.message,
        name: error.name,
        stack: error.stack?.split('\n').slice(0, 5).join('\n')
      }, 'Failed to force reconnect shared connection')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        error: `Force reconnect failed: ${error.message}`,
        details: error.name,
        suggestion: 'Check logs for detailed error information'
      }))
    }
    return
  }

  // Shared connection sync status endpoint - manually sync in-memory status to database
  if (url.pathname === '/shared/sync-status' && req.method === 'POST') {
    try {
      if (!sharedConnection) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'No shared connection instance' }))
        return
      }

      const currentStatus = await sharedConnection.getStatus()
      await sharedConnection.syncStatusToDatabase()

      logger.info(`Manually synced shared connection status to database: ${currentStatus}`)

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        message: 'Status synced to database',
        status: currentStatus
      }))
    } catch (error: any) {
      logger.error({ error }, 'Failed to sync shared connection status')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: error.message }))
    }
    return
  }

  // Send verification email endpoint
  if (url.pathname === '/send-verification' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { email, name, verificationCode } = JSON.parse(body)

        if (!email || !name || !verificationCode) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields' }))
          return
        }

        const emailService = new EmailService()
        const success = await emailService.sendPhoneVerification({
          email,
          name,
          verificationCode
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send email' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send verification email')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send welcome email endpoint
  if (url.pathname === '/send-welcome' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { email, name, projectName } = JSON.parse(body)

        if (!email || !name) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields (email and name are required)' }))
          return
        }

        const emailService = new EmailService()
        const success = await emailService.sendWelcomeEmail({
          email,
          name,
          projectName
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send welcome email' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send welcome email')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send invitation email endpoint
  if (url.pathname === '/send-invitation' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const {
          inviteeEmail,
          inviteeName,
          teamAccountId,
          inviterName,
          projectrenNames,
          invitationCode,
          role,
          signupUrl
        } = JSON.parse(body)

        if (!inviteeEmail || !inviteeName || !teamAccountId || !inviterName || !role) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields' }))
          return
        }

        const emailService = new EmailService()

        // Use the first project name for the invitation email template
        const projectName = (projectrenNames && projectrenNames.length > 0)
          ? projectrenNames[0]
          : 'your projectren'

        const success = await emailService.sendTeamInvitation({
          inviteeEmail,
          inviteeName,
          teamAccountId,
          inviterName,
          projectName,
          role,
          verificationCode: invitationCode,
          signupUrl
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send invitation email' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send invitation email')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send password reset email endpoint
  if (url.pathname === '/send-password-reset' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { email, resetUrl } = JSON.parse(body)

        if (!email || !resetUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields (email and resetUrl required)' }))
          return
        }

        const emailService = new EmailService()
        const success = await emailService.sendPasswordReset({
          email,
          resetUrl
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send password reset email' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send password reset email')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send email change confirmation endpoint
  if (url.pathname === '/send-email-change' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { email, newEmail, confirmUrl } = JSON.parse(body)

        if (!email || !newEmail || !confirmUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields (email, newEmail, and confirmUrl required)' }))
          return
        }

        const emailService = new EmailService()
        const success = await emailService.sendEmailChange({
          email,
          newEmail,
          confirmUrl
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send email change confirmation' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send email change confirmation')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send weekly summary endpoint (singular - for single family from cron)
  if (url.pathname === '/send-weekly-summary' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { teamAccountId, projectName, parentEmails, weeklyData } = JSON.parse(body)

        if (!teamAccountId || !projectName || !parentEmails || !weeklyData) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields' }))
          return
        }

        const emailService = new EmailService()
        const success = await emailService.sendWeeklySummary({
          teamAccountId,
          projectName,
          parentEmails,
          weeklyData
        })

        if (success) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true }))
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to send weekly summary' }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Failed to send weekly summary email')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Delete account endpoint
  if (url.pathname === '/delete-account' && req.method === 'DELETE') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { userId, userEmail } = JSON.parse(body)

        if (!userId || !userEmail) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields' }))
          return
        }

        const accountDeletionService = new AccountDeletionService()
        await accountDeletionService.deleteUserAccount(userId, userEmail)

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true }))
      } catch (error: any) {
        logger.error({ error }, 'Failed to delete account')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Reprocess media endpoint - generate AI description/transcription for existing media
  if (url.pathname === '/reprocess-media' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { messageId } = JSON.parse(body)

        if (!messageId) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'messageId required' }))
          return
        }

        // Import MediaAIProcessor
        const { MediaAIProcessor } = await import('./lib/media-ai-processor')

        // Check if GOOGLE_AI_API_KEY is set
        if (!process.env.GOOGLE_AI_API_KEY) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'GOOGLE_AI_API_KEY not configured' }))
          return
        }

        // Initialize AI processor
        const aiProcessor = new MediaAIProcessor(
          process.env.GOOGLE_AI_API_KEY,
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        )

        // Get media record from database
        const { data: mediaRecord, error: fetchError } = await supabase
          .from('message_media')
          .select('*')
          .eq('message_id', messageId)
          .single()

        if (fetchError || !mediaRecord) {
          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Media not found for this message' }))
          return
        }

        // Check if already processed
        if (mediaRecord.ai_processed) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({
            message: 'Media already processed',
            description: mediaRecord.description,
            transcription: mediaRecord.transcription,
            ai_model: mediaRecord.ai_model
          }))
          return
        }

        // Process media from storage
        logger.info({ messageId, mediaType: mediaRecord.media_type, filePath: mediaRecord.file_path }, 'Reprocessing media with AI')

        const result = await aiProcessor.processMediaFromStorage(
          messageId,
          mediaRecord.file_path,
          mediaRecord.media_type,
          mediaRecord.mimetype || 'application/octet-stream'
        )

        if (!result.success) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: result.error }))
          return
        }

        logger.info({ messageId, hasDescription: !!result.description, hasTranscription: !!result.transcription }, 'Media reprocessed successfully')

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          success: true,
          description: result.description,
          transcription: result.transcription,
          message: 'Media processed successfully'
        }))
      } catch (error: any) {
        logger.error({ error }, 'Failed to reprocess media')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Connect user endpoint (called by Next.js API)
  if (url.pathname === '/connect' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { userId } = JSON.parse(body)

        if (!userId) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'userId required' }))
          return
        }

        // Check if already connected
        if (connections.has(userId)) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ message: 'Already connected' }))
          return
        }

        // Create new connection
        const connection = new WhatsAppConnection(userId)
        connections.set(userId, connection)

        await connection.connect()

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'Connection initiated' }))
      } catch (error: any) {
        logger.error({ error }, 'Failed to connect user')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Disconnect user endpoint
  if (url.pathname === '/disconnect' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { userId } = JSON.parse(body)

        const connection = connections.get(userId)
        if (connection) {
          await connection.disconnect()
          connections.delete(userId)
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'Disconnected' }))
      } catch (error: any) {
        logger.error({ error }, 'Failed to disconnect user')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Update family contexts endpoint - manual trigger with detailed logging
  if (url.pathname === '/update-contexts' && req.method === 'POST') {
    try {
      logger.info('🔄 Manual trigger: Starting family context update...')

      // Check if GOOGLE_AI_API_KEY is set
      if (!process.env.GOOGLE_AI_API_KEY) {
        logger.error('❌ GOOGLE_AI_API_KEY not configured')
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'GOOGLE_AI_API_KEY not configured' }))
        return
      }

      // Initialize context generator
      const contextGenerator = new TeamContextGenerator(
        process.env.GOOGLE_AI_API_KEY,
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )

      // Check if feature is enabled
      const isEnabled = await contextGenerator.isContextFeatureEnabled()
      if (!isEnabled) {
        logger.info('⏭️  Family context feature is disabled')
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          message: 'Family context feature is disabled',
          families_updated: 0
        }))
        return
      }

      logger.info('✅ Feature enabled, fetching active families...')

      // Get active families (those with messages in last 48 hours)
      const activeFamilies = await contextGenerator.getActiveFamilies(48)
      logger.info(`📊 Found ${activeFamilies.length} active families with messages in last 48 hours`)

      if (activeFamilies.length === 0) {
        logger.info('⏭️  No active families to update')
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          message: 'No active families to update',
          families_updated: 0
        }))
        return
      }

      logger.info({
        families: activeFamilies.map(f => ({
          id: f.team_account_id,
          messages: f.message_count,
          lastMessage: f.last_message_at
        }))
      }, `🚀 Processing ${activeFamilies.length} active families`)

      // Update context for each active family
      let successCount = 0
      let errorCount = 0
      const results: any[] = []

      for (const family of activeFamilies) {
        try {
          logger.info(`⏳ Processing family ${family.team_account_id} (${family.message_count} messages)`)

          // Capture console output
          const logs: string[] = []
          const originalLog = console.log
          const originalError = console.error
          console.log = (...args: any[]) => {
            logs.push('[LOG] ' + args.join(' '))
            originalLog(...args)
          }
          console.error = (...args: any[]) => {
            logs.push('[ERROR] ' + args.join(' '))
            originalError(...args)
          }

          const success = await contextGenerator.generateAndStore(
            family.team_account_id,
            'manual_trigger'
          )

          // Restore console
          console.log = originalLog
          console.error = originalError

          if (success) {
            logger.info(`✅ Successfully generated context for family ${family.team_account_id}`)
            successCount++
            results.push({
              family_id: family.team_account_id,
              success: true,
              messages: family.message_count,
              logs: logs.slice(-5) // Last 5 log entries
            })
          } else {
            logger.warn(`⚠️  Failed to generate context for family ${family.team_account_id} (returned false)`)
            errorCount++
            results.push({
              family_id: family.team_account_id,
              success: false,
              error: 'generateAndStore returned false',
              logs // Include all logs for failed cases
            })
          }
        } catch (err: any) {
          logger.error({ error: err, familyId: family.team_account_id }, `❌ Error generating context for family ${family.team_account_id}`)
          errorCount++
          results.push({
            family_id: family.team_account_id,
            success: false,
            error: err.message,
            stack: err.stack
          })
        }
      }

      logger.info(`✅ Manual context update complete: ${successCount} succeeded, ${errorCount} failed`)

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        message: 'Context update complete',
        total_families: activeFamilies.length,
        success: successCount,
        errors: errorCount,
        results
      }))
    } catch (error: any) {
      logger.error({ error, message: error.message, stack: error.stack }, '❌ Failed to update family contexts')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        error: error.message,
        stack: error.stack
      }))
    }
    return
  }

  // Send weekly summaries endpoint
  if (url.pathname === '/send-weekly-summaries' && req.method === 'POST') {
    try {
      // Check if feature is enabled
      const { data: featureFlag } = await supabase
        .from('system_config')
        .select('value')
        .eq('key', 'feature_weekly_summaries_enabled')
        .maybeSingle()

      if (featureFlag?.value !== 'true') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          message: 'Weekly summaries feature is disabled',
          emails_sent: 0
        }))
        return
      }

      // Get families eligible for weekly summary
      const { data: families, error: familiesError } = await supabase
        .rpc('get_families_for_weekly_summary')

      if (familiesError) {
        logger.error({ error: familiesError }, 'Failed to get families for weekly summary')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: familiesError.message }))
        return
      }

      if (!families || families.length === 0) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          message: 'No families with activity in the last 7 days',
          emails_sent: 0
        }))
        return
      }

      logger.info(`Processing weekly summaries for ${families.length} families`)

      const emailService = new EmailService()
      let successCount = 0
      let errorCount = 0

      for (const family of families) {
        try {
          // Get weekly stats
          const { data: stats, error: statsError } = await supabase
            .rpc('get_weekly_family_stats', { p_team_account_id: family.team_account_id })

          if (statsError || !stats || stats.length === 0) {
            logger.error({ error: statsError, familyId: family.team_account_id }, 'Failed to get weekly stats')
            errorCount++
            continue
          }

          const weeklyStats = stats[0]

          // Get milestones
          const { data: milestones, error: milestonesError } = await supabase
            .rpc('get_weekly_milestones', { p_team_account_id: family.team_account_id, p_limit: 10 })

          if (milestonesError) {
            logger.error({ error: milestonesError, familyId: family.team_account_id }, 'Failed to get milestones')
          }

          // Get activities
          const { data: activities, error: activitiesError } = await supabase
            .rpc('get_weekly_activities', { p_team_account_id: family.team_account_id, p_limit: 5 })

          if (activitiesError) {
            logger.error({ error: activitiesError, familyId: family.team_account_id }, 'Failed to get activities')
          }

          // Get parent emails
          const { data: parentEmails, error: emailsError } = await supabase
            .rpc('get_family_parent_emails', { p_team_account_id: family.team_account_id })

          if (emailsError || !parentEmails || parentEmails.length === 0) {
            logger.error({ error: emailsError, familyId: family.team_account_id }, 'Failed to get parent emails')
            errorCount++
            continue
          }

          // Prepare weekly data
          const weeklyData = {
            milestones: milestones || [],
            activities: activities || [],
            photos: weeklyStats.photo_count || 0,
            totalMoments: weeklyStats.total_moments || 0,
            startDate: weeklyStats.week_start,
            endDate: weeklyStats.week_end
          }

          // Send email to all parents
          const emailSuccess = await emailService.sendWeeklySummary({
            teamAccountId: family.team_account_id,
            projectName: family.project_name,
            parentEmails: parentEmails.map((p: any) => p.email),
            weeklyData
          })

          if (emailSuccess) {
            successCount++
            logger.info({
              familyId: family.team_account_id,
              projectName: family.project_name,
              recipientCount: parentEmails.length
            }, 'Weekly summary sent successfully')
          } else {
            errorCount++
          }
        } catch (err: any) {
          logger.error({ error: err, familyId: family.team_account_id }, 'Error sending weekly summary')
          errorCount++
        }
      }

      logger.info(`Weekly summary batch complete: ${successCount} succeeded, ${errorCount} failed`)

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        message: 'Weekly summaries sent',
        total_families: families.length,
        success: successCount,
        errors: errorCount
      }))
    } catch (error: any) {
      logger.error({ error }, 'Failed to send weekly summaries')
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: error.message }))
    }
    return
  }

  // Process question endpoint - run question-answering pipeline on a message
  if (url.pathname === '/api/process-question' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { messageId, messageContent, teamContext } = JSON.parse(body)

        if (!messageId || !messageContent || !teamContext) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields (messageId, messageContent, teamContext required)' }))
          return
        }

        // Check if GOOGLE_AI_API_KEY is set
        if (!process.env.GOOGLE_AI_API_KEY) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'GOOGLE_AI_API_KEY not configured' }))
          return
        }

        // Import QuestionPipeline
        const { QuestionPipeline } = await import('./lib/question-pipeline')

        // Initialize pipeline
        const pipeline = new QuestionPipeline(
          process.env.GOOGLE_AI_API_KEY,
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        )

        logger.info({ messageId, teamAccountId: teamContext.teamAccountId }, 'Processing question via API')

        // Process the question
        const answer = await pipeline.process(
          messageId,
          messageContent,
          teamContext
        )

        if (!answer) {
          // Not a question, or processing failed
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({
            isQuestion: false,
            answer: null
          }))
          return
        }

        // Store the answer as a message
        const { error: insertError } = await supabase
          .from('messages')
          .insert({
            id: `ai_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            team_account_id: teamContext.teamAccountId,
            user_id: '00000000-0000-0000-0000-000000000001', // AI system user
            sender: 'Argus AI',
            recipient: teamContext.teamAccountId,
            content: answer.text,
            message_type: 'general',
            timestamp: new Date().toISOString(),
            is_from_me: false,
            is_ai_response: true,
            response_to_message_id: messageId,
            answer_metadata: {
              confidence_score: answer.confidence,
              sources_used: answer.sourcesUsed,
              model: answer.metadata.model,
              generated_at: answer.metadata.generatedAt
            }
          })

        if (insertError) {
          logger.error({ error: insertError, messageId }, 'Failed to store AI answer')
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Failed to store answer' }))
          return
        }

        logger.info({
          messageId,
          confidence: answer.confidence,
          sourcesUsed: answer.sourcesUsed.length
        }, 'Question processed and answer stored successfully')

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          isQuestion: true,
          answer: {
            text: answer.text,
            confidence: answer.confidence,
            sourcesUsed: answer.sourcesUsed,
            metadata: answer.metadata
          }
        }))
      } catch (error: any) {
        logger.error({ error }, 'Error processing question via API')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // Send WhatsApp message endpoint (for invitations, notifications, etc.)
  if (url.pathname === '/send-message' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => body += chunk.toString())
    req.on('end', async () => {
      try {
        const { phone, message } = JSON.parse(body)

        if (!phone || !message) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Missing required fields (phone and message required)' }))
          return
        }

        // Check if shared connection is available
        if (!sharedConnection) {
          res.writeHead(503, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'WhatsApp connection not initialized' }))
          return
        }

        const status = await sharedConnection.getStatus()
        if (status !== 'connected') {
          res.writeHead(503, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: `WhatsApp not connected (status: ${status})` }))
          return
        }

        // Send message via shared connection (fire and forget)
        // We use sendMessage directly for immediate feedback, not sendMessageAsync
        try {
          // Access the private sendMessage method via reflection
          // Actually, let's just call it synchronously but with timeout
          const sendPromise = (sharedConnection as any).sendMessage(phone, message, 30000)

          // Wait up to 10 seconds for send confirmation
          const result = await Promise.race([
            sendPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Send timeout')), 10000))
          ])

          logger.info({ phone, messageLength: message.length }, 'WhatsApp message sent successfully via API')

          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, message: 'Message sent successfully' }))
        } catch (sendError: any) {
          logger.error({ error: sendError, phone }, 'Failed to send WhatsApp message via API')
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: `Failed to send message: ${sendError.message}` }))
        }
      } catch (error: any) {
        logger.error({ error }, 'Error in /send-message endpoint')
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: error.message }))
      }
    })
    return
  }

  // 404 for other routes
  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not found' }))
})

const PORT = process.env.PORT || process.env.WORKER_PORT || 3003

server.listen(PORT, async () => {
  logger.info(`Worker server running on port ${PORT}`)

  try {
    // Initialize shared connection first
    await initializeSharedConnection()

    // Restore existing individual connections (legacy)
    await restoreConnections()

    // Log successful initialization with deployment info
    logger.info('='.repeat(60))
    logger.info('WhatsApp Worker Service Started Successfully')
    logger.info('Session Persistence: Database-based (survives deployments)')
    logger.info({ status: sharedConnection ? await sharedConnection.getStatus() : 'not_initialized' }, 'Shared Connection Status')
    logger.info({ count: connections.size }, 'Individual Connections')
    logger.info('='.repeat(60))

    // Mark app as ready
    appReady = true
    logger.info('Worker service initialization completed successfully')

    // Start hourly family context update job
    if (process.env.GOOGLE_AI_API_KEY) {
      const updateIntervalMs = 60 * 60 * 1000 // 1 hour in milliseconds

      setInterval(async () => {
        try {
          logger.info('🔄 Starting scheduled family context update...')

          const contextGenerator = new TeamContextGenerator(
            process.env.GOOGLE_AI_API_KEY!,
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
          )

          // Check if feature is enabled
          const isEnabled = await contextGenerator.isContextFeatureEnabled()
          if (!isEnabled) {
            logger.info('⏭️  Family context feature is disabled, skipping scheduled update')
            return
          }

          logger.info('✅ Family context feature is enabled, fetching active families...')

          // Get active families
          const activeFamilies = await contextGenerator.getActiveFamilies(48)
          logger.info(`📊 Found ${activeFamilies.length} active families with messages in last 48 hours`)

          if (activeFamilies.length === 0) {
            logger.info('⏭️  No active families to update')
            return
          }

          logger.info({
            families: activeFamilies.map(f => ({
              id: f.team_account_id,
              messages: f.message_count,
              lastMessage: f.last_message_at
            }))
          }, `🚀 Updating context for ${activeFamilies.length} active families`)

          // Update context for each family
          let successCount = 0
          let errorCount = 0

          for (const family of activeFamilies) {
            try {
              logger.info(`⏳ Generating context for family ${family.team_account_id} (${family.message_count} messages)`)
              const success = await contextGenerator.generateAndStore(
                family.team_account_id,
                'hourly_update'
              )
              if (success) {
                logger.info(`✅ Successfully generated context for family ${family.team_account_id}`)
                successCount++
              } else {
                logger.warn(`⚠️  Failed to generate context for family ${family.team_account_id} (returned false)`)
                errorCount++
              }
            } catch (err) {
              logger.error({ error: err, familyId: family.team_account_id }, `❌ Error generating context for family ${family.team_account_id}`)
              errorCount++
            }
          }

          logger.info(`✅ Scheduled context update complete: ${successCount} succeeded, ${errorCount} failed`)
        } catch (error: any) {
          logger.error({ error, message: error.message, stack: error.stack }, '❌ Failed to run scheduled family context update')
        }
      }, updateIntervalMs)

      logger.info('Hourly family context update job started')
    } else {
      logger.warn('GOOGLE_AI_API_KEY not set, family context updates will not run')
    }

    // Start weekly summary email job (every Sunday at 6pm)
    // Use a helper function to calculate time until next Sunday 6pm
    const scheduleWeeklySummary = () => {
      const now = new Date()
      const nextSunday = new Date(now)

      // Get next Sunday
      const daysUntilSunday = (7 - now.getDay()) % 7
      nextSunday.setDate(now.getDate() + (daysUntilSunday === 0 ? 7 : daysUntilSunday))

      // Set to 6pm
      nextSunday.setHours(18, 0, 0, 0)

      // If we're already past Sunday 6pm this week, schedule for next week
      if (nextSunday <= now) {
        nextSunday.setDate(nextSunday.getDate() + 7)
      }

      const msUntilNextRun = nextSunday.getTime() - now.getTime()

      logger.info(`Next weekly summary scheduled for ${nextSunday.toISOString()} (in ${Math.round(msUntilNextRun / 1000 / 60 / 60)} hours)`)

      setTimeout(async () => {
        try {
          logger.info('Starting scheduled weekly summary emails...')

          // Check if feature is enabled
          const { data: featureFlag } = await supabase
            .from('system_config')
            .select('value')
            .eq('key', 'feature_weekly_summaries_enabled')
            .maybeSingle()

          if (featureFlag?.value !== 'true') {
            logger.info('Weekly summaries feature is disabled, skipping scheduled send')
            // Schedule next week
            scheduleWeeklySummary()
            return
          }

          // Get families eligible for weekly summary
          const { data: families, error: familiesError } = await supabase
            .rpc('get_families_for_weekly_summary')

          if (familiesError || !families || families.length === 0) {
            logger.info('No families to send weekly summaries to')
            // Schedule next week
            scheduleWeeklySummary()
            return
          }

          logger.info(`Sending weekly summaries to ${families.length} families`)

          const emailService = new EmailService()
          let successCount = 0
          let errorCount = 0

          for (const family of families) {
            try {
              // Get weekly stats
              const { data: stats } = await supabase
                .rpc('get_weekly_family_stats', { p_team_account_id: family.team_account_id })

              if (!stats || stats.length === 0) continue

              const weeklyStats = stats[0]

              // Get milestones and activities
              const { data: milestones } = await supabase
                .rpc('get_weekly_milestones', { p_team_account_id: family.team_account_id, p_limit: 10 })
              const { data: activities } = await supabase
                .rpc('get_weekly_activities', { p_team_account_id: family.team_account_id, p_limit: 5 })

              // Get parent emails
              const { data: parentEmails } = await supabase
                .rpc('get_family_parent_emails', { p_team_account_id: family.team_account_id })

              if (!parentEmails || parentEmails.length === 0) continue

              // Prepare and send
              const weeklyData = {
                milestones: milestones || [],
                activities: activities || [],
                photos: weeklyStats.photo_count || 0,
                totalMoments: weeklyStats.total_moments || 0,
                startDate: weeklyStats.week_start,
                endDate: weeklyStats.week_end
              }

              const emailSuccess = await emailService.sendWeeklySummary({
                teamAccountId: family.team_account_id,
                projectName: family.project_name,
                parentEmails: parentEmails.map((p: any) => p.email),
                weeklyData
              })

              if (emailSuccess) successCount++
              else errorCount++
            } catch (err) {
              logger.error({ error: err, familyId: family.team_account_id }, 'Error sending scheduled weekly summary')
              errorCount++
            }
          }

          logger.info(`Scheduled weekly summary complete: ${successCount} succeeded, ${errorCount} failed`)
        } catch (error: any) {
          logger.error({ error }, 'Failed to run scheduled weekly summary')
        }

        // Schedule next week
        scheduleWeeklySummary()
      }, msUntilNextRun)
    }

    // Start the weekly summary schedule
    scheduleWeeklySummary()
    logger.info('Weekly summary email job scheduled (every Sunday at 6pm)')

    // Start daily password reset token cleanup job (every day at 2am)
    const scheduleTokenCleanup = () => {
      const now = new Date()
      const next2am = new Date(now)

      // Set to 2am tomorrow
      next2am.setHours(2, 0, 0, 0)
      if (next2am <= now) {
        next2am.setDate(next2am.getDate() + 1)
      }

      const msUntilCleanup = next2am.getTime() - now.getTime()

      logger.info(`Next password reset token cleanup scheduled for ${next2am.toISOString()} (in ${Math.round(msUntilCleanup / 1000 / 60 / 60)} hours)`)

      setTimeout(async () => {
        try {
          logger.info('🧹 Starting password reset token cleanup...')

          const { data: cleanupResult, error: cleanupError } = await supabase
            .rpc('cleanup_expired_password_reset_tokens')

          if (cleanupError) {
            logger.error({ error: cleanupError }, 'Failed to cleanup password reset tokens')
          } else {
            logger.info(`✅ Token cleanup complete: ${cleanupResult || 0} tokens removed`)
          }
        } catch (error: any) {
          logger.error({ error }, 'Error running token cleanup job')
        }

        // Schedule next cleanup
        scheduleTokenCleanup()
      }, msUntilCleanup)
    }

    scheduleTokenCleanup()
    logger.info('Daily password reset token cleanup job scheduled (every day at 2am)')

  } catch (error: any) {
    logger.error({ error }, 'Failed to initialize worker service')
    startupError = error
    // Don't exit - let health check report the error
  }
})

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down gracefully... Session state will be preserved.')

  // Disconnect shared connection gracefully
  if (sharedConnection) {
    logger.info('Saving shared connection state before shutdown...')
    try {
      // The disconnect method will save the current state automatically
      await sharedConnection.disconnect()
      logger.info('Shared connection state saved successfully')
    } catch (error) {
      logger.error({ error }, 'Error saving shared connection state')
    }
  }

  // Disconnect individual connections gracefully
  for (const [userId, connection] of connections) {
    logger.info(`Saving connection state for user ${userId}...`)
    try {
      await connection.disconnect()
      logger.info(`Connection state saved for user ${userId}`)
    } catch (error) {
      logger.error({ error, userId }, `Error saving connection state for user ${userId}`)
    }
  }

  server.close(() => {
    logger.info('Server closed. Session state has been preserved in database.')
    logger.info('Sessions will be restored on next deployment.')
    process.exit(0)
  })
})

// Handle SIGTERM for container deployments (Railway restarts)
process.on('SIGTERM', async () => {
  logger.info('⚠️  Received SIGTERM - Railway is restarting worker for deployment')
  logger.info('📦 Preserving WhatsApp connection state for seamless reconnection...')

  // Disconnect shared connection gracefully (saves auth state)
  if (sharedConnection) {
    try {
      const status = await sharedConnection.getStatus()
      logger.info(`Current connection status before shutdown: ${status}`)

      // Save a flag indicating we were connected before shutdown
      if (status === 'connected') {
        await supabase
          .from('system_config')
          .upsert({
            key: 'shared_connection_was_active',
            value: 'true',
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' })
        logger.info('✅ Marked connection as active - will auto-reconnect after restart')
      }

      await sharedConnection.disconnect()
      logger.info('✅ WhatsApp connection state saved successfully')
    } catch (error) {
      logger.error({ error }, 'Error during SIGTERM shutdown')
    }
  }

  // Disconnect individual connections
  for (const [userId, connection] of connections) {
    try {
      await connection.disconnect()
    } catch (error) {
      logger.error({ error, userId }, `Error disconnecting user ${userId}`)
    }
  }

  server.close(() => {
    logger.info('✅ Server closed gracefully - ready for restart')
    process.exit(0)
  })
})
