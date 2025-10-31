import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import AdminMessagesTable from '@/components/AdminMessagesTable'

export default async function AdminMessagesPage() {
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

  // Fetch messages using service role client (server-side)
  const serviceSupabase = await createServiceRoleClient()

  // Use RPC function to bypass RLS for admin access
  const { data: messages, error } = await serviceSupabase
    .rpc('admin_get_all_messages', {
      limit_count: 1000,
      offset_count: 0
    })

  if (error) {
    console.error('[ADMIN MESSAGES] Error fetching all messages:', error)
  }

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin - All Messages</h1>
        <p className="text-gray-600">
          Complete view of all messages across all users in the system.
        </p>
      </div>

      <AdminMessagesTable initialMessages={messages || []} />
    </div>
  )
}