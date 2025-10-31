import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import AccountSettings from '@/components/AccountSettings'

type FamilyData = {
  team_account_id: string
  role: string
  whatsapp_phone: string
  team_accounts: {
    id: string
    subscription_status: string
    created_by: string
    team_context?: any
    context_last_updated?: string
    context_message_count?: number
  }
  project_profiles: {
    id: string
    name: string
    birth_date: string
  }[]
  invitations: {
    id: string
    email: string
    name: string
    role: string
    status: string
    expires_at: string
    created_at: string
  }[]
}

export default async function SettingsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get user's family information
  const { data: teamMember } = await supabase
    .from('team_members')
    .select(`
      team_account_id,
      role,
      whatsapp_phone,
      team_accounts (
        id,
        subscription_status,
        created_by
      )
    `)
    .eq('user_id', user.id)
    .maybeSingle()

  // Get family context using service role client (has access to team_context field)
  let teamContext = null
  let contextLastUpdated = null
  let contextMessageCount = null
  if (teamMember?.team_account_id) {
    const serviceSupabase = await createServiceRoleClient()
    const { data: teamAccount } = await serviceSupabase
      .from('team_accounts')
      .select('team_context, context_last_updated, context_message_count')
      .eq('id', teamMember.team_account_id)
      .single()

    if (teamAccount) {
      teamContext = teamAccount.team_context
      contextLastUpdated = teamAccount.context_last_updated
      contextMessageCount = teamAccount.context_message_count
    }
  }

  // Get project profiles separately
  let projectProfiles = []
  if (teamMember?.team_account_id) {
    const { data: projectren } = await supabase
      .from('project_profiles')
      .select('id, name, birth_date')
      .eq('team_account_id', teamMember.team_account_id)

    projectProfiles = projectren || []
  }

  // Get invitations if user is admin
  let invitations = []
  if (teamMember?.role === 'admin' && teamMember?.team_account_id) {
    const { data: invites } = await supabase
      .from('team_invitations')
      .select('id, email, name, role, status, expires_at, created_at')
      .eq('team_account_id', teamMember.team_account_id)
      .in('status', ['pending', 'sent'])
      .order('created_at', { ascending: false })

    invitations = invites || []
  }

  // Combine the data
  const familyData = teamMember ? {
    ...teamMember,
    project_profiles: projectProfiles,
    invitations: invitations,
    team_accounts: {
      ...teamMember.team_accounts,
      team_context: teamContext,
      context_last_updated: contextLastUpdated,
      context_message_count: contextMessageCount
    }
  } : null

  return (
    <div className="space-y-4 md:space-y-8">
      {/* Header - Responsive for mobile */}
      <div className="mb-4 md:mb-12">
        <p className="text-xs md:text-sm font-semibold tracking-wider uppercase text-gray-500 mb-2 md:mb-3">
          ACCOUNT MANAGEMENT
        </p>
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 mb-2 md:mb-4" style={{ letterSpacing: '-0.03em', lineHeight: '1.1' }}>
          Settings
        </h1>
        <p className="text-base md:text-xl text-gray-600 max-w-2xl">
          Manage your account, family, and Argus preferences
        </p>
      </div>

      {/* Setup Notice - Compact on mobile */}
      {!familyData && (
        <div className="bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-2xl md:rounded-3xl p-4 md:p-8 shadow-lg">
          <div className="flex items-start gap-3 md:gap-4">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-yellow-400 rounded-xl md:rounded-2xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 md:w-6 md:h-6 text-yellow-900" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-base md:text-lg font-semibold text-yellow-900 mb-1 md:mb-2">Setup Required</p>
              <p className="text-sm md:text-base text-yellow-800/90">
                You don't seem to be part of a family account yet. Family management features will appear once you've completed the initial setup with a project profile.
              </p>
            </div>
          </div>
        </div>
      )}

      <AccountSettings
        user={user}
        familyData={familyData}
      />
    </div>
  )
}
