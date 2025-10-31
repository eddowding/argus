#!/usr/bin/env tsx
/**
 * Backfill Message Analysis Script
 *
 * Re-analyzes existing messages to add tags and sentiment analysis.
 * Useful after adding new tags or updating the analysis logic.
 *
 * Usage:
 *   pnpm tsx apps/worker/src/scripts/backfill-analysis.ts [--batch-size=20] [--limit=1000] [--reanalyze-all]
 *
 * Options:
 *   --batch-size=N     Process N messages per batch (default: 20)
 *   --limit=N          Process up to N messages total (default: 10000)
 *   --reanalyze-all    Re-analyze ALL messages, not just unanalyzed ones
 */

import { createClient } from '@supabase/supabase-js'
import { GeminiAnalysisService } from '../lib/gemini-analysis'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config()

const BATCH_SIZE = parseInt(process.argv.find(arg => arg.startsWith('--batch-size='))?.split('=')[1] || '20')
const LIMIT = parseInt(process.argv.find(arg => arg.startsWith('--limit='))?.split('=')[1] || '10000')
const REANALYZE_ALL = process.argv.includes('--reanalyze-all')

async function backfillAnalysis() {
  console.log('🚀 Starting message analysis backfill...')
  console.log(`Batch size: ${BATCH_SIZE}`)
  console.log(`Limit: ${LIMIT}`)
  console.log(`Mode: ${REANALYZE_ALL ? 'Re-analyze ALL messages' : 'Analyze only unanalyzed messages'}\n`)

  // Validate environment variables
  if (!process.env.GOOGLE_AI_API_KEY) {
    console.error('❌ GOOGLE_AI_API_KEY not set')
    process.exit(1)
  }

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Supabase credentials not set')
    process.exit(1)
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )

  const analysisService = new GeminiAnalysisService(
    process.env.GOOGLE_AI_API_KEY,
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )

  // Load tags into the analysis service
  await analysisService.loadTags()

  console.log('✅ Services initialized\n')

  // Get count of messages to process
  let countQuery = supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .not('content', 'is', null)
    .eq('is_ai_response', false)

  if (!REANALYZE_ALL) {
    // Only count messages without analysis
    countQuery = countQuery.is('message_analysis.message_id', null)
  }

  const { count } = await countQuery

  const totalToProcess = Math.min(count || 0, LIMIT)
  console.log(`📊 Found ${count} messages ${REANALYZE_ALL ? 'total' : 'without analysis'}`)
  console.log(`📝 Will process up to ${totalToProcess} messages\n`)

  if (totalToProcess === 0) {
    console.log('✅ All messages already have analysis!')
    return
  }

  let processed = 0
  let succeeded = 0
  let failed = 0
  let skipped = 0

  while (processed < totalToProcess) {
    // Build query for batch of messages
    let messagesQuery = supabase
      .from('messages')
      .select(`
        id,
        content,
        user_id,
        team_account_id,
        message_analysis (
          message_id
        )
      `)
      .not('content', 'is', null)
      .eq('is_ai_response', false)
      .limit(BATCH_SIZE)

    if (!REANALYZE_ALL) {
      // Only fetch messages without analysis
      messagesQuery = messagesQuery.is('message_analysis.message_id', null)
    }

    const { data: messages, error } = await messagesQuery

    if (error) {
      console.error('❌ Error fetching messages:', error)
      break
    }

    if (!messages || messages.length === 0) {
      console.log('\n✅ No more messages to process')
      break
    }

    console.log(`\n🔄 Processing batch of ${messages.length} messages...`)

    // Process each message in the batch
    for (const message of messages) {
      try {
        // Skip if already has analysis and not in re-analyze mode
        if (!REANALYZE_ALL && message.message_analysis && message.message_analysis.length > 0) {
          skipped++
          processed++
          continue
        }

        // If re-analyzing, delete old analysis first and wait for it
        if (REANALYZE_ALL) {
          const { error: deleteError } = await supabase
            .from('message_analysis')
            .delete()
            .eq('message_id', message.id)

          if (deleteError) {
            console.warn(`Warning: Could not delete old analysis for ${message.id}:`, deleteError.message)
          }
        }

        // Analyze the message
        await analysisService.analyzeAndStore(
          message.id,
          message.content,
          message.user_id,
          message.team_account_id
        )

        succeeded++
        if (succeeded % 5 === 0) {
          process.stdout.write(`✓ ${succeeded} `)
        }

        processed++

        // Small delay to respect rate limits (Gemini has 15 RPM limit on free tier)
        await new Promise(resolve => setTimeout(resolve, 4000))

      } catch (err) {
        console.error(`❌ Error processing message ${message.id}:`, err)
        failed++
        processed++
      }
    }

    // Progress update
    const percentage = ((processed / totalToProcess) * 100).toFixed(1)
    console.log(`\n📈 Progress: ${processed}/${totalToProcess} (${percentage}%)`)
    console.log(`✅ Succeeded: ${succeeded} | ⏭️  Skipped: ${skipped} | ❌ Failed: ${failed}`)

    // Respect API rate limits - pause between batches
    if (processed < totalToProcess) {
      console.log('⏳ Pausing 5s before next batch...')
      await new Promise(resolve => setTimeout(resolve, 5000))
    }
  }

  console.log('\n' + '='.repeat(50))
  console.log('🎉 Backfill complete!')
  console.log(`📊 Total processed: ${processed}`)
  console.log(`✅ Successful: ${succeeded}`)
  console.log(`⏭️  Skipped: ${skipped}`)
  console.log(`❌ Failed: ${failed}`)
  console.log(`📈 Success rate: ${((succeeded / (processed - skipped || 1)) * 100).toFixed(1)}%`)
  console.log('='.repeat(50) + '\n')
}

// Run the script
backfillAnalysis()
  .then(() => {
    console.log('✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Script failed:', error)
    process.exit(1)
  })
