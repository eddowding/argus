import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { isSystemAdmin } from './auth'

describe('auth utilities', () => {
  describe('isSystemAdmin', () => {
    const originalEnv = process.env.SYSTEM_ADMIN_EMAIL

    beforeEach(() => {
      // Set admin email for tests
      process.env.SYSTEM_ADMIN_EMAIL = 'admin@test.com'
    })

    afterEach(() => {
      // Restore original env
      process.env.SYSTEM_ADMIN_EMAIL = originalEnv
    })

    it('should return true for exact admin email match', () => {
      expect(isSystemAdmin('admin@test.com')).toBe(true)
    })

    it('should return true for admin email with different case', () => {
      expect(isSystemAdmin('ADMIN@TEST.COM')).toBe(true)
      expect(isSystemAdmin('Admin@Test.Com')).toBe(true)
    })

    it('should return false for non-admin email', () => {
      expect(isSystemAdmin('user@test.com')).toBe(false)
      expect(isSystemAdmin('notadmin@test.com')).toBe(false)
    })

    it('should return false for null email', () => {
      expect(isSystemAdmin(null)).toBe(false)
    })

    it('should return false for undefined email', () => {
      expect(isSystemAdmin(undefined)).toBe(false)
    })

    it('should return false for empty string', () => {
      expect(isSystemAdmin('')).toBe(false)
    })

    it('should return false when SYSTEM_ADMIN_EMAIL is not configured', () => {
      delete process.env.SYSTEM_ADMIN_EMAIL
      delete process.env.NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL

      expect(isSystemAdmin('admin@test.com')).toBe(false)
    })

    it('should use NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL as fallback', () => {
      delete process.env.SYSTEM_ADMIN_EMAIL
      process.env.NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL = 'public-admin@test.com'

      expect(isSystemAdmin('public-admin@test.com')).toBe(true)
      expect(isSystemAdmin('admin@test.com')).toBe(false)
    })

    it('should prefer SYSTEM_ADMIN_EMAIL over NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL', () => {
      process.env.SYSTEM_ADMIN_EMAIL = 'admin@test.com'
      process.env.NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL = 'public-admin@test.com'

      expect(isSystemAdmin('admin@test.com')).toBe(true)
      expect(isSystemAdmin('public-admin@test.com')).toBe(false)
    })

    it('should not match similar but different emails', () => {
      expect(isSystemAdmin('admin@test.co')).toBe(false) // Missing 'm'
      expect(isSystemAdmin('admin@test.comm')).toBe(false) // Extra 'm'
      expect(isSystemAdmin('admin2@test.com')).toBe(false) // Extra character
      expect(isSystemAdmin('admin@test.com.au')).toBe(false) // Extra domain
    })

    it('should handle emails with whitespace', () => {
      expect(isSystemAdmin(' admin@test.com ')).toBe(false) // Whitespace not trimmed
    })
  })
})