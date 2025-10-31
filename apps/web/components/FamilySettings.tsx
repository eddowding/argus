'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import InviteTeamMemberModal from './InviteTeamMemberModal'

interface TeamMember {
  user_id: string
  name: string | null
  whatsapp_phone: string
  role: string
  joined_at: string
  email: string | null
  full_name: string | null
}

interface Invitation {
  id: string
  email: string
  name: string
  role: string
  status: string
  expiresAt: string
  createdAt: string
}

interface FamilySettingsProps {
  currentUserId: string
  userRole: string
  teamAccountId: string
}

export default function FamilySettings({ currentUserId, userRole, teamAccountId }: FamilySettingsProps) {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isAdmin = userRole === 'admin'

  useEffect(() => {
    loadFamilyData()
  }, [teamAccountId])

  const loadFamilyData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Load family members
      const membersResponse = await fetch(`/api/family/members?familyId=${teamAccountId}`)
      if (membersResponse.ok) {
        const membersData = await membersResponse.json()
        console.log('Loaded members:', membersData)
        setMembers(membersData.members || [])
      } else {
        console.error('Failed to load members:', membersResponse.status, await membersResponse.text())
      }

      // Load invitations (only for admins)
      if (isAdmin) {
        console.log('Fetching invitations as admin...')
        const invitationsResponse = await fetch('/api/invitations/list')
        console.log('Invitations response status:', invitationsResponse.status)
        if (invitationsResponse.ok) {
          const invitationsData = await invitationsResponse.json()
          console.log('Loaded invitations:', invitationsData)
          setInvitations(invitationsData.invitations || [])
        } else {
          const errorText = await invitationsResponse.text()
          console.error('Failed to load invitations:', invitationsResponse.status, errorText)
        }
      } else {
        console.log('Not admin, skipping invitations fetch')
      }
    } catch (err) {
      console.error('Failed to load family data:', err)
      setError('Failed to load family information')
    } finally {
      setLoading(false)
    }
  }

  const handleChangeRole = async (userId: string, currentRole: string, displayName: string) => {
    const newRole = currentRole === 'admin' ? 'contributor' : 'admin'
    const action = newRole === 'admin' ? 'promote' : 'demote'

    try {
      const response = await fetch('/api/family/change-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIdToChange: userId, newRole })
      })

      if (response.ok) {
        // Update local state
        setMembers(members.map(m =>
          m.user_id === userId ? { ...m, role: newRole } : m
        ))
        setError(null)
      } else {
        const data = await response.json()
        setError(data.error || `Failed to ${action} family member`)
      }
    } catch (err) {
      console.error(`Failed to ${action} family member:`, err)
      setError(`Failed to ${action} family member`)
    }
  }

  const handleRemoveMember = async (userId: string, displayName: string) => {
    try {
      const response = await fetch('/api/family/remove-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIdToRemove: userId })
      })

      if (response.ok) {
        // Remove from local state
        setMembers(members.filter(m => m.user_id !== userId))
        setError(null)
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to remove family member')
      }
    } catch (err) {
      console.error('Failed to remove family member:', err)
      setError('Failed to remove family member')
    }
  }

  const handleCancelInvitation = async (invitationId: string) => {
    try {
      const response = await fetch('/api/invitations/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId })
      })

      if (response.ok) {
        // Remove from local state
        setInvitations(invitations.filter(inv => inv.id !== invitationId))
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to cancel invitation')
      }
    } catch (err) {
      console.error('Failed to cancel invitation:', err)
      setError('Failed to cancel invitation')
    }
  }

  const handleInvitationSent = () => {
    setShowInviteModal(false)
    loadFamilyData() // Refresh the list
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-600">Loading family information...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Family Members */}
      <Card>
        <CardHeader>
          <CardTitle>Family Members</CardTitle>
          <CardDescription>
            People who can log messages and view the family timeline
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {members.map((member) => {
              const isCurrentUser = member.user_id === currentUserId
              const displayName = member.name || member.full_name || member.email || 'Unknown User'

              return (
                <div
                  key={member.user_id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                >
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
                      <span className="text-white font-semibold">
                        {displayName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <p className="font-medium text-gray-900">
                          {displayName}
                          {isCurrentUser && <span className="text-gray-500 text-sm ml-2">(You)</span>}
                        </p>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          member.role === 'admin'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {member.role === 'admin' ? 'Admin' : 'Contributor'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{member.whatsapp_phone}</p>
                      <p className="text-xs text-gray-500">Joined {formatDate(member.joined_at)}</p>
                    </div>
                  </div>

                  {isAdmin && !isCurrentUser && (
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={() => {
                          const newRole = member.role === 'admin' ? 'contributor' : 'admin'
                          const action = newRole === 'admin' ? 'promote to admin' : 'demote to contributor'
                          if (confirm(`${action === 'promote to admin' ? 'Promote' : 'Demote'} ${displayName} to ${newRole}?`)) {
                            handleChangeRole(member.user_id, member.role, displayName)
                          }
                        }}
                      >
                        {member.role === 'admin' ? 'Make Contributor' : 'Make Admin'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => {
                          if (confirm(`Remove ${displayName} from the family? They will lose access to all family messages and data.`)) {
                            handleRemoveMember(member.user_id, displayName)
                          }
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Pending Invitations (Admin Only) */}
      {isAdmin && invitations.filter(inv => ['pending', 'sent'].includes(inv.status)).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
            <CardDescription>
              Invitations that haven't been accepted yet
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {invitations
                .filter(inv => ['pending', 'sent'].includes(inv.status))
                .map((invitation) => {
                  const isExpired = new Date(invitation.expiresAt) < new Date()

                  return (
                    <div
                      key={invitation.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <p className="font-medium text-gray-900">{invitation.name}</p>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            invitation.role === 'admin'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {invitation.role === 'admin' ? 'Admin' : 'Contributor'}
                          </span>
                          {isExpired && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              Expired
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">{invitation.email}</p>
                        <p className="text-xs text-gray-500">
                          {isExpired ? 'Expired' : 'Expires'} {formatDate(invitation.expiresAt)}
                        </p>
                      </div>

                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCancelInvitation(invitation.id)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Invite Button (Admin Only) */}
      {isAdmin && (
        <div className="flex justify-start">
          <Button
            onClick={() => setShowInviteModal(true)}
            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
          >
            + Invite Family Member
          </Button>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteTeamMemberModal
          onClose={() => setShowInviteModal(false)}
          onInvitationSent={handleInvitationSent}
        />
      )}
    </div>
  )
}