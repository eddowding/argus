/**
 * Authentication utilities
 */

/**
 * Check if a user is a system administrator
 * @param userEmail - The user's email address
 * @returns True if the user is a system admin
 */
export function isSystemAdmin(userEmail: string | undefined | null): boolean {
  if (!userEmail) return false

  const adminEmail = (process.env.SYSTEM_ADMIN_EMAIL || process.env.NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL)?.trim()

  if (!adminEmail) {
    console.warn('SYSTEM_ADMIN_EMAIL not configured - admin features disabled')
    return false
  }

  return userEmail.toLowerCase() === adminEmail.toLowerCase()
}