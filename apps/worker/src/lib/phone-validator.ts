import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

/**
 * Validates and normalizes a phone number to E.164 format
 * @param input - The phone number input (various formats accepted)
 * @returns Normalized phone number in E.164 format (+[country code][number])
 * @throws Error if phone number is invalid
 */
export function validateAndNormalizePhone(input: string | undefined | null): string {
  if (!input || typeof input !== 'string') {
    throw new Error('Phone number is required')
  }

  // Remove all non-digit characters except leading +
  const cleaned = input.trim().replace(/[^\d+]/g, '')

  // Check if it starts with +
  const hasPlus = cleaned.startsWith('+')
  const digits = cleaned.replace(/\+/g, '')

  // E.164 validation rules:
  // - Must have 7-15 digits (international standard)
  // - Should start with country code
  if (digits.length < 7 || digits.length > 15) {
    throw new Error(
      `Invalid phone number length: ${digits.length} digits. Must be 7-15 digits.`
    )
  }

  // Check for valid digits only
  if (!/^\d+$/.test(digits)) {
    throw new Error('Phone number must contain only digits')
  }

  // Normalize to E.164 format (with + prefix)
  const normalized = `+${digits}`

  logger.debug({
    input,
    normalized,
    digitCount: digits.length
  }, 'Phone number validated and normalized')

  return normalized
}

/**
 * Checks if a phone number is in valid E.164 format
 * @param phone - The phone number to check
 * @returns True if valid E.164 format
 */
export function isValidE164(phone: string | undefined | null): boolean {
  if (!phone || typeof phone !== 'string') {
    return false
  }

  // E.164 format: +[1-9][0-9]{6,14}
  const e164Regex = /^\+[1-9]\d{6,14}$/
  return e164Regex.test(phone)
}

/**
 * Extracts phone number from WhatsApp JID format
 * @param jid - WhatsApp JID (e.g., "12345678900@s.whatsapp.net")
 * @returns Normalized phone number
 */
export function extractPhoneFromJid(jid: string | undefined | null): string {
  if (!jid || typeof jid !== 'string') {
    throw new Error('JID is required')
  }

  // Extract phone number part before @
  const phonePart = jid.split('@')[0]

  // Remove device suffix if present (format: phone:device)
  const [phone] = phonePart.split(':')

  return validateAndNormalizePhone(phone)
}