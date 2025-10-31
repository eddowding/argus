'use client'

import { useState } from 'react'
import { Users, Mail, Phone, Calendar, CheckCircle, XCircle, MoreVertical, Ban, Trash2, RotateCcw, AlertTriangle } from 'lucide-react'
import UserActionsModal from './UserActionsModal'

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

interface UserManagementClientProps {
  users: User[]
}

export default function UserManagementClient({ users: initialUsers }: UserManagementClientProps) {
  const [users, setUsers] = useState(initialUsers)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleOpenModal = (user: User) => {
    setSelectedUser(user)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setSelectedUser(null)
    setIsModalOpen(false)
  }

  const handleActionSuccess = () => {
    // Refresh the page to get updated data
    window.location.reload()
  }

  const getUserStatusBadge = (profile: Profile | null) => {
    if (!profile?.status || profile.status === 'active') {
      return null
    }

    if (profile.status === 'suspended') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
          <Ban className="w-3 h-3 mr-1" />
          Suspended
        </span>
      )
    }

    if (profile.status === 'deleted') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
          <Trash2 className="w-3 h-3 mr-1" />
          Deleted
        </span>
      )
    }

    return null
  }

  return (
    <>
      <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">All Users</h2>
          <p className="text-sm text-gray-600 mt-1">
            Manage user accounts, suspend or delete users as needed
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  WhatsApp
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Messages
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Joined
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                        <Mail className="w-5 h-5 text-gray-500" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{user.email}</div>
                        <div className="text-sm text-gray-500">ID: {user.id.slice(0, 8)}...</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getUserStatusBadge(user.profile)}
                    {(!user.profile?.status || user.profile.status === 'active') && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      {user.profile?.whatsapp_connected ? (
                        <div className="flex items-center">
                          <CheckCircle className="w-5 h-5 text-green-500 mr-2" />
                          <div>
                            <span className="text-sm font-medium text-green-700">Connected</span>
                            {user.profile.whatsapp_phone && (
                              <div className="flex items-center text-xs text-gray-500 mt-1">
                                <Phone className="w-3 h-3 mr-1" />
                                {user.profile.whatsapp_phone}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <XCircle className="w-5 h-5 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-600">Not connected</span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {user.message_count.toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500">total messages</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm text-gray-500">
                      <Calendar className="w-4 h-4 mr-1" />
                      {new Date(user.created_at).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <button
                      onClick={() => handleOpenModal(user)}
                      className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                    >
                      <MoreVertical className="w-4 h-4 mr-1" />
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {users.length === 0 && (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
            <p className="text-gray-500">No users have registered yet.</p>
          </div>
        )}
      </div>

      {/* User Actions Modal */}
      {selectedUser && (
        <UserActionsModal
          user={{
            id: selectedUser.id,
            email: selectedUser.email,
            status: selectedUser.profile?.status || 'active',
            suspended_at: selectedUser.profile?.suspended_at || undefined,
            suspension_reason: selectedUser.profile?.suspension_reason || undefined
          }}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onSuccess={handleActionSuccess}
        />
      )}
    </>
  )
}
