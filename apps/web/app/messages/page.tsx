import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import MessagesTable from '@/components/MessagesTable'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'

// Force dynamic rendering to prevent stale status caching
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function MessagesPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user is system admin
  const isSystemAdmin = checkSystemAdmin(user.email)

  // Check if user is a family admin
  const { data: teamMember } = await supabase
    .from('team_members')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  const isFamilyAdmin = teamMember?.role === 'admin'

  // For regular users, always show messages (shared connection handles WhatsApp)
  // For system admin, check the shared connection status
  let showConnectionWarning = false

  if (isSystemAdmin) {
    const serviceSupabase = await createServiceRoleClient()
    const { data: statusRow } = await serviceSupabase
      .from('system_config')
      .select('value')
      .eq('key', 'shared_whatsapp_status')
      .maybeSingle()

    const status = statusRow?.value ?? 'connected'
    if (status === 'disconnected') {
      showConnectionWarning = true
    }
  }

  return (
    <>
      {/* Desktop only: Show header and warning */}
      <div className="hidden md:block space-y-6">
        {showConnectionWarning && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-yellow-800">WhatsApp Disconnected</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  The shared WhatsApp connection is currently disconnected. You can still view existing messages below, but new messages won't be captured until the connection is restored.
                </p>
                <div className="mt-2">
                  <a
                    href="/admin"
                    className="text-sm font-medium text-yellow-800 hover:text-yellow-900 underline"
                  >
                    Go to Admin → Connect WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        <div>
          <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
          <p className="text-gray-600">
            Complete view of all messages with full details and analysis.
          </p>
        </div>
      </div>

      {/* Messages table (shows mobile view on mobile, desktop view on desktop) */}
      <MessagesTable userId={user.id} isAdmin={isFamilyAdmin} />
    </>
  )
}