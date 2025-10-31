import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callWorker } from './worker-client'

describe('worker-client', () => {
  const originalEnv = {
    WORKER_URL: process.env.WORKER_URL,
    WORKER_API_KEY: process.env.WORKER_API_KEY
  }

  beforeEach(() => {
    process.env.WORKER_URL = 'http://localhost:3003'
    process.env.WORKER_API_KEY = 'test-api-key'
    global.fetch = vi.fn()
  })

  afterEach(() => {
    process.env.WORKER_URL = originalEnv.WORKER_URL
    process.env.WORKER_API_KEY = originalEnv.WORKER_API_KEY
    vi.restoreAllMocks()
  })

  describe('callWorker', () => {
    it('should make a request with correct URL', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/health')

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3003/health',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          })
        })
      )
    })

    it('should include Authorization header when API key is set', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/shared/status')

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-api-key'
          })
        })
      )
    })

    it('should not include Authorization header when API key is not set', async () => {
      delete process.env.WORKER_API_KEY

      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/health')

      const callArgs = mockFetch.mock.calls[0][1]
      expect(callArgs.headers).not.toHaveProperty('Authorization')
    })

    it('should use default URL when WORKER_URL is not set', async () => {
      delete process.env.WORKER_URL

      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/health')

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3003/health',
        expect.any(Object)
      )
    })

    it('should merge custom headers with defaults', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/shared/status', {
        headers: {
          'X-Custom-Header': 'custom-value'
        }
      })

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': 'Bearer test-api-key',
            'X-Custom-Header': 'custom-value'
          })
        })
      )
    })

    it('should pass through request method', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      await callWorker('/shared/reconnect', {
        method: 'POST'
      })

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: 'POST'
        })
      )
    })

    it('should pass through request body', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })

      const body = JSON.stringify({ userId: 'test-123' })

      await callWorker('/connect', {
        method: 'POST',
        body
      })

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body
        })
      )
    })

    it('should return fetch response', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        json: async () => ({ status: 'connected' })
      }

      const mockFetch = global.fetch as any
      mockFetch.mockResolvedValue(mockResponse)

      const response = await callWorker('/shared/status')

      expect(response.ok).toBe(true)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'connected' })
    })

    it('should handle network errors', async () => {
      const mockFetch = global.fetch as any
      mockFetch.mockRejectedValue(new Error('Network error'))

      await expect(callWorker('/health')).rejects.toThrow('Network error')
    })
  })
})