#!/usr/bin/env tsx
/**
 * Script to check and optionally set feature flags in the system_config table
 */

import { createClient } from '@supabase/supabase-js'
import 'dotenv/config'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkFeatureFlags() {
  console.log('🔍 Checking feature flags in system_config table...\n')

  // Check question answering feature flag
  const { data: qaFlag, error: qaError } = await supabase
    .from('system_config')
    .select('*')
    .eq('key', 'feature_question_answering_enabled')
    .single()

  if (qaError) {
    if (qaError.code === 'PGRST116') {
      console.log('❌ feature_question_answering_enabled flag NOT FOUND in database')
      console.log('   This means the feature is using the default value (enabled)')
      console.log('\n💡 To explicitly set this flag, run:')
      console.log('   INSERT INTO system_config (key, value) VALUES (\'feature_question_answering_enabled\', \'true\');')
    } else {
      console.error('❌ Error checking feature flag:', qaError.message)
    }
  } else {
    const isEnabled = qaFlag.value === 'true' || qaFlag.value === true
    console.log(`${isEnabled ? '✅' : '❌'} feature_question_answering_enabled: ${qaFlag.value}`)
    console.log(`   Type: ${typeof qaFlag.value}`)
    console.log(`   Updated: ${qaFlag.updated_at || 'N/A'}`)

    if (!isEnabled) {
      console.log('\n⚠️  WARNING: Question answering is DISABLED!')
      console.log('   To enable, run:')
      console.log('   UPDATE system_config SET value = \'true\' WHERE key = \'feature_question_answering_enabled\';')
    }
  }

  // Check WhatsApp connection status
  console.log('\n🔍 Checking WhatsApp connection status...\n')
  const { data: statusData, error: statusError } = await supabase
    .from('system_config')
    .select('*')
    .eq('key', 'shared_whatsapp_status')
    .single()

  if (statusError) {
    console.log('❌ WhatsApp status not found in database')
  } else {
    console.log(`📱 WhatsApp Status: ${statusData.value}`)
    console.log(`   Updated: ${statusData.updated_at || 'N/A'}`)
  }

  // Check recent AI responses
  console.log('\n🔍 Checking recent AI responses in messages table...\n')
  const { data: aiMessages, error: aiError } = await supabase
    .from('messages')
    .select('id, created_at, sender, is_ai_response, content')
    .eq('is_ai_response', true)
    .order('created_at', { ascending: false })
    .limit(5)

  if (aiError) {
    console.error('❌ Error fetching AI messages:', aiError.message)
  } else if (!aiMessages || aiMessages.length === 0) {
    console.log('⚠️  No AI responses found in messages table')
    console.log('   This could mean:')
    console.log('   - No questions have been asked yet')
    console.log('   - Question answering is disabled')
    console.log('   - Messages are not being classified as questions')
  } else {
    console.log(`✅ Found ${aiMessages.length} recent AI response(s):`)
    aiMessages.forEach((msg, idx) => {
      console.log(`\n   ${idx + 1}. ID: ${msg.id}`)
      console.log(`      Time: ${msg.created_at}`)
      console.log(`      Sender: ${msg.sender}`)
      console.log(`      Content: ${msg.content?.substring(0, 100)}${msg.content?.length > 100 ? '...' : ''}`)
    })
  }

  // Check message classifications
  console.log('\n🔍 Checking recent message classifications...\n')
  const { data: classifications, error: classError } = await supabase
    .from('message_classifications')
    .select('message_id, classification_type, question_intent, confidence_score, classified_at')
    .order('classified_at', { ascending: false })
    .limit(10)

  if (classError) {
    console.error('❌ Error fetching classifications:', classError.message)
  } else if (!classifications || classifications.length === 0) {
    console.log('⚠️  No message classifications found')
    console.log('   This could mean no messages have been processed yet')
  } else {
    const questions = classifications.filter(c => c.classification_type === 'question')
    console.log(`✅ Found ${classifications.length} recent classification(s)`)
    console.log(`   Questions: ${questions.length}/${classifications.length}`)

    if (questions.length > 0) {
      console.log('\n   Recent questions:')
      questions.slice(0, 3).forEach((q, idx) => {
        console.log(`   ${idx + 1}. Message ID: ${q.message_id}`)
        console.log(`      Intent: ${q.question_intent}`)
        console.log(`      Confidence: ${q.confidence_score}`)
        console.log(`      Time: ${q.classified_at}`)
      })
    }
  }
}

// Run the check
checkFeatureFlags()
  .then(() => {
    console.log('\n✅ Feature flag check complete')
    process.exit(0)
  })
  .catch(err => {
    console.error('\n❌ Fatal error:', err)
    process.exit(1)
  })
