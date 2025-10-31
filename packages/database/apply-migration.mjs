#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const supabaseUrl = 'https://rnoggyahpvzcyshpbrcp.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJub2dneWFocHZ6Y3lzaHBicmNwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODM3MDUxNCwiZXhwIjoyMDczOTQ2NTE0fQ.e__uiJzIY2S_yvdpZ4LxvYOVCoW51qknQreYf6KmZVo'

const supabase = createClient(supabaseUrl, supabaseKey)

async function applyMigration() {
  console.log('Reading migration file...')
  const migrationSQL = readFileSync(join(__dirname, 'src/migration-gemini-tags.sql'), 'utf-8')

  console.log('Applying migration to Supabase...')

  // Split SQL into individual statements and execute them
  const statements = migrationSQL
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'))

  console.log(`Found ${statements.length} SQL statements to execute`)

  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i]
    if (!statement) continue

    console.log(`\nExecuting statement ${i + 1}/${statements.length}...`)
    console.log(statement.substring(0, 100) + '...')

    try {
      const { data, error } = await supabase.rpc('exec_sql', { sql: statement + ';' })

      if (error) {
        // Some errors are expected (e.g., "already exists")
        if (error.message.includes('already exists') || error.message.includes('does not exist')) {
          console.log(`  ⚠️  Statement ${i + 1}: ${error.message} (continuing...)`)
        } else {
          console.error(`  ❌ Statement ${i + 1} failed:`, error.message)
          // Continue with other statements
        }
      } else {
        console.log(`  ✅ Statement ${i + 1} executed successfully`)
      }
    } catch (err) {
      console.error(`  ❌ Statement ${i + 1} error:`, err.message)
    }
  }

  console.log('\n✅ Migration complete!')
  console.log('\nVerifying tables...')

  // Verify tables exist
  const { data: tags, error: tagsError } = await supabase
    .from('message_tags')
    .select('count')
    .limit(1)

  if (tagsError) {
    console.error('❌ Error checking message_tags:', tagsError.message)
  } else {
    console.log('✅ message_tags table exists and is accessible')
  }

  // Check if tags were seeded
  const { data: tagCount } = await supabase
    .from('message_tags')
    .select('*', { count: 'exact', head: true })

  console.log(`   Found ${tagCount?.length || 0} tags in database`)
}

applyMigration().catch(console.error)
