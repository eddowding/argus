import * as baileys from '@whiskeysockets/baileys'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import pino from 'pino'

const logger = pino({ level: 'info' })

const { initAuthCreds, useMultiFileAuthState } = baileys

export class SupabaseAuthState {
  private supabase: SupabaseClient
  private userId: string

  constructor(userId: string) {
    this.userId = userId
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }

  async saveCredentials(creds: any): Promise<void> {
    try {
      await this.supabase
        .from('whatsapp_sessions')
        .upsert({
          user_id: this.userId,
          credentials: creds,
          updated_at: new Date().toISOString()
        })
    } catch (error: any) {
      logger.error({ error, userId: this.userId }, 'Failed to save credentials')
    }
  }

  async saveKeys(keys: any): Promise<void> {
    try {
      await this.supabase
        .from('whatsapp_sessions')
        .update({
          keys,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', this.userId)
    } catch (error: any) {
      logger.error({ error, userId: this.userId }, 'Failed to save keys')
    }
  }

  async updateConnectionStatus(status: string): Promise<void> {
    try {
      const result = await this.supabase
        .from('whatsapp_sessions')
        .upsert({
          user_id: this.userId,
          connection_status: status,
          last_connected: status === 'connected' ? new Date().toISOString() : null,
          updated_at: new Date().toISOString()
        })

      if (result.error) {
        logger.error({ error: result.error, userId: this.userId, status }, 'Database error updating connection status')
      } else {
        logger.info(`Connection status updated to: ${status}`)
      }
    } catch (error: any) {
      logger.error({ error }, 'Failed to update connection status')
    }
  }

  // Simple file-based auth state for now - can be enhanced later
  async getFileAuthState() {
    const authDir = `./auth_${this.userId}`
    return await useMultiFileAuthState(authDir)
  }

  async clearAuth(): Promise<void> {
    try {
      // Clear credentials from database
      await this.supabase
        .from('whatsapp_sessions')
        .update({
          credentials: null,
          keys: null,
          connection_status: 'disconnected',
          updated_at: new Date().toISOString()
        })
        .eq('user_id', this.userId)

      // Clear auth files
      const fs = await import('fs/promises')
      const path = await import('path')
      const authDir = `./auth_${this.userId}`

      try {
        // Use fs.rm to avoid Node.js deprecation warning for recursive directory removal
        await fs.rm(authDir, { recursive: true, force: true })
        logger.info(`Cleared auth directory: ${authDir}`)
      } catch (error) {
        // Directory might not exist, which is fine
        logger.debug(`Auth directory does not exist or already cleared: ${authDir}`)
      }
    } catch (error: any) {
      logger.error({ error }, 'Failed to clear auth state')
      throw error
    }
  }
}
