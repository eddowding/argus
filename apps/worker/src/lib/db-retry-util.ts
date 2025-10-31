/**
 * Database Retry Utility
 *
 * Provides exponential backoff retry logic for transient database failures.
 * Prevents message loss from temporary connectivity issues.
 *
 * Usage:
 * ```typescript
 * const result = await retryDatabaseOperation(() =>
 *   supabase.from('messages').upsert(messageData)
 * )
 * ```
 */

import pino from 'pino'

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

export interface RetryOptions {
  maxAttempts?: number
  baseDelayMs?: number
  maxDelayMs?: number
  operationName?: string
}

/**
 * Retries a database operation with exponential backoff
 *
 * @param operation - Async function to retry
 * @param options - Retry configuration
 * @returns Result from successful operation or throws final error
 *
 * @example
 * ```typescript
 * const { error } = await retryDatabaseOperation(
 *   () => supabase.from('messages').upsert(data),
 *   { maxAttempts: 3, operationName: 'message-upsert' }
 * )
 * ```
 */
export async function retryDatabaseOperation<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 1000,
    maxDelayMs = 10000,
    operationName = 'database-operation'
  } = options

  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logger.debug(
        { attempt, maxAttempts, operationName },
        'Executing database operation'
      )

      const result = await operation()

      // Success on first try
      if (attempt === 1) {
        logger.debug({ operationName }, 'Database operation succeeded')
        return result
      }

      // Success after retries
      logger.info(
        { attempt, operationName },
        `✅ Database operation succeeded after ${attempt} attempt(s)`
      )
      return result
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      // Don't retry on the last attempt
      if (attempt === maxAttempts) {
        logger.error(
          {
            error: lastError.message,
            attempt,
            maxAttempts,
            operationName,
            stack: lastError.stack?.split('\n').slice(0, 3).join('\n')
          },
          `❌ Database operation failed after ${maxAttempts} attempt(s)`
        )
        throw lastError
      }

      // Calculate exponential backoff delay
      // Formula: min(baseDelay * 2^(attempt-1), maxDelayMs)
      // Example: 1s, 2s, 4s (capped at 10s)
      const exponentialDelay = baseDelayMs * Math.pow(2, attempt - 1)
      const delayMs = Math.min(exponentialDelay, maxDelayMs)

      logger.warn(
        {
          error: lastError.message,
          attempt,
          nextAttempt: attempt + 1,
          delayMs,
          operationName
        },
        `⏳ Retrying database operation in ${delayMs}ms`
      )

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delayMs))
    }
  }

  // Should never reach here, but satisfy TypeScript
  throw lastError || new Error('Database operation failed unexpectedly')
}

/**
 * Specialized retry for Supabase upsert operations
 *
 * @param supabaseClient - Supabase client instance
 * @param table - Table name
 * @param data - Data to upsert
 * @param options - Upsert-specific options
 * @returns Supabase response or throws error after retries
 */
export async function retrySupabaseUpsert<T extends Record<string, any>>(
  supabaseClient: any,
  table: string,
  data: T,
  options: RetryOptions & { onConflict?: string; ignoreDuplicates?: boolean } = {}
) {
  const { onConflict = 'id', ignoreDuplicates = true, ...retryOptions } = options

  return retryDatabaseOperation(
    () => supabaseClient
      .from(table)
      .upsert(data, { onConflict, ignoreDuplicates })
      .select(), // Return inserted data for debugging
    {
      operationName: `upsert-${table}`,
      ...retryOptions
    }
  )
}

/**
 * Specialized retry for Supabase insert operations
 *
 * @param supabaseClient - Supabase client instance
 * @param table - Table name
 * @param data - Data to insert
 * @param options - Insert-specific options
 * @returns Supabase response or throws error after retries
 */
export async function retrySupabaseInsert<T extends Record<string, any>>(
  supabaseClient: any,
  table: string,
  data: T,
  options: RetryOptions = {}
) {
  return retryDatabaseOperation(
    () => supabaseClient
      .from(table)
      .insert(data)
      .select(), // Return inserted data for debugging
    {
      operationName: `insert-${table}`,
      ...options
    }
  )
}

/**
 * Test utility: Simulate a transient failure (for testing retry logic)
 *
 * @param successOnAttempt - Which attempt should succeed (1-indexed)
 * @returns Function that fails until specified attempt
 */
export function createFailingOperation(successOnAttempt: number = 2) {
  let attempts = 0
  return async () => {
    attempts++
    if (attempts < successOnAttempt) {
      throw new Error(`Simulated transient failure (attempt ${attempts})`)
    }
    return { success: true, attempt: attempts }
  }
}
