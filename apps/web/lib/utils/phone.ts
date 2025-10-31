/**
 * Phone number normalization utilities for consistent formatting across the app
 */

/**
 * Normalize a phone number to E.164 format with + prefix
 * @param input Raw phone number input
 * @returns Normalized phone number (e.g., "+447775791814") or empty string if invalid
 */
export function normalizePhone(input: string): string {
  if (!input) return ''

  // Remove all non-digit characters
  const digits = input.replace(/[^0-9]/g, '')

  // Must have at least 10 digits for a valid phone number
  if (digits.length < 10) return ''

  // Add + prefix for E.164 format
  return `+${digits}`
}

/**
 * Get phone number variants for flexible database queries
 * @param phone Normalized phone number (with + prefix)
 * @returns Array of phone formats: ["+447775791814", "447775791814"]
 */
export function getPhoneVariants(phone: string): string[] {
  if (!phone) return []

  const normalized = normalizePhone(phone)
  const withoutPlus = normalized.replace(/^\+/, '')

  return [normalized, withoutPlus]
}

/**
 * Validate if a phone number is properly formatted
 * @param phone Phone number to validate
 * @returns true if valid E.164 format
 */
export function isValidPhone(phone: string): boolean {
  if (!phone) return false

  // Check E.164 format: + followed by 10-15 digits
  const e164Regex = /^\+[1-9]\d{9,14}$/
  return e164Regex.test(phone)
}

/**
 * Format phone number for display (add spacing for readability)
 * @param phone Normalized phone number
 * @returns Formatted phone for display (e.g., "+44 777 579 1814")
 */
export function formatPhoneForDisplay(phone: string): string {
  if (!phone || !isValidPhone(phone)) return phone

  // Basic formatting for UK numbers (+44)
  if (phone.startsWith('+44')) {
    const digits = phone.slice(3) // Remove "+44"
    if (digits.length === 10) {
      return `+44 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
    }
  }

  // For other countries, just add spaces every 3 digits after country code
  const match = phone.match(/^(\+\d{1,3})(\d+)$/)
  if (match) {
    const [, countryCode, number] = match
    const spacedNumber = number.replace(/(\d{3})/g, '$1 ').trim()
    return `${countryCode} ${spacedNumber}`
  }

  return phone
}