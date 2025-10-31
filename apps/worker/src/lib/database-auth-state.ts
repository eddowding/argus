import * as baileys from '@whiskeysockets/baileys'
import type { AuthenticationState, SignalDataTypeMap } from '@whiskeysockets/baileys'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import pino from 'pino'

const logger = pino({ level: 'info' })

const { initAuthCreds } = baileys

export class DatabaseAuthState {
  private supabase: SupabaseClient
  private userId: string
  private creds: AuthenticationState['creds']
  private keys: any = {}

  constructor(userId: string) {
    this.userId = userId
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    this.creds = initAuthCreds()
  }

  async init(): Promise<void> {
    try {
      // Load existing session from database
      const { data, error } = await this.supabase
        .from('whatsapp_sessions')
        .select('credentials, keys')
        .eq('user_id', this.userId)
        .single()

      if (error && error.code !== 'PGRST116') {
        // PGRST116 means no rows found, which is fine for new sessions
        logger.error({ error }, 'Error loading auth state from database')
        throw error
      }

      if (data) {
        // Restore credentials if they exist
        if (data.credentials) {
          try {
            // Parse stored credentials
            const storedCreds = typeof data.credentials === 'string'
              ? JSON.parse(data.credentials)
              : data.credentials

            // Merge with initialized creds to ensure all required fields exist
            this.creds = {
              ...initAuthCreds(),
              ...storedCreds
            }

            logger.info(`Restored credentials for user ${this.userId}`)
          } catch (parseError) {
            logger.error({ error: parseError }, 'Failed to parse stored credentials')
            this.creds = initAuthCreds()
          }
        }

        // Restore keys if they exist
        if (data.keys) {
          try {
            this.keys = typeof data.keys === 'string'
              ? JSON.parse(data.keys)
              : data.keys
            logger.info(`Restored ${Object.keys(this.keys).length} key sets for user ${this.userId}`)
          } catch (parseError) {
            logger.error({ error: parseError }, 'Failed to parse stored keys')
            this.keys = {}
          }
        }
      } else {
        logger.info({ userId: this.userId }, 'No existing session found for user, starting fresh')
      }
    } catch (error) {
      logger.error({ error }, 'Failed to initialize database auth state')
      // Don't throw - allow connection to proceed with fresh state
      this.creds = initAuthCreds()
      this.keys = {}
    }
  }

  private async saveToDatabase(field: 'credentials' | 'keys', data: any): Promise<void> {
    try {
      const updateData: any = {
        user_id: this.userId,
        updated_at: new Date().toISOString()
      }

      // Serialize the data properly
      updateData[field] = JSON.stringify(data)

      const { error } = await this.supabase
        .from('whatsapp_sessions')
        .upsert(updateData)

      if (error) {
        logger.error({ error, field, userId: this.userId }, `Failed to save ${field} to database`)
        // Don't throw - allow connection to continue even if save fails
      } else {
        logger.debug(`Saved ${field} to database for user ${this.userId}`)
      }
    } catch (error) {
      logger.error({ error, field, userId: this.userId }, `Error saving ${field} to database`)
      // Don't throw - allow connection to continue
    }
  }

  async getAuthState() {
    // Initialize on first call
    if (!this.keys) {
      await this.init()
    }

    return {
      state: {
        creds: this.creds,
        keys: {
          get: (type: keyof SignalDataTypeMap, ids: string[]) => {
            const results: any = {}
            for (const id of ids) {
              const stored = this.keys[`${type}-${id}`]
              if (stored) {
                results[id] = stored
              }
            }
            return results
          },
          set: async (data: any) => {
            // Store keys in memory and database
            for (const [keyType, keyData] of Object.entries(data)) {
              for (const [keyId, keyValue] of Object.entries(keyData as any)) {
                const storageKey = `${keyType}-${keyId}`
                this.keys[storageKey] = keyValue
              }
            }
            // Save to database asynchronously
            await this.saveToDatabase('keys', this.keys)
          }
        }
      },
      saveCreds: async () => {
        await this.saveToDatabase('credentials', this.creds)
      }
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

  async saveCurrentState(): Promise<void> {
    try {
      // Save both credentials and keys to database
      logger.info(`Saving current auth state for user ${this.userId}...`)

      await Promise.all([
        this.saveToDatabase('credentials', this.creds),
        this.saveToDatabase('keys', this.keys)
      ])

      logger.info(`Auth state saved successfully for user ${this.userId}`)
    } catch (error) {
      logger.error({ error, userId: this.userId }, 'Failed to save auth state')
      // Don't throw - allow shutdown to continue
    }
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

      // Clear in-memory state
      this.creds = initAuthCreds()
      this.keys = {}

      logger.info(`Cleared auth state for user ${this.userId}`)
    } catch (error: any) {
      logger.error({ error }, 'Failed to clear auth state')
      throw error
    }
  }

  // Helper method to update credentials during connection
  updateCreds(update: Partial<AuthenticationState['creds']>): void {
    this.creds = { ...this.creds, ...update }
    // Save immediately to database
    this.saveToDatabase('credentials', this.creds).catch(err =>
      logger.error({ error: err, userId: this.userId }, 'Failed to save credential update')
    )
  }
}
