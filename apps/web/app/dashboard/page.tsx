import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Timeline from '@/components/Timeline'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
// WhatsApp connection management moved to /admin

// Force dynamic rendering to prevent stale status caching
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function DashboardPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Safety net: Check if user has a team_members record (completed signup)
  // This catches users who somehow got through signup without family creation
  const serviceSupabase = await createServiceRoleClient()
  const { data: teamMember } = await serviceSupabase
    .from('team_members')
    .select('team_account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!teamMember) {
    // User is authenticated but has no family account - incomplete signup
    // Auto-create their family account now as a safety net
    try {
      // Get user's verified phone from profile
      const { data: profile } = await serviceSupabase
        .from('profiles')
        .select('whatsapp_phone')
        .eq('id', user.id)
        .single()

      const userPhone = profile?.whatsapp_phone

      if (userPhone) {
        // Create family account
        const { data: newFamily } = await serviceSupabase
          .from('team_accounts')
          .insert({ created_by: user.id, billing_email: user.email })
          .select()
          .single()

        if (newFamily) {
          // Create team_members record
          await serviceSupabase
            .from('team_members')
            .insert({
              team_account_id: newFamily.id,
              user_id: user.id,
              whatsapp_phone: userPhone,
              name: user.email?.split('@')[0] || 'User',
              role: 'admin',
              joined_at: new Date().toISOString()
            })

          console.log(`Safety net: Auto-created family ${newFamily.id} for incomplete user ${user.id}`)
        }
      } else {
        // No phone number - redirect to complete phone verification
        redirect('/settings?completePhone=true')
      }
    } catch (error) {
      console.error('Failed to auto-create family in safety net:', error)
      // If auto-creation fails, redirect to settings to complete manually
      redirect('/settings?completeSetup=true')
    }
  }

  // Check if user is system admin (for conditional display)
  const isSystemAdmin = checkSystemAdmin(user.email)

  // Check WhatsApp connection status
  const { data: statusRow } = await serviceSupabase
    .from('system_config')
    .select('value')
    .eq('key', 'shared_whatsapp_status')
    .maybeSingle()

  const isConnected = (statusRow?.value ?? 'connected') === 'connected'

  // Check if user has invited any family members
  const { count: teamMemberCount } = await serviceSupabase
    .from('team_members')
    .select('*', { count: 'exact', head: true })
    .eq('team_account_id', teamMember?.team_account_id)

  const isOnlyTeamMember = teamMemberCount === 1

  return (
    <div className="space-y-4 md:space-y-8">

      {/* How to Use Argus Section - Desktop Only */}
      {!isSystemAdmin && (
        <>
          <div className="text-center mb-6 hidden md:block">
            <h4 className="text-2xl font-bold text-gray-900 mb-3">
              How to Use Argus
            </h4>
            <p className="text-base text-gray-600">
              Everything happens through <span className="font-semibold text-green-600">WhatsApp</span> — just like texting a friend
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 hidden md:grid">
            {/* Send Moments Card */}
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 border border-purple-200 shadow-sm">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mb-4">
                <div className="text-2xl">📤</div>
              </div>
              <div className="text-lg font-bold text-gray-900 mb-2">1. Send Moments</div>
              <div className="text-sm text-gray-600 leading-relaxed mb-4">
                Text us via WhatsApp anything about your project—milestones, photos, funny moments, or daily routines. We save everything for you.
              </div>
              <a
                href="https://wa.me/447353797314"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                Text Argus Now
              </a>
            </div>

            {/* Invite Family Card */}
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 border border-purple-200 shadow-sm">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <div className="text-2xl">👥</div>
              </div>
              <div className="text-lg font-bold text-gray-900 mb-2">2. Invite Family</div>
              <div className="text-sm text-gray-600 leading-relaxed mb-4">
                Share with partners, grandparents, or caregivers so everyone can contribute to your project's story via WhatsApp.
              </div>
              <div className="flex flex-col gap-2">
                <a
                  href="/settings"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  Invite Family Members
                </a>
                <a
                  href="/settings"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-purple-700 rounded-xl text-sm font-medium transition-colors border border-purple-200"
                >
                  Manage Family
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Ask Questions Card */}
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 border border-green-200 shadow-sm">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-4">
                <div className="text-2xl">💬</div>
              </div>
              <div className="text-lg font-bold text-gray-900 mb-2">3. Ask Questions</div>
              <div className="text-sm text-gray-600 leading-relaxed mb-3">
                Chat with us anytime for personalized, age-appropriate advice and activity ideas. Ask about:
              </div>
              <div className="space-y-2 text-xs text-gray-700">
                <div className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>Activities and playtime ideas for your project's age</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>Upcoming events from school letters or posters you've sent</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>Milestone tracking and developmental guidance</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>Meal ideas, sleep routines, and parenting tips</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>Questions about any photos or documents you've shared—we extract and remember the text!</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Timeline Section - Responsive */}
      {isConnected && (
        <div className="bg-white md:rounded-3xl md:shadow-lg overflow-hidden">
          {/* Desktop-only header */}
          <div className="hidden md:block p-8 bg-gradient-to-r from-purple-50 to-blue-50 border-b border-purple-100">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="text-3xl font-bold text-gray-900" style={{ letterSpacing: '-0.02em' }}>
                  Recent Moments
                </h2>
                <p className="text-base text-gray-600 mt-1">
                  Latest memories and milestones from your family
                </p>
              </div>
              <a
                href="/messages"
                className="inline-flex items-center gap-2 px-6 py-3 bg-purple-900 text-white rounded-full text-sm font-semibold hover:bg-purple-800 transition-colors flex-shrink-0"
              >
                View All
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </a>
            </div>
          </div>
          {/* Content */}
          <div className="md:p-8">
            <Timeline userId={user.id} />
          </div>
        </div>
      )}

      {/* Disconnected Warning - Responsive */}
      {!isConnected && isSystemAdmin && (
        <div className="bg-gradient-to-br from-red-50 to-orange-50 rounded-lg md:rounded-3xl shadow-sm md:shadow-lg p-6 md:p-12 text-center border border-red-200">
          <div className="w-14 h-14 md:w-20 md:h-20 mx-auto mb-4 md:mb-6 bg-red-100 rounded-xl md:rounded-2xl flex items-center justify-center">
            <svg className="w-7 h-7 md:w-10 md:h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h3 className="text-lg md:text-2xl font-bold text-gray-900 mb-2 md:mb-3" style={{ letterSpacing: '-0.02em' }}>
            System WhatsApp Disconnected
          </h3>
          <p className="text-sm md:text-lg text-gray-600 max-w-xl mx-auto">
            The shared Argus WhatsApp connection needs to be established. Connect the system WhatsApp account above to enable message capture for all families.
          </p>
        </div>
      )}
    </div>
  )
}
