import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { adminKey } = await request.json()

    // Simple admin check (in production, use proper authentication)
    if (adminKey !== 'parentlog-admin-2025') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Apply the family architecture schema
    const familyArchitectureSQL = `
      -- Family account (billing entity)
      CREATE TABLE IF NOT EXISTS team_accounts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        created_by UUID REFERENCES auth.users NOT NULL,
        subscription_status TEXT DEFAULT 'free' CHECK (subscription_status IN ('free', 'premium', 'canceled')),
        billing_email TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Child profiles (one per family for MVP)
      CREATE TABLE IF NOT EXISTS project_profiles (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        team_account_id UUID REFERENCES team_accounts NOT NULL,
        name TEXT NOT NULL,
        birth_date DATE NOT NULL,
        photo_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Family members (text TO shared Argus number)
      CREATE TABLE IF NOT EXISTS team_members (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        team_account_id UUID REFERENCES team_accounts NOT NULL,
        user_id UUID REFERENCES auth.users NOT NULL,
        whatsapp_phone TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL DEFAULT 'contributor' CHECK (role IN ('admin', 'contributor')),
        permissions JSONB DEFAULT '{"read_all": false, "write": true}',
        invited_by UUID REFERENCES auth.users,
        joined_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(team_account_id, user_id)
      );

      -- Family invitations table
      CREATE TABLE IF NOT EXISTS team_invitations (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        team_account_id UUID REFERENCES team_accounts NOT NULL,
        email TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'contributor')),
        verification_code TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Verification codes table
      CREATE TABLE IF NOT EXISTS verification_codes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        verified_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- System config table
      CREATE TABLE IF NOT EXISTS system_config (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Add family columns to existing tables if they don't exist
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='messages' AND column_name='team_account_id') THEN
          ALTER TABLE messages ADD COLUMN team_account_id UUID REFERENCES team_accounts;
          ALTER TABLE messages ADD COLUMN project_id UUID REFERENCES project_profiles;
          ALTER TABLE messages ADD COLUMN sender_user_id UUID REFERENCES auth.users;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='message_analysis' AND column_name='team_account_id') THEN
          ALTER TABLE message_analysis ADD COLUMN team_account_id UUID REFERENCES team_accounts;
          ALTER TABLE message_analysis ADD COLUMN project_id UUID REFERENCES project_profiles;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='message_media' AND column_name='team_account_id') THEN
          ALTER TABLE message_media ADD COLUMN team_account_id UUID REFERENCES team_accounts;
          ALTER TABLE message_media ADD COLUMN project_id UUID REFERENCES project_profiles;
        END IF;
      END $$;
    `

    // Execute the schema update
    const { error: schemaError } = await supabase.rpc('exec_sql', {
      sql: familyArchitectureSQL
    })

    if (schemaError) {
      throw new Error(`Schema update failed: ${schemaError.message}`)
    }

    // Create indexes
    const indexSQL = `
      CREATE INDEX IF NOT EXISTS idx_team_accounts_created_by ON team_accounts(created_by);
      CREATE INDEX IF NOT EXISTS idx_project_profiles_family ON project_profiles(team_account_id);
      CREATE INDEX IF NOT EXISTS idx_team_members_family ON team_members(team_account_id);
      CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(user_id);
      CREATE INDEX IF NOT EXISTS idx_team_members_phone ON team_members(whatsapp_phone);
      CREATE INDEX IF NOT EXISTS idx_messages_family ON messages(team_account_id, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project_id, timestamp DESC);
    `

    const { error: indexError } = await supabase.rpc('exec_sql', {
      sql: indexSQL
    })

    if (indexError) {
      console.warn('Index creation failed (may already exist):', indexError.message)
    }

    return NextResponse.json({
      success: true,
      message: 'Migrations applied successfully'
    })

  } catch (error: unknown) {
    console.error('Error applying migrations:', error)
    const errorMessage = error instanceof Error ? error.message : 'Failed to apply migrations'
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    )
  }
}