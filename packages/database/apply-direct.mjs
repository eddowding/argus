#!/usr/bin/env node
import pkg from 'pg';
const { Client } = pkg;

// Direct connection to Supabase Postgres
const client = new Client({
  host: 'aws-0-us-east-1.pooler.supabase.com',
  port: 5432,
  database: 'postgres',
  user: 'postgres.rnoggyahpvzcyshpbrcp',
  password: 'Anth4nt!',
  ssl: { rejectUnauthorized: false }
})

async function applyMigration() {
  try {
    console.log('Connecting to Supabase...')
    await client.connect()
    console.log('✅ Connected!')

    // Create message_tags table
    console.log('\n1. Creating message_tags table...')
    await client.query(`
      CREATE TABLE IF NOT EXISTS message_tags (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tag_name TEXT UNIQUE NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        examples TEXT[],
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `)
    console.log('✅ message_tags table created')

    // Alter message_analysis
    console.log('\n2. Adding columns to message_analysis...')
    await client.query(`
      ALTER TABLE message_analysis
        ADD COLUMN IF NOT EXISTS confidence_score FLOAT,
        ADD COLUMN IF NOT EXISTS llm_model TEXT;
    `)
    console.log('✅ Columns added')

    // Create indexes
    console.log('\n3. Creating indexes...')
    await client.query('CREATE INDEX IF NOT EXISTS idx_analysis_confidence ON message_analysis(confidence_score);')
    await client.query('CREATE INDEX IF NOT EXISTS idx_tags_active ON message_tags(is_active);')
    await client.query('CREATE INDEX IF NOT EXISTS idx_tags_category ON message_tags(category);')
    console.log('✅ Indexes created')

    // Enable RLS
    console.log('\n4. Enabling RLS on message_tags...')
    await client.query('ALTER TABLE message_tags ENABLE ROW LEVEL SECURITY;')
    console.log('✅ RLS enabled')

    // Create policies
    console.log('\n5. Creating RLS policies...')
    await client.query(`
      DO $$ BEGIN
        CREATE POLICY "All users can view tags"
          ON message_tags FOR SELECT
          USING (auth.role() = 'authenticated');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await client.query(`
      DO $$ BEGIN
        CREATE POLICY "Service role can manage tags"
          ON message_tags FOR ALL
          USING (auth.role() = 'service_role')
          WITH CHECK (auth.role() = 'service_role');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    console.log('✅ Policies created')

    // Create trigger
    console.log('\n6. Creating trigger...')
    await client.query(`
      DROP TRIGGER IF EXISTS update_message_tags_updated_at ON message_tags;
      CREATE TRIGGER update_message_tags_updated_at
        BEFORE UPDATE ON message_tags
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    `)
    console.log('✅ Trigger created')

    // Seed tags
    console.log('\n7. Seeding initial tags...')
    const tags = [
      ['milestone', 'Significant developmental achievements or firsts', 'developmental', ['first word', 'first step', 'started walking']],
      ['medical', 'Health-related events, appointments, or concerns', 'medical', ['doctor appointment', 'vaccination', 'fever']],
      ['wellness', 'General health and wellness observations', 'medical', ['sleeping well', 'eating healthy', 'growing']],
      ['eating', 'Meals, feeding, food-related activities', 'activity', ['had lunch', 'tried new food', 'breakfast']],
      ['sleeping', 'Sleep, naps, bedtime routines', 'activity', ['nap time', 'slept through night', 'bedtime']],
      ['playing', 'Play activities, toys, games', 'activity', ['playing with blocks', 'at the park', 'toy time']],
      ['happy', 'Expressions of joy, happiness, positive emotions', 'emotional', ['so happy', 'laughing', 'smiling']],
      ['upset', 'Expressions of distress, frustration, negative emotions', 'emotional', ['crying', 'tantrum', 'frustrated']],
      ['worried', 'Parental concerns or worries', 'emotional', ['worried about', 'concerned', 'not sure']],
      ['learning', 'Educational activities, new skills', 'developmental', ['learning colors', 'counting', 'reading books']],
      ['social', 'Interactions with others, social development', 'developmental', ['playing with friends', 'sharing', 'at daycare']],
      ['question', 'Messages asking for advice or information', 'general', ['should I', 'what do you think', 'is this normal']],
      ['planning', 'Scheduling, coordinating activities', 'general', ['can you pick up', 'tomorrow at', 'planning to']],
      ['photo', 'Messages about or containing photos/videos', 'general', ['look at this picture', 'sending photo', 'see the video']],
      ['achievement', 'Accomplishments worth celebrating', 'developmental', ['so proud', 'did it all by herself', 'first time']]
    ]

    for (const [name, desc, cat, examples] of tags) {
      await client.query(
        `INSERT INTO message_tags (tag_name, description, category, examples)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (tag_name) DO NOTHING`,
        [name, desc, cat, examples]
      )
    }

    const result = await client.query('SELECT COUNT(*) FROM message_tags')
    console.log(`✅ Seeded ${result.rows[0].count} tags`)

    console.log('\n🎉 Migration completed successfully!')

  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    throw error
  } finally {
    await client.end()
  }
}

applyMigration()
