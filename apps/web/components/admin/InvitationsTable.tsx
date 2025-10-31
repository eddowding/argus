'use client'

import { useEffect, useState } from 'react'

interface Invitation {
  id: string
  team_account_id: string
  email: string | null
  phone?: string | null
  phone_number?: string | null
  name: string
  role: string
  verification_code: string
  magic_token?: string | null
  status?: 'pending' | 'sent' | 'accepted' | 'expired' | 'cancelled'
  invitation_type?: 'web' | 'whatsapp'
  invited_by?: string | null
  expires_at: string
  created_at: string
  used_at?: string | null
  whatsapp_sent?: boolean
  whatsapp_error?: string | null
  whatsapp_sent_at?: string | null
  inviter?: {
    id: string
    full_name: string | null
    email: string | null
  } | null
}

interface Stats {
  total: number
  pending: number
  sent: number
  accepted: number
  expired: number
  cancelled: number
  whatsapp: number
  web: number
}

export default function InvitationsTable() {
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [typeFilter, setTypeFilter] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    fetchInvitations()
  }, [statusFilter, typeFilter])

  const fetchInvitations = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (typeFilter) params.append('type', typeFilter)

      const response = await fetch(`/api/admin/invitations?${params.toString()}`)

      if (!response.ok) {
        throw new Error('Failed to fetch invitations')
      }

      const data = await response.json()
      setInvitations(data.invitations || [])
      setStats(data.stats || null)
    } catch (error) {
      console.error('Error fetching invitations:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string | undefined, expiresAt: string) => {
    const isExpired = new Date(expiresAt) < new Date()

    if (status === 'accepted') return 'bg-green-100 text-green-800 border-green-300'
    if (status === 'cancelled') return 'bg-gray-100 text-gray-800 border-gray-300'
    if (isExpired || status === 'expired') return 'bg-red-100 text-red-800 border-red-300'
    if (status === 'sent') return 'bg-yellow-100 text-yellow-800 border-yellow-300'
    return 'bg-blue-100 text-blue-800 border-blue-300' // pending
  }

  const getTypeIcon = (type: string | undefined) => {
    return type === 'whatsapp' ? '💬' : '📧'
  }

  const getStatusLabel = (status: string | undefined, expiresAt: string) => {
    const isExpired = new Date(expiresAt) < new Date()
    if (isExpired && status !== 'accepted' && status !== 'cancelled') return 'expired'
    return status || 'pending'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const filteredInvitations = invitations.filter(inv => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return (
      inv.name.toLowerCase().includes(query) ||
      inv.email?.toLowerCase().includes(query) ||
      inv.phone?.toLowerCase().includes(query)
    )
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="inline-flex items-center space-x-2">
          <svg className="animate-spin h-6 w-6 text-purple-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-gray-700">Loading invitations...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-purple-500">
            <p className="text-sm text-gray-600">Total</p>
            <p className="text-2xl font-bold text-purple-600">{stats.total}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600">Pending</p>
            <p className="text-2xl font-bold text-blue-600">{stats.pending}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-yellow-500">
            <p className="text-sm text-gray-600">Sent</p>
            <p className="text-2xl font-bold text-yellow-600">{stats.sent}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-green-500">
            <p className="text-sm text-gray-600">Accepted</p>
            <p className="text-2xl font-bold text-green-600">{stats.accepted}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-red-500">
            <p className="text-sm text-gray-600">Expired</p>
            <p className="text-2xl font-bold text-red-600">{stats.expired}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-gray-500">
            <p className="text-sm text-gray-600">Cancelled</p>
            <p className="text-2xl font-bold text-gray-600">{stats.cancelled}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-green-500">
            <p className="text-sm text-gray-600">WhatsApp</p>
            <p className="text-2xl font-bold text-green-600">{stats.whatsapp}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600">Web</p>
            <p className="text-2xl font-bold text-blue-600">{stats.web}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Search by name, phone, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">All Types</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="web">Web</option>
          </select>

          <button
            onClick={fetchInvitations}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Invitations Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Invitee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Delivery
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Invited By
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Expires
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredInvitations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-gray-500">
                    No invitations found
                  </td>
                </tr>
              ) : (
                filteredInvitations.map((invitation) => {
                  const isExpired = new Date(invitation.expires_at) < new Date() &&
                                   !['accepted', 'cancelled'].includes(invitation.status)

                  return (
                    <tr key={invitation.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center">
                            <span className="text-purple-700 font-semibold">
                              {invitation.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {invitation.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">
                          {invitation.invitation_type === 'whatsapp'
                            ? invitation.phone || invitation.phone_number || invitation.email || 'N/A'
                            : invitation.email || invitation.phone || invitation.phone_number || 'N/A'
                          }
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white border border-gray-300">
                          {getTypeIcon(invitation.invitation_type)} {invitation.invitation_type || 'web'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {invitation.invitation_type === 'whatsapp' ? (
                          invitation.whatsapp_sent === true ? (
                            <div className="flex items-center gap-1">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-300">
                                ✓ Sent
                              </span>
                            </div>
                          ) : invitation.whatsapp_sent === false ? (
                            <div className="flex flex-col gap-1">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-300">
                                ✗ Failed
                              </span>
                              {invitation.whatsapp_error && (
                                <span className="text-xs text-red-600 truncate max-w-[150px]" title={invitation.whatsapp_error}>
                                  {invitation.whatsapp_error}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">Pending</span>
                          )
                        ) : (
                          <span className="text-xs text-gray-400">N/A</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          invitation.role === 'admin'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {invitation.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          getStatusColor(invitation.status, invitation.expires_at)
                        }`}>
                          {getStatusLabel(invitation.status, invitation.expires_at)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {invitation.inviter?.full_name || invitation.inviter?.email || (
                          invitation.invited_by ? (
                            <span className="text-gray-400" title={`User ID: ${invitation.invited_by}`}>
                              User {invitation.invited_by.slice(0, 8)}...
                            </span>
                          ) : (
                            <span className="text-gray-400">Unknown</span>
                          )
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(invitation.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {formatDate(invitation.expires_at)}
                        </div>
                        {isExpired && (
                          <div className="text-xs text-red-600 font-medium mt-1">Expired</div>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Info */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
          <p className="text-sm text-gray-700">
            Showing <span className="font-medium">{filteredInvitations.length}</span> of{' '}
            <span className="font-medium">{invitations.length}</span> invitations
          </p>
        </div>
      </div>
    </div>
  )
}
