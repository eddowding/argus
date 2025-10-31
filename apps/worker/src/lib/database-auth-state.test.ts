import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DatabaseAuthState } from './database-auth-state'

// Mock pino logger first
vi.mock('pino', () => ({
  default: vi.fn(() => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn()
  }))
}))

// Mock Supabase client
const mockSupabaseClient = {
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    single: vi.fn(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis()
  })),
  auth: {
    admin: {
      deleteUser: vi.fn()
    }
  }
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => mockSupabaseClient)
}))

describe('DatabaseAuthState', () => {
  let authState: DatabaseAuthState
  const testUserId = 'test-user-123'

  beforeEach(() => {
    vi.clearAllMocks()
    authState = new DatabaseAuthState(testUserId)
  })

  describe('init', () => {
    it('should initialize with fresh credentials when no session exists', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116' } // No rows found
        })
      })

      await authState.init()

      const { state } = await authState.getAuthState()
      expect(state.creds).toBeDefined()
      expect(state.creds.noiseKey).toBeDefined()
    })

    it('should restore credentials from database', async () => {
      const mockCreds = {
        noiseKey: { private: 'test-key', public: 'test-pub' },
        signedIdentityKey: { private: 'test-identity', public: 'test-identity-pub' },
        signedPreKey: { keyId: 1, keyPair: { private: 'test-pre', public: 'test-pre-pub' } },
        registrationId: 12345,
        advSecretKey: 'test-secret',
        nextPreKeyId: 2,
        firstUnuploadedPreKeyId: 1,
        accountSettings: { unarchiveChats: false }
      }

      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            credentials: JSON.stringify(mockCreds),
            keys: JSON.stringify({})
          },
          error: null
        })
      })

      await authState.init()

      const { state } = await authState.getAuthState()
      expect(state.creds.registrationId).toBe(12345)
    })

    it('should handle database errors gracefully', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'SOME_ERROR', message: 'Database error' }
        })
      })

      // Should not throw
      await expect(authState.init()).resolves.not.toThrow()
    })

    it('should handle malformed credentials gracefully', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            credentials: 'invalid-json{',
            keys: '{}'
          },
          error: null
        })
      })

      await authState.init()

      // Should fallback to fresh credentials
      const { state } = await authState.getAuthState()
      expect(state.creds).toBeDefined()
    })
  })

  describe('updateConnectionStatus', () => {
    it('should update connection status to connected', async () => {
      const upsertMock = vi.fn().mockResolvedValue({ error: null })
      mockSupabaseClient.from.mockReturnValue({
        upsert: upsertMock
      })

      await authState.updateConnectionStatus('connected')

      expect(mockSupabaseClient.from).toHaveBeenCalledWith('whatsapp_sessions')
      expect(upsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: testUserId,
          connection_status: 'connected',
          last_connected: expect.any(String),
          updated_at: expect.any(String)
        })
      )
    })

    it('should update connection status to disconnected', async () => {
      const upsertMock = vi.fn().mockResolvedValue({ error: null })
      mockSupabaseClient.from.mockReturnValue({
        upsert: upsertMock
      })

      await authState.updateConnectionStatus('disconnected')

      expect(upsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: testUserId,
          connection_status: 'disconnected',
          last_connected: null
        })
      )
    })

    it('should handle database errors without throwing', async () => {
      mockSupabaseClient.from.mockReturnValue({
        upsert: vi.fn().mockResolvedValue({
          error: { message: 'Database error' }
        })
      })

      // Should not throw
      await expect(
        authState.updateConnectionStatus('connected')
      ).resolves.not.toThrow()
    })
  })

  describe('clearAuth', () => {
    it('should clear credentials and keys from database', async () => {
      const updateMock = vi.fn().mockReturnThis()
      const eqMock = vi.fn().mockResolvedValue({ error: null })

      mockSupabaseClient.from.mockReturnValue({
        update: updateMock,
        eq: eqMock
      })

      await authState.clearAuth()

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          credentials: null,
          keys: null,
          connection_status: 'disconnected'
        })
      )
      expect(eqMock).toHaveBeenCalledWith('user_id', testUserId)
    })

    it('should reset in-memory state', async () => {
      mockSupabaseClient.from.mockReturnValue({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ error: null })
      })

      await authState.clearAuth()

      const { state } = await authState.getAuthState()
      expect(state.creds).toBeDefined()
      expect(state.creds.noiseKey).toBeDefined() // Fresh creds
    })
  })

  describe('saveCurrentState', () => {
    it('should save both credentials and keys', async () => {
      const upsertMock = vi.fn().mockResolvedValue({ error: null })
      mockSupabaseClient.from.mockReturnValue({
        upsert: upsertMock
      })

      await authState.saveCurrentState()

      // Should be called twice (once for credentials, once for keys)
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('whatsapp_sessions')
      expect(upsertMock).toHaveBeenCalledTimes(2)
    })

    it('should not throw on save errors', async () => {
      mockSupabaseClient.from.mockReturnValue({
        upsert: vi.fn().mockRejectedValue(new Error('Database error'))
      })

      // Should not throw
      await expect(authState.saveCurrentState()).resolves.not.toThrow()
    })
  })

  describe('updateCreds', () => {
    it('should update credentials with partial data', async () => {
      const upsertMock = vi.fn().mockResolvedValue({ error: null })
      mockSupabaseClient.from.mockReturnValue({
        upsert: upsertMock
      })

      const update = { registrationId: 99999 }
      authState.updateCreds(update)

      // Give it a moment to save async
      await new Promise(resolve => setTimeout(resolve, 10))

      const { state } = await authState.getAuthState()
      expect(state.creds.registrationId).toBe(99999)
    })
  })

  describe('getAuthState - keys management', () => {
    it('should store and retrieve keys', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
        upsert: vi.fn().mockResolvedValue({ error: null })
      })

      await authState.init()
      const { state } = await authState.getAuthState()

      // Set some keys
      await state.keys.set({
        'app-state-sync-key': {
          'key-1': { keyId: 'key-1', keyData: 'data-1' }
        }
      })

      // Retrieve keys
      const retrieved = state.keys.get('app-state-sync-key', ['key-1'])
      expect(retrieved['key-1']).toEqual({ keyId: 'key-1', keyData: 'data-1' })
    })

    it('should return empty object for non-existent keys', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } })
      })

      await authState.init()
      const { state } = await authState.getAuthState()

      const retrieved = state.keys.get('app-state-sync-key', ['non-existent'])
      expect(retrieved).toEqual({})
    })
  })
})