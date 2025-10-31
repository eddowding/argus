# Apply Migration 007 - Message Classifications & Question Answering

## Issue
Messages are not being classified/tagged and questions are not being answered because the database is missing the required tables from migration 007.

## Solution
Run the migration SQL in your Supabase SQL Editor.

## Steps

1. Open your Supabase Dashboard: https://app.supabase.com/project/rnoggyahpvzcyshpbrcp/sql

2. Copy and paste the ENTIRE contents of this file into the SQL Editor:
   `/Users/eddowding/Sites/GroupBio_app/parentlog/packages/database/migrations/007_message_classification_and_prompts.sql`

3. Click "Run" to execute the migration

4. Verify the tables were created by running:
   ```sql
   SELECT table_name
   FROM information_schema.tables
   WHERE table_schema = 'public'
   AND table_name IN ('message_classifications', 'system_prompts', 'knowledge_base_articles');
   ```

   You should see all three tables listed.

5. **IMPORTANT:** After applying the migration, restart your Railway worker service to reload the classification system:
   ```bash
   railway up --service worker --detach
   ```

   Or trigger a redeploy in the Railway dashboard.

## What This Migration Does

- Creates `message_classifications` table to store question vs. log event classifications
- Creates `system_prompts` table for versioned AI prompts (classifier and answerer)
- Creates `knowledge_base_articles` table (for future knowledge base expansion)
- Adds columns to `messages` table for AI responses (`response_to_message_id`, `is_ai_response`, `answer_metadata`)
- Sets up RLS policies
- Inserts feature flags into `system_config`
- Seeds initial classifier and answerer prompts

## After Migration

Your system will automatically:
- Classify incoming messages as questions or log events
- Generate AI answers to questions based on family history
- Display tags in the UI timeline view
- Store Q&A pairs in the database

## Troubleshooting

If the migration fails, check:
1. The `messages` table exists (from base schema)
2. The `family_members` table exists (from migration 001)
3. The `system_config` table exists (from migration 002)

Run migrations in order: 001 → 002 → 007
