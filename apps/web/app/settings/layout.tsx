import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import Sidebar from '@/components/Sidebar'
import GlobalSearch from '@/components/GlobalSearch'

export default async function SettingsLayout({
  projectren,
}: {
  projectren: React.ReactNode
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Determine connection status for sidebar/navigation
  const serviceSupabase = await createServiceRoleClient()
  const isSystemAdmin = checkSystemAdmin(user.email)

  // Get user's family account first
  const { data: teamMember } = await supabase
    .from('team_members')
    .select('team_account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  const [sharedStatusResult, messageCountResult] = await Promise.all([
    isSystemAdmin
      ? serviceSupabase
          .from('system_config')
          .select('value')
          .eq('key', 'shared_whatsapp_status')
          .maybeSingle()
      : Promise.resolve({ data: { value: 'connected' } } as any),
    teamMember
      ? supabase
          .from('messages')
          .select('id', { count: 'exact' })
          .eq('team_account_id', teamMember.team_account_id)
      : Promise.resolve({ count: 0 })
  ])

  const isConnected = (sharedStatusResult?.data?.value ?? 'connected') === 'connected'
  const messageCount = messageCountResult.count || 0

  return (
    <div className="h-screen bg-gray-50 flex overflow-hidden">
      <Sidebar isConnected={isConnected} messageCount={messageCount} isAdmin={isSystemAdmin} />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Desktop Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 flex-shrink-0 hidden md:block">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  {user.email}
                </h1>
              </div>

              <div className="flex items-center space-x-4">
                {messageCount > 0 && (
                  <span className="text-sm text-gray-500">
                    {messageCount.toLocaleString()} messages
                  </span>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Header - Logo, Search, and WhatsApp Button */}
        <header className="md:hidden bg-white shadow-sm border-b border-gray-200 flex-shrink-0">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            {/* Logo */}
            <Link href="/dashboard" className="p-1">
              <div className="w-7 h-7 rounded-lg overflow-hidden">
                <img src="/images/pocketpoppins_logo.png" alt="Argus" className="w-full h-full object-contain" />
              </div>
            </Link>

            {/* Search */}
            <div className="flex-1 px-2">
              <GlobalSearch userId={user.id} />
            </div>

            {/* WhatsApp Button */}
            <a
              href="https://wa.me/447353797314"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-shrink-0 p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors"
              aria-label="Send message on WhatsApp"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </a>
          </div>
        </header>

        {/* Main Content - Scrollable */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 pb-24 md:pb-8">
            {projectren}
          </div>
        </main>
      </div>
    </div>
  )
}
