import { createServiceRoleClient } from '@/lib/supabase/server'
import { Users, Mail, Phone, Calendar, CheckCircle, XCircle } from 'lucide-react'
import UserManagementClient from '@/components/admin/UserManagementClient'

interface Profile {
  whatsapp_connected: boolean
  whatsapp_phone: string | null
  created_at: string
  updated_at: string
  status: string | null
  suspended_at: string | null
  suspended_by: string | null
  suspension_reason: string | null
  deleted_at: string | null
}

interface User {
  id: string
  email: string
  created_at: string
  profile: Profile | null
  message_count: number
}

export default async function AdminUsersPage() {
  const supabase = await createServiceRoleClient()

  try {
    // Get users using Auth Admin API
    const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers()

    if (authError) {
      console.error('Error fetching users:', authError)
      return (
        <div className="max-w-6xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700">Error loading users: {authError.message}</p>
          </div>
        </div>
      )
    }

    // Get profiles for all users
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('*')

    if (profilesError) {
      console.error('Error fetching profiles:', profilesError)
    }

    // Get message counts for all users
    const { data: messages, error: messagesError } = await supabase
      .from('messages')
      .select('user_id')

    if (messagesError) {
      console.error('Error fetching message counts:', messagesError)
    }

    // Create message count map
    const messageCounts: Record<string, number> = {}
    if (messages) {
      messages.forEach(msg => {
        messageCounts[msg.user_id] = (messageCounts[msg.user_id] || 0) + 1
      })
    }

    // Create profiles map
    const profilesMap: Record<string, any> = {}
    if (profiles) {
      profiles.forEach(profile => {
        profilesMap[profile.id] = profile
      })
    }

    // Combine auth users with profiles and message counts
    const usersWithCounts: User[] = authUsers.users.map(user => ({
      id: user.id,
      email: user.email || 'No email',
      created_at: user.created_at,
      profile: profilesMap[user.id] || null,
      message_count: messageCounts[user.id] || 0
    }))

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3">
          <Users className="w-8 h-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
            <p className="text-gray-600">Manage all registered users and their WhatsApp connections</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{usersWithCounts.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-green-100">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Connected Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {usersWithCounts.filter(u => u.profile?.whatsapp_connected).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-orange-100">
              <XCircle className="w-6 h-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Disconnected Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {usersWithCounts.filter(u => !u.profile?.whatsapp_connected).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Pass users to client component for interactive table */}
      <UserManagementClient users={usersWithCounts} />
    </div>
  )

  } catch (error) {
    console.error('Error in admin users page:', error)
    return (
      <div className="max-w-6xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">
            Unexpected error loading users. Please check the server logs.
          </p>
        </div>
      </div>
    )
  }
}