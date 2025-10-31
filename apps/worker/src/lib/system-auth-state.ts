import * as baileys from '@whiskeysockets/baileys'
import type { AuthenticationState, SignalDataTypeMap } from '@whiskeysockets/baileys'
import { createClient } from '@supabase/supabase-js'
import pino from 'pino'

const logger = pino({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport: process.env.NODE_ENV === 'production' ? undefined : {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
})

const { initAuthCreds } = baileys

/**
 * System-level auth state for shared WhatsApp connection
 * Stores credentials and keys in system_config table instead of whatsapp_sessions
 * This avoids foreign key constraints since there's no system user in auth.users
 */
export class SystemAuthState {
  private supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  private creds: AuthenticationState['creds']
  private keys: any = {}

  // System config keys for storage
  private readonly CREDS_KEY = 'shared_whatsapp_credentials'
  private readonly KEYS_KEY = 'shared_whatsapp_keys'

  constructor() {
    this.creds = initAuthCreds()
  }

  async init(): Promise<void> {
    try {
      // Helper to restore Buffer objects from serialized format
      const restoreValue = (obj: any): any => {
        if (obj && typeof obj === 'object') {
          if (obj.type === 'Buffer' && obj.data) {
            return Buffer.from(obj.data, 'base64')
          } else if (Array.isArray(obj)) {
            return obj.map(restoreValue)
          } else {
            const restored: any = {}
            for (const [k, v] of Object.entries(obj)) {
              restored[k] = restoreValue(v)
            }
            return restored
          }
        }
        return obj
      }

      // Load credentials from system_config
      const { data: credsData, error: credsError } = await this.supabase
        .from('system_config')
        .select('value')
        .eq('key', this.CREDS_KEY)
        .single()

      if (!credsError && credsData?.value) {
        try {
          const parsed = JSON.parse(credsData.value)
          const storedCreds = restoreValue(parsed)
          this.creds = {
            ...initAuthCreds(),
            ...storedCreds
          }
          logger.info('Restored shared connection credentials from system_config')
        } catch (parseError) {
          logger.error({ error: parseError }, 'Failed to parse stored credentials')
          this.creds = initAuthCreds()
        }
      } else {
        logger.info('No existing shared connection credentials found, starting fresh')
      }

      // Load keys from system_config
      const { data: keysData, error: keysError } = await this.supabase
        .from('system_config')
        .select('value')
        .eq('key', this.KEYS_KEY)
        .single()

      if (!keysError && keysData?.value) {
        try {
          const parsed = JSON.parse(keysData.value)
          this.keys = restoreValue(parsed)
          logger.info(`Restored ${Object.keys(this.keys).length} key sets for shared connection`)
        } catch (parseError) {
          logger.error({ error: parseError }, 'Failed to parse stored keys')
          this.keys = {}
        }
      }
    } catch (error) {
      logger.error({ error }, 'Failed to initialize system auth state')
      // Don't throw - allow connection to proceed with fresh state
      this.creds = initAuthCreds()
      this.keys = {}
    }
  }

  private async saveToSystemConfig(key: string, value: any): Promise<void> {
    try {
      // Handle Buffer serialization properly
      const processValue = (obj: any): any => {
        if (Buffer.isBuffer(obj)) {
          return {
            type: 'Buffer',
            data: obj.toString('base64')
          }
        } else if (obj && typeof obj === 'object') {
          if (Array.isArray(obj)) {
            return obj.map(processValue)
          } else {
            const processed: any = {}
            for (const [k, v] of Object.entries(obj)) {
              processed[k] = processValue(v)
            }
            return processed
          }
        }
        return obj
      }

      const serialized = JSON.stringify(processValue(value))

      const { error } = await this.supabase
        .from('system_config')
        .upsert({
          key,
          value: serialized,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'key'
        })

      if (error) {
        logger.error({ error, key }, `Failed to save ${key} to system_config`)
      } else {
        logger.debug(`Saved ${key} to system_config`)
      }
    } catch (error) {
      logger.error({ error, key }, `Error saving ${key} to system_config`)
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
            // Handle special Baileys v7 LID keys
            if (type === 'lid-mapping' || type === 'device-index') {
              const stored = this.keys[type as string]
              return stored || {}
            }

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
            // Handle special Baileys v7 LID keys
            if (data['lid-mapping'] !== undefined) {
              this.keys['lid-mapping'] = data['lid-mapping']
              logger.debug('Stored lid-mapping for Baileys v7')
            }
            if (data['device-index'] !== undefined) {
              this.keys['device-index'] = data['device-index']
              logger.debug('Stored device-index for Baileys v7')
            }

            // Store regular keys in memory and database
            for (const [keyType, keyData] of Object.entries(data)) {
              // Skip LID keys (already handled above)
              if (keyType === 'lid-mapping' || keyType === 'device-index') continue

              for (const [keyId, keyValue] of Object.entries(keyData as any)) {
                const storageKey = `${keyType}-${keyId}`
                this.keys[storageKey] = keyValue
              }
            }
            // Save updated keys to database
            await this.saveToSystemConfig(this.KEYS_KEY, this.keys)
          }
        }
      },
      saveCreds: async () => {
        // Save credentials to database
        await this.saveToSystemConfig(this.CREDS_KEY, this.creds)
      }
    }
  }

  async updateConnectionStatus(status: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('system_config')
        .upsert({
          key: 'shared_whatsapp_status',
          value: status,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'key'
        })

      if (error) {
        logger.error({ error, status }, 'Failed to update shared connection status')
      } else {
        logger.info(`Shared connection status updated to: ${status}`)
      }
    } catch (error) {
      logger.error({ error }, 'Failed to update connection status')
    }
  }

  async saveCurrentState(): Promise<void> {
    try {
      logger.info('Saving current shared connection auth state...')

      await this.saveToSystemConfig(this.CREDS_KEY, this.creds)
      await this.saveToSystemConfig(this.KEYS_KEY, this.keys)

      logger.info('Successfully saved shared connection auth state')
    } catch (error) {
      logger.error({ error }, 'Failed to save auth state')
    }
  }

  async clearAuth(): Promise<void> {
    try {
      // Delete auth data from system_config
      await this.supabase
        .from('system_config')
        .delete()
        .in('key', [this.CREDS_KEY, this.KEYS_KEY, 'shared_whatsapp_status', 'shared_whatsapp_qr'])

      // Clear all session-related keys as well (to fix encryption issues)
      // This includes signal protocol session keys that might be causing decryption failures
      const keysToDelete: string[] = []

      // Find all session, pre-key, and sender-key entries
      for (const key in this.keys) {
        if (key.startsWith('session-') ||
            key.startsWith('pre-key-') ||
            key.startsWith('sender-key-') ||
            key.startsWith('app-state-sync-key-') ||
            key.includes('signal')) {
          keysToDelete.push(key)
        }
      }

      // Delete all found session keys
      for (const key of keysToDelete) {
        delete this.keys[key]
        logger.debug(`Deleted session key: ${key}`)
      }

      // Clear in-memory state
      this.creds = initAuthCreds()
      this.keys = {}

      logger.info('Cleared shared connection auth state and all session keys')
    } catch (error) {
      logger.error({ error }, 'Failed to clear auth state')
      throw error
    }
  }

  // Helper method to update credentials during connection
  updateCreds(update: Partial<AuthenticationState['creds']>): void {
    this.creds = { ...this.creds, ...update }
    // Save immediately to database
    this.saveToSystemConfig(this.CREDS_KEY, this.creds).catch(err =>
      logger.error({ error: err }, 'Failed to save credential update')
    )
  }

  private normalizeJidVariants(rawJid: string): string[] {
    if (!rawJid) return []

    const trimmed = rawJid.trim()
    if (!trimmed.includes('@')) return []

    const [userPart, domain] = trimmed.split('@')
    if (!userPart || !domain) return []

    const variants = new Set<string>()

    const baseUser = userPart.includes(':') ? userPart.split(':')[0] : userPart

    variants.add(`${userPart}@${domain}`)
    variants.add(`${baseUser}@${domain}`)

    if (baseUser.startsWith('+')) {
      variants.add(`${baseUser.replace('+', '')}@${domain}`)
    }

    return Array.from(variants)
  }

  async clearSessionForJid(jid: string): Promise<number> {
    const targetJids = this.normalizeJidVariants(jid)
    if (targetJids.length === 0) {
      logger.debug({ jid }, 'No valid JID variants found for session clear')
      return 0
    }

    const sessionPrefix = 'session-'
    const senderKeyPrefix = 'sender-key-'
    const appStatePrefix = 'app-state-sync-key-'

    const keysToDelete: string[] = []

    for (const key of Object.keys(this.keys ?? {})) {
      if (key.startsWith(sessionPrefix)) {
        const storedJid = key.slice(sessionPrefix.length)
        if (targetJids.includes(storedJid)) {
          keysToDelete.push(key)
        }
      } else if (key.startsWith(senderKeyPrefix)) {
        const remainder = key.slice(senderKeyPrefix.length)
        if (targetJids.some(target => remainder.includes(target))) {
          keysToDelete.push(key)
        }
      } else if (key.startsWith(appStatePrefix)) {
        const remainder = key.slice(appStatePrefix.length)
        if (targetJids.includes(remainder)) {
          keysToDelete.push(key)
        }
      }
    }

    if (keysToDelete.length === 0) {
      logger.debug({ jid, targetJids }, 'No session keys found for JID')
      return 0
    }

    for (const key of keysToDelete) {
      delete this.keys[key]
      logger.debug({ key }, 'Deleted session key entry')
    }

    await this.saveToSystemConfig(this.KEYS_KEY, this.keys)

    logger.info({ jid, variants: targetJids, deleted: keysToDelete.length }, 'Cleared session keys for JID')

    return keysToDelete.length
  }

  /**
   * Clear corrupted app-state-sync keys to fix "no previous op" errors
   * This resolves issues where app-state patches fall out of sync
   */
  async clearAppStateKeys(): Promise<number> {
    const keysToDelete: string[] = []

    for (const key of Object.keys(this.keys ?? {})) {
      if (key.startsWith('app-state-sync-key-') || key.startsWith('app-state-sync-version-')) {
        keysToDelete.push(key)
      }
    }

    if (keysToDelete.length === 0) {
      logger.debug('No app-state-sync keys found to clear')
      return 0
    }

    for (const key of keysToDelete) {
      delete this.keys[key]
      logger.debug({ key }, 'Deleted app-state key entry')
    }

    await this.saveToSystemConfig(this.KEYS_KEY, this.keys)

    logger.warn({
      deleted: keysToDelete.length
    }, 'Cleared app-state-sync keys - connection will rebuild sync state on reconnect')

    return keysToDelete.length
  }
}
