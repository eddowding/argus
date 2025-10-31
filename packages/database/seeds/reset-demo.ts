/**
 * Reset Demo Account
 *
 * Safely removes the demo account and all associated data
 * so you can regenerate it cleanly.
 *
 * Usage:
 *   pnpm tsx seeds/reset-demo.ts
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL!
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing required environment variables')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

const DEMO_EMAILS = [
  'sarah@hendersonfamily.demo',
  'james@hendersonfamily.demo',
  'claire@hendersonfamily.demo'
]

async function main() {
  console.log('🧹 Resetting Argus Demo Account...\n')

  try {
    // Find demo family by checking for demo phone numbers
    console.log('1️⃣ Finding demo family...')
    const { data: demoMembers } = await supabase
      .from('team_members')
      .select('team_account_id')
      .in('whatsapp_phone', ['+447700900001', '+447700900002', '+447700900003'])
      .limit(1)

    if (!demoMembers || demoMembers.length === 0) {
      console.log('   ℹ️  No demo family found, checking for orphaned users...\n')

      // Still delete demo users if they exist
      await deleteDemoUsers()
      return
    }

    const familyId = demoMembers[0].team_account_id
    console.log(`   ✅ Found demo family: ${familyId}\n`)

    // Delete messages and related data
    console.log('2️⃣ Deleting messages and media...')
    const { data: messages } = await supabase
      .from('messages')
      .select('id')
      .eq('team_account_id', familyId)

    if (messages && messages.length > 0) {
      // Delete message_media
      await supabase
        .from('message_media')
        .delete()
        .in('message_id', messages.map(m => m.id))

      // Delete message_analysis
      await supabase
        .from('message_analysis')
        .delete()
        .in('message_id', messages.map(m => m.id))

      // Delete message_classifications
      await supabase
        .from('message_classifications')
        .delete()
        .in('message_id', messages.map(m => m.id))

      // Delete messages
      await supabase
        .from('messages')
        .delete()
        .eq('team_account_id', familyId)

      console.log(`   ✅ Deleted ${messages.length} messages and related data\n`)
    } else {
      console.log('   ℹ️  No messages to delete\n')
    }

    // Delete family members
    console.log('3️⃣ Removing family members...')
    await supabase
      .from('team_members')
      .delete()
      .eq('team_account_id', familyId)
    console.log('   ✅ Removed family members\n')

    // Delete family account
    console.log('4️⃣ Deleting family account...')
    await supabase
      .from('team_accounts')
      .delete()
      .eq('id', familyId)
    console.log('   ✅ Deleted family account\n')

    // Delete user accounts
    await deleteDemoUsers()

    console.log('\n✨ Demo account reset complete!')
    console.log('   You can now run demo-sales-account.ts to create a fresh demo.\n')

  } catch (error) {
    console.error('❌ Error resetting demo:', error)
    process.exit(1)
  }
}

async function deleteDemoUsers() {
  console.log('5️⃣ Deleting user accounts...')
  for (const email of DEMO_EMAILS) {
    try {
      // Get user by email
      const { data: users } = await supabase.auth.admin.listUsers()
      const user = users.users.find(u => u.email === email)

      if (user) {
        // Delete user
        await supabase.auth.admin.deleteUser(user.id)
        console.log(`   ✅ Deleted user: ${email}`)
      }
    } catch (error: any) {
      console.log(`   ⚠️  Could not delete ${email}: ${error.message}`)
    }
  }
}

main()
