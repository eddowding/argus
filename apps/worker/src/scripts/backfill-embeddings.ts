#!/usr/bin/env tsx
/**
 * Backfill Embeddings Script
 *
 * Generates vector embeddings for existing messages that don't have them yet.
 * Run this after applying the vector embeddings migration.
 *
 * Usage:
 *   pnpm tsx apps/worker/src/scripts/backfill-embeddings.ts [--batch-size=50] [--limit=1000]
 */

import { createClient } from '@supabase/supabase-js'
import { EmbeddingService } from '../lib/embedding-service'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config()

const BATCH_SIZE = parseInt(process.env.BACKFILL_BATCH_SIZE || '50')
const LIMIT = parseInt(process.env.BACKFILL_LIMIT || '10000')

async function backfillEmbeddings() {
  console.log('🚀 Starting embedding backfill...')
  console.log(`Batch size: ${BATCH_SIZE}`)
  console.log(`Limit: ${LIMIT}\n`)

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

  const embeddingService = new EmbeddingService(process.env.GOOGLE_AI_API_KEY)

  console.log('✅ Services initialized\n')

  // Get count of messages without embeddings
  const { count } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .is('embedding', null)
    .not('content', 'is', null)
    .eq('is_ai_response', false)

  const totalToProcess = Math.min(count || 0, LIMIT)
  console.log(`📊 Found ${count} messages without embeddings`)
  console.log(`📝 Will process up to ${totalToProcess} messages\n`)

  if (totalToProcess === 0) {
    console.log('✅ All messages already have embeddings!')
    return
  }

  let processed = 0
  let succeeded = 0
  let failed = 0

  while (processed < totalToProcess) {
    // Fetch batch of messages without embeddings
    const { data: messages, error } = await supabase
      .from('messages')
      .select('id, content')
      .is('embedding', null)
      .not('content', 'is', null)
      .eq('is_ai_response', false)
      .limit(BATCH_SIZE)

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
        const embedding = await embeddingService.generateEmbedding(message.content)

        if (embedding) {
          // Update message with embedding
          const { error: updateError } = await supabase
            .from('messages')
            .update({ embedding: JSON.stringify(embedding) })
            .eq('id', message.id)

          if (updateError) {
            console.error(`❌ Failed to update message ${message.id}:`, updateError.message)
            failed++
          } else {
            succeeded++
            if (succeeded % 10 === 0) {
              process.stdout.write(`✓ ${succeeded} `)
            }
          }
        } else {
          console.warn(`⚠️  Failed to generate embedding for message ${message.id}`)
          failed++
        }

        processed++

        // Small delay to respect rate limits
        await new Promise(resolve => setTimeout(resolve, 50))

      } catch (err) {
        console.error(`❌ Error processing message ${message.id}:`, err)
        failed++
        processed++
      }
    }

    // Progress update
    const percentage = ((processed / totalToProcess) * 100).toFixed(1)
    console.log(`\n📈 Progress: ${processed}/${totalToProcess} (${percentage}%)`)
    console.log(`✅ Succeeded: ${succeeded} | ❌ Failed: ${failed}`)

    // Respect API rate limits - pause between batches
    if (processed < totalToProcess) {
      console.log('⏳ Pausing 2s before next batch...')
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
  }

  console.log('\n' + '='.repeat(50))
  console.log('🎉 Backfill complete!')
  console.log(`📊 Total processed: ${processed}`)
  console.log(`✅ Successful: ${succeeded}`)
  console.log(`❌ Failed: ${failed}`)
  console.log(`📈 Success rate: ${((succeeded / processed) * 100).toFixed(1)}%`)
  console.log('='.repeat(50) + '\n')
}

// Run the script
backfillEmbeddings()
  .then(() => {
    console.log('✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Script failed:', error)
    process.exit(1)
  })
