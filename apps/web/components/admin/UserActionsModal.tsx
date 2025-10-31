'use client'

import { useState } from 'react'
import { X, AlertTriangle, Ban, Trash2, RotateCcw, Shield } from 'lucide-react'

interface User {
  id: string
  email: string
  status?: string
  suspended_at?: string
  suspension_reason?: string
}

interface UserActionsModalProps {
  user: User
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

type ActionType = 'suspend' | 'unsuspend' | 'soft-delete' | 'hard-delete' | null

export default function UserActionsModal({ user, isOpen, onClose, onSuccess }: UserActionsModalProps) {
  const [selectedAction, setSelectedAction] = useState<ActionType>(null)
  const [reason, setReason] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isSuspended = user.status === 'suspended'
  const isDeleted = user.status === 'deleted'

  const handleAction = async () => {
    if (!selectedAction) return

    setIsLoading(true)
    setError(null)

    try {
      let endpoint = ''
      let body: any = { userId: user.id }

      switch (selectedAction) {
        case 'suspend':
          endpoint = '/api/admin/users/suspend'
          body.reason = reason
          break
        case 'unsuspend':
          endpoint = '/api/admin/users/unsuspend'
          break
        case 'soft-delete':
          endpoint = '/api/admin/users/delete'
          body.reason = reason
          body.hardDelete = false
          break
        case 'hard-delete':
          endpoint = '/api/admin/users/delete'
          body.reason = reason
          body.hardDelete = true
          break
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to perform action')
      }

      onSuccess()
      handleClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setSelectedAction(null)
    setReason('')
    setConfirmText('')
    setError(null)
    onClose()
  }

  const getActionConfig = () => {
    switch (selectedAction) {
      case 'suspend':
        return {
          title: 'Suspend User',
          icon: Ban,
          color: 'orange',
          description: 'The user will be unable to access their account. Their data will be preserved and the account can be reactivated later.',
          confirmRequired: false,
          confirmPhrase: ''
        }
      case 'unsuspend':
        return {
          title: 'Unsuspend User',
          icon: RotateCcw,
          color: 'green',
          description: 'The user will regain access to their account and all their data.',
          confirmRequired: false,
          confirmPhrase: ''
        }
      case 'soft-delete':
        return {
          title: 'Delete User (Soft)',
          icon: Trash2,
          color: 'red',
          description: 'The user account will be marked as deleted but all data will be preserved. This action can be reversed if needed.',
          confirmRequired: true,
          confirmPhrase: 'DELETE'
        }
      case 'hard-delete':
        return {
          title: 'Permanently Delete User',
          icon: AlertTriangle,
          color: 'red',
          description: 'The user and ALL associated data will be permanently deleted. This action CANNOT be undone!',
          confirmRequired: true,
          confirmPhrase: 'PERMANENTLY DELETE'
        }
      default:
        return null
    }
  }

  if (!isOpen) return null

  const config = getActionConfig()

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <Shield className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              {config ? config.title : 'User Actions'}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* User Info */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-600 mb-1">User</div>
            <div className="font-medium text-gray-900">{user.email}</div>
            <div className="text-xs text-gray-500 mt-1">ID: {user.id}</div>
            {isSuspended && (
              <div className="mt-2 text-sm text-orange-600">
                Currently suspended
                {user.suspended_at && ` on ${new Date(user.suspended_at).toLocaleDateString()}`}
                {user.suspension_reason && (
                  <div className="text-xs text-gray-600 mt-1">Reason: {user.suspension_reason}</div>
                )}
              </div>
            )}
            {isDeleted && (
              <div className="mt-2 text-sm text-red-600">
                Currently marked as deleted
              </div>
            )}
          </div>

          {/* Action Selection */}
          {!selectedAction && (
            <div className="space-y-3">
              <h3 className="font-medium text-gray-900 mb-3">Select an action:</h3>

              {!isSuspended && !isDeleted && (
                <button
                  onClick={() => setSelectedAction('suspend')}
                  className="w-full p-4 border-2 border-orange-200 rounded-lg hover:border-orange-400 hover:bg-orange-50 transition-all text-left"
                >
                  <div className="flex items-center">
                    <Ban className="w-5 h-5 text-orange-600 mr-3" />
                    <div>
                      <div className="font-medium text-gray-900">Suspend User</div>
                      <div className="text-sm text-gray-600">Temporarily block access</div>
                    </div>
                  </div>
                </button>
              )}

              {isSuspended && (
                <button
                  onClick={() => setSelectedAction('unsuspend')}
                  className="w-full p-4 border-2 border-green-200 rounded-lg hover:border-green-400 hover:bg-green-50 transition-all text-left"
                >
                  <div className="flex items-center">
                    <RotateCcw className="w-5 h-5 text-green-600 mr-3" />
                    <div>
                      <div className="font-medium text-gray-900">Unsuspend User</div>
                      <div className="text-sm text-gray-600">Restore account access</div>
                    </div>
                  </div>
                </button>
              )}

              {!isDeleted && (
                <button
                  onClick={() => setSelectedAction('soft-delete')}
                  className="w-full p-4 border-2 border-red-200 rounded-lg hover:border-red-400 hover:bg-red-50 transition-all text-left"
                >
                  <div className="flex items-center">
                    <Trash2 className="w-5 h-5 text-red-600 mr-3" />
                    <div>
                      <div className="font-medium text-gray-900">Delete User (Soft)</div>
                      <div className="text-sm text-gray-600">Mark as deleted, preserve data</div>
                    </div>
                  </div>
                </button>
              )}

              <button
                onClick={() => setSelectedAction('hard-delete')}
                className="w-full p-4 border-2 border-red-600 rounded-lg hover:border-red-700 hover:bg-red-100 transition-all text-left"
              >
                <div className="flex items-center">
                  <AlertTriangle className="w-5 h-5 text-red-700 mr-3" />
                  <div>
                    <div className="font-medium text-gray-900">Permanently Delete User</div>
                    <div className="text-sm text-red-600">Delete all data - cannot be undone!</div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Action Confirmation */}
          {selectedAction && config && (
            <div className="space-y-4">
              <div className={`p-4 bg-${config.color}-50 border border-${config.color}-200 rounded-lg`}>
                <div className="flex items-start">
                  <config.icon className={`w-5 h-5 text-${config.color}-600 mr-3 mt-0.5`} />
                  <div>
                    <div className="font-medium text-gray-900 mb-1">{config.title}</div>
                    <div className="text-sm text-gray-700">{config.description}</div>
                  </div>
                </div>
              </div>

              {/* Reason Input */}
              {(selectedAction === 'suspend' || selectedAction === 'soft-delete' || selectedAction === 'hard-delete') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reason {selectedAction === 'hard-delete' && <span className="text-red-600">*</span>}
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter reason for this action..."
                    required={selectedAction === 'hard-delete'}
                  />
                </div>
              )}

              {/* Confirmation Input */}
              {config.confirmRequired && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Type <code className="bg-gray-100 px-2 py-1 rounded text-red-600 font-mono">{config.confirmPhrase}</code> to confirm
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder={config.confirmPhrase}
                  />
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => setSelectedAction(null)}
                  disabled={isLoading}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  onClick={handleAction}
                  disabled={
                    isLoading ||
                    (config.confirmRequired && confirmText !== config.confirmPhrase) ||
                    (selectedAction === 'hard-delete' && !reason.trim())
                  }
                  className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    config.color === 'green'
                      ? 'bg-green-600 hover:bg-green-700'
                      : config.color === 'orange'
                      ? 'bg-orange-600 hover:bg-orange-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {isLoading ? 'Processing...' : `Confirm ${config.title}`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
