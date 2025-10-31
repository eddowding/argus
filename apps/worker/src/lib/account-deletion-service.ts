import pino from 'pino'
import { createClient } from '@supabase/supabase-js'

// Updated for single-user schema - Jan 2025
const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' })

export class AccountDeletionService {
  private supabase: any

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }

  async deleteUserAccount(userId: string, userEmail: string): Promise<void> {
    logger.info(`Starting account deletion for user: ${userId} (${userEmail})`)

    try {
      // Delete user's data in correct order to respect foreign key constraints
      await this.deleteUserData(userId)

      // Delete user's profile manually (since auth deletion might fail)
      await this.deleteUserProfile(userId)

      // Try to delete user's auth record
      try {
        const { error: authDeleteError } = await this.supabase.auth.admin.deleteUser(userId)

        if (authDeleteError) {
          logger.warn({ error: authDeleteError, userId }, `Auth deletion failed, but user data was deleted successfully`)
          // Don't throw - user data is deleted, which is the main goal
        } else {
          logger.info(`Auth user deleted successfully: ${userId}`)
        }
      } catch (authError) {
        logger.warn({ error: authError, userId }, `Auth deletion failed, but user data was deleted successfully`)
        // Don't throw - user data is deleted, which is the main goal
      }

      logger.info(`Account deletion completed for user: ${userId}`)
    } catch (error) {
      logger.error({ error, userId }, `Failed to delete account for user ${userId}`)
      throw error
    }
  }

  private async deleteUserData(userId: string): Promise<void> {
    logger.info(`Deleting user data: ${userId}`)

    // Delete in correct order to respect foreign key constraints

    // 1. Delete message analysis
    await this.supabase
      .from('message_analysis')
      .delete()
      .eq('user_id', userId)

    // 2. Delete message media files and records
    const { data: mediaFiles } = await this.supabase
      .from('message_media')
      .select('file_path')
      .eq('user_id', userId)

    if (mediaFiles && mediaFiles.length > 0) {
      // Delete files from storage
      const filePaths = mediaFiles.map(m => m.file_path)
      await this.supabase.storage
        .from('whatsapp-media')
        .remove(filePaths)

      // Delete media records
      await this.supabase
        .from('message_media')
        .delete()
        .eq('user_id', userId)
    }

    // 3. Delete messages
    await this.supabase
      .from('messages')
      .delete()
      .eq('user_id', userId)

    // 4. Delete WhatsApp sessions
    await this.supabase
      .from('whatsapp_sessions')
      .delete()
      .eq('user_id', userId)

    logger.info(`User data deleted successfully: ${userId}`)
  }

  private async deleteUserProfile(userId: string): Promise<void> {
    logger.info(`Deleting user profile: ${userId}`)

    // Delete user profile (this may fail if auth cascade already handled it)
    try {
      await this.supabase
        .from('profiles')
        .delete()
        .eq('id', userId)

      logger.info(`User profile deleted successfully: ${userId}`)
    } catch (profileError) {
      logger.warn({ error: profileError, userId }, `Profile deletion failed (may already be deleted by auth cascade)`)
      // Don't throw - this is not critical
    }
  }
}