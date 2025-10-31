import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import Sidebar from '@/components/Sidebar'

export default async function AdminLayout({
  projectren,
}: {
  projectren: React.ReactNode
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user is system admin
  const isSystemAdmin = checkSystemAdmin(user.email)

  if (!isSystemAdmin) {
    redirect('/dashboard')
  }

  // Determine connection status for sidebar/navigation
  const serviceSupabase = await createServiceRoleClient()

  const [sharedStatusResult, messageCountResult] = await Promise.all([
    serviceSupabase
      .from('system_config')
      .select('value')
      .eq('key', 'shared_whatsapp_status')
      .maybeSingle(),
    serviceSupabase
      .from('messages')
      .select('id', { count: 'exact' })
  ])

  const isConnected = (sharedStatusResult?.data?.value ?? 'connected') === 'connected'
  const messageCount = messageCountResult.count || 0

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar isConnected={isConnected} messageCount={messageCount} isAdmin={isSystemAdmin} />

      <div className="flex-1 flex flex-col">
        {/* Desktop Admin Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 hidden md:block">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  Admin Panel - {user.email}
                </h1>
                <div className="flex items-center mt-1">
                  <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
                  <span className="text-sm text-red-600 font-medium">System Administrator</span>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                {messageCount > 0 && (
                  <span className="text-sm text-gray-500">
                    {messageCount.toLocaleString()} total messages
                  </span>
                )}
                <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="text-sm text-gray-600">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Admin Header */}
        <header className="md:hidden bg-white shadow-sm border-b border-gray-200">
          <div className="px-4 py-3 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg overflow-hidden">
                <img src="/images/pocketpoppins_logo.png" alt="Argus" className="w-full h-full object-contain" />
              </div>
              <div>
                <span className="text-lg font-semibold text-gray-900">Admin</span>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                  <span className="text-xs text-red-600 font-medium">System</span>
                </div>
              </div>
            </Link>
            <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="mx-auto px-4 md:px-6 py-6 md:py-8 pb-24 md:pb-8">
            {projectren}
          </div>
        </main>
      </div>
    </div>
  )
}