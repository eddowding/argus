'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import FamilySettings from './FamilySettings'

interface User {
  id: string
  email?: string
  created_at: string
  user_metadata?: {
    full_name?: string
  }
}

interface FamilyData {
  team_account_id: string
  role: string
  whatsapp_phone: string
  team_accounts: {
    id: string
    subscription_status: string
    created_by: string
    team_context?: any
    context_last_updated?: string
    context_message_count?: number
  }
  project_profiles: {
    id: string
    name: string
    birth_date: string
  }[]
  invitations?: {
    id: string
    email: string
    name: string
    role: string
    status: string
    expires_at: string
    created_at: string
  }[]
}

interface AccountSettingsProps {
  user: User
  familyData: FamilyData | null
}

export default function AccountSettings({ user, familyData }: AccountSettingsProps) {
  const [deleteStep, setDeleteStep] = useState(0) // 0 = not started, 1 = backup offer, 2 = confirmation
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloadingBackup, setDownloadingBackup] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState(false)
  const [isEditingEmail, setIsEditingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [savingEmail, setSavingEmail] = useState(false)
  const [emailChangeSuccess, setEmailChangeSuccess] = useState(false)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false)
  const [isAddingChild, setIsAddingChild] = useState(false)
  const [editingChildId, setEditingChildId] = useState<string | null>(null)
  const [projectFormData, setChildFormData] = useState({ name: '', birth_date: '' })
  const [savingChild, setSavingChild] = useState(false)
  const [deletingChildId, setDeletingChildId] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const isAccountOwner = familyData?.team_accounts?.created_by === user.id
  const projectName = familyData?.project_profiles?.[0]?.name || 'your project'

  const handleSaveProfile = async () => {
    setSavingProfile(true)
    setError(null)
    setProfileSuccess(false)

    try {
      const response = await fetch('/api/profile/update', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ full_name: fullName })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update profile')
      }

      setProfileSuccess(true)
      setIsEditingProfile(false)

      // Refresh the page to show updated data
      router.refresh()

      // Clear success message after 3 seconds
      setTimeout(() => setProfileSuccess(false), 3000)
    } catch (error: any) {
      setError(error.message)
    } finally {
      setSavingProfile(false)
    }
  }

  const handleCancelEdit = () => {
    setFullName(user.user_metadata?.full_name || '')
    setIsEditingProfile(false)
    setError(null)
  }

  const handleChangeEmail = async () => {
    setSavingEmail(true)
    setError(null)
    setEmailChangeSuccess(false)

    try {
      const response = await fetch('/api/profile/update-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ new_email: newEmail })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update email')
      }

      setEmailChangeSuccess(true)
      setPendingEmail(data.pending_email)
      setIsEditingEmail(false)
      setNewEmail('')

      // Clear success message after 10 seconds
      setTimeout(() => setEmailChangeSuccess(false), 10000)
    } catch (error: any) {
      setError(error.message)
    } finally {
      setSavingEmail(false)
    }
  }

  const handleCancelEmailEdit = () => {
    setNewEmail('')
    setIsEditingEmail(false)
    setError(null)
  }

  const handleChangePassword = async () => {
    setSavingPassword(true)
    setError(null)
    setPasswordChangeSuccess(false)

    // Validate passwords
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all password fields')
      setSavingPassword(false)
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match')
      setSavingPassword(false)
      return
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long')
      setSavingPassword(false)
      return
    }

    try {
      const response = await fetch('/api/profile/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to change password')
      }

      setPasswordChangeSuccess(true)
      setIsChangingPassword(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      // Clear success message after 5 seconds
      setTimeout(() => setPasswordChangeSuccess(false), 5000)
    } catch (error: any) {
      setError(error.message)
    } finally {
      setSavingPassword(false)
    }
  }

  const handleCancelPasswordChange = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setIsChangingPassword(false)
    setError(null)
  }

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true)
    setError(null)

    try {
      const response = await fetch('/api/export-data', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error('Failed to export data')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `parentlog-backup-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error: any) {
      setError(error.message)
    } finally {
      setDownloadingBackup(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      setError('Please type DELETE to confirm')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Call the delete account API
      const response = await fetch('/api/delete-account', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete account')
      }

      // Account deleted successfully, redirect to homepage
      router.push('/?deleted=true')
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const resetDeleteFlow = () => {
    setDeleteStep(0)
    setDeleteConfirmText('')
    setError(null)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const handleAddChild = () => {
    setIsAddingChild(true)
    setChildFormData({ name: '', birth_date: '' })
    setError(null)
  }

  const handleEditChild = (project: { id: string; name: string; birth_date: string }) => {
    setEditingChildId(project.id)
    setChildFormData({ name: project.name, birth_date: project.birth_date })
    setError(null)
  }

  const handleCancelChildEdit = () => {
    setIsAddingChild(false)
    setEditingChildId(null)
    setChildFormData({ name: '', birth_date: '' })
    setError(null)
  }

  const handleSaveChild = async () => {
    if (!projectFormData.name.trim() || !projectFormData.birth_date) {
      setError('Please fill in all fields')
      return
    }

    setSavingChild(true)
    setError(null)

    try {
      if (isAddingChild) {
        // Add new project
        const { error: insertError } = await supabase
          .from('project_profiles')
          .insert({
            name: projectFormData.name.trim(),
            birth_date: projectFormData.birth_date,
            team_account_id: familyData?.team_account_id
          })

        if (insertError) throw insertError
      } else if (editingChildId) {
        // Update existing project
        const { error: updateError } = await supabase
          .from('project_profiles')
          .update({
            name: projectFormData.name.trim(),
            birth_date: projectFormData.birth_date
          })
          .eq('id', editingChildId)

        if (updateError) throw updateError
      }

      // Reset form and refresh
      handleCancelChildEdit()
      router.refresh()
    } catch (error: any) {
      setError(error.message)
    } finally {
      setSavingChild(false)
    }
  }

  const handleDeleteChild = async (projectId: string) => {
    if (!confirm('Are you sure you want to delete this project profile? This action cannot be undone.')) {
      return
    }

    setDeletingChildId(projectId)
    setError(null)

    try {
      const { error: deleteError } = await supabase
        .from('project_profiles')
        .delete()
        .eq('id', projectId)

      if (deleteError) throw deleteError

      router.refresh()
    } catch (error: any) {
      setError(error.message)
    } finally {
      setDeletingChildId(null)
    }
  }

  return (
    <div className="space-y-4 md:space-y-8">
      {/* Success Messages - Compact on mobile */}
      {profileSuccess && (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-300 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-green-400 rounded-lg md:rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 md:w-5 md:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-sm md:text-base font-semibold text-green-900">Profile updated successfully!</p>
          </div>
        </div>
      )}

      {emailChangeSuccess && (
        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-300 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-start gap-3 md:gap-4">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-blue-400 rounded-lg md:rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 md:w-5 md:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-sm md:text-base font-semibold text-blue-900 mb-1">Verification email sent!</p>
              <p className="text-sm md:text-base text-blue-800">
                Please check <strong>{pendingEmail}</strong> and click the confirmation link to complete the email change.
              </p>
            </div>
          </div>
        </div>
      )}

      {passwordChangeSuccess && (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-300 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-green-400 rounded-lg md:rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 md:w-5 md:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-sm md:text-base font-semibold text-green-900">Password changed successfully!</p>
          </div>
        </div>
      )}

      {/* Account Information - Compact on mobile */}
      <div className="bg-white rounded-2xl md:rounded-3xl shadow-lg overflow-hidden">
        <div className="px-4 py-3 md:px-6 md:py-4 bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
          <h2 className="text-lg md:text-xl font-bold text-gray-900" style={{ letterSpacing: '-0.02em' }}>Account Information</h2>
        </div>

        <div className="px-4 py-4 md:px-6 md:py-5">
          {error && (
            <div className="mb-4 bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-300 rounded-2xl p-4">
              <p className="text-sm font-medium text-red-800">{error}</p>
            </div>
          )}

          <dl className="space-y-4">
            {/* Full Name */}
            <div className="border-b border-gray-200 pb-4">
              {isEditingProfile ? (
                <div>
                  <label htmlFor="full-name" className="block text-sm font-semibold text-gray-900 mb-2">
                    Full Name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                    placeholder="Enter your full name"
                    maxLength={100}
                  />
                  <div className="mt-3 md:mt-4 flex gap-2 md:gap-3">
                    <button
                      onClick={handleCancelEdit}
                      disabled={savingProfile}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 border-2 border-gray-300 text-sm md:text-base font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveProfile}
                      disabled={savingProfile || !fullName.trim()}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 bg-lime-400 text-sm md:text-base font-semibold text-black rounded-full hover:bg-lime-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md min-h-[44px]"
                    >
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between">
                  <div>
                    <dt className="text-sm font-medium text-gray-500 mb-1">Full Name</dt>
                    <dd className="text-base text-gray-900 font-medium">
                      {user.user_metadata?.full_name || (
                        <span className="text-gray-400 italic">Not set</span>
                      )}
                    </dd>
                  </div>
                  <button
                    onClick={() => setIsEditingProfile(true)}
                    className="px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 rounded-full transition-colors"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>

            {/* Email */}
            <div className="border-b border-gray-200 pb-4">
              {isEditingEmail ? (
                <div>
                  <label htmlFor="new-email" className="block text-sm font-semibold text-gray-900 mb-2">
                    New Email Address
                  </label>
                  <input
                    id="new-email"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                    placeholder="Enter your new email address"
                  />
                  <p className="mt-2 md:mt-3 text-xs md:text-sm text-gray-500">
                    You'll receive a verification email at the new address. Your email won't change until you click the confirmation link.
                  </p>
                  <div className="mt-3 md:mt-4 flex gap-2 md:gap-3">
                    <button
                      onClick={handleCancelEmailEdit}
                      disabled={savingEmail}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 border-2 border-gray-300 text-sm md:text-base font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleChangeEmail}
                      disabled={savingEmail || !newEmail.trim()}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 bg-blue-600 text-sm md:text-base font-semibold text-white rounded-full hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md min-h-[44px]"
                    >
                      {savingEmail ? 'Sending...' : 'Send Verification'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between">
                  <div>
                    <dt className="text-sm font-medium text-gray-500 mb-1">Email</dt>
                    <dd className="text-base text-gray-900 font-medium">{user.email}</dd>
                  </div>
                  <button
                    onClick={() => setIsEditingEmail(true)}
                    className="px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 rounded-full transition-colors"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>

            {/* Password */}
            <div className="border-b border-gray-200 pb-4">
              {isChangingPassword ? (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Change Password</h3>
                  <div className="space-y-3 md:space-y-4">
                    <div>
                      <label htmlFor="current-password" className="block text-sm font-medium text-gray-700 mb-2">
                        Current Password
                      </label>
                      <input
                        id="current-password"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                        placeholder="Enter your current password"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 mb-2">
                        New Password
                      </label>
                      <input
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                        placeholder="Enter your new password (min 8 characters)"
                      />
                    </div>
                    <div>
                      <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 mb-2">
                        Confirm New Password
                      </label>
                      <input
                        id="confirm-password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                        placeholder="Confirm your new password"
                      />
                    </div>
                  </div>
                  <p className="mt-2 md:mt-3 text-xs md:text-sm text-gray-500">
                    Password must be at least 8 characters long
                  </p>
                  <div className="mt-3 md:mt-4 flex gap-2 md:gap-3">
                    <button
                      onClick={handleCancelPasswordChange}
                      disabled={savingPassword}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 border-2 border-gray-300 text-sm md:text-base font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleChangePassword}
                      disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                      className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-3 bg-purple-600 text-sm md:text-base font-semibold text-white rounded-full hover:bg-purple-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md min-h-[44px]"
                    >
                      {savingPassword ? 'Changing...' : 'Change Password'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between">
                  <div>
                    <dt className="text-sm font-medium text-gray-500 mb-1">Password</dt>
                    <dd className="text-base text-gray-900 font-medium">••••••••</dd>
                  </div>
                  <button
                    onClick={() => setIsChangingPassword(true)}
                    className="px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 rounded-full transition-colors"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>

            {/* Account Created (Read-only) */}
            <div className="border-b border-gray-200 pb-4">
              <dt className="text-sm font-medium text-gray-500 mb-1">Account Created</dt>
              <dd className="text-base text-gray-900 font-medium">{formatDate(user.created_at)}</dd>
            </div>

            {familyData && (
              <>
                {/* WhatsApp Phone (Future: will be editable) */}
                <div className="border-b border-gray-100 pb-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <dt className="text-sm font-medium text-gray-500 mb-1">WhatsApp Phone</dt>
                      <dd className="text-base text-gray-900 font-medium">{familyData.whatsapp_phone}</dd>
                    </div>
                    {/* TODO: Add Change button when phone editing is implemented */}
                  </div>
                </div>

                {/* Family Role (Read-only) */}
                <div className="border-b border-gray-100 pb-4">
                  <dt className="text-sm font-medium text-gray-500 mb-1">Family Role</dt>
                  <dd>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      familyData.role === 'admin'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {familyData.role === 'admin' ? 'Family Admin' : 'Contributor'}
                    </span>
                  </dd>
                </div>

                {/* Subscription (Read-only) */}
                <div>
                  <dt className="text-sm font-medium text-gray-500 mb-1">Subscription</dt>
                  <dd>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      familyData.team_accounts.subscription_status === 'premium'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {familyData.team_accounts.subscription_status === 'premium' ? 'Premium' : 'Free'}
                    </span>
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* Children - Compact on mobile */}
      {familyData && (
        <div className="bg-white rounded-2xl md:rounded-3xl shadow-lg overflow-hidden">
          <div className="px-4 py-4 md:px-8 md:py-6 bg-gradient-to-r from-purple-50 to-pink-50 border-b border-purple-100 flex items-center justify-between gap-2">
            <h2 className="text-lg md:text-2xl font-bold text-gray-900" style={{ letterSpacing: '-0.02em' }}>Children</h2>
            {!isAddingChild && !editingChildId && (
              <button
                onClick={handleAddChild}
                className="inline-flex items-center gap-1.5 md:gap-2 px-3 py-2 md:px-5 md:py-2.5 bg-purple-600 text-white rounded-full text-xs md:text-sm font-semibold hover:bg-purple-700 transition-colors shadow-md min-h-[44px]"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                <span className="hidden sm:inline">Add Child</span>
                <span className="sm:hidden">Add</span>
              </button>
            )}
          </div>

          <div className="p-4 md:p-8 space-y-3 md:space-y-4">
            {/* Add Child Form */}
            {isAddingChild && (
              <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 rounded-xl md:rounded-2xl p-4 md:p-6">
                <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-4">Add New Child</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                  <div>
                    <label htmlFor="project-name" className="block text-sm font-semibold text-gray-900 mb-2">
                      Name
                    </label>
                    <input
                      id="project-name"
                      type="text"
                      value={projectFormData.name}
                      onChange={(e) => setChildFormData({ ...projectFormData, name: e.target.value })}
                      className="w-full px-3 py-2.5 md:px-4 md:py-2.5 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                      placeholder="Child's name"
                    />
                  </div>
                  <div>
                    <label htmlFor="project-birth-date" className="block text-sm font-semibold text-gray-900 mb-2">
                      Birth Date
                    </label>
                    <input
                      id="project-birth-date"
                      type="date"
                      value={projectFormData.birth_date}
                      onChange={(e) => setChildFormData({ ...projectFormData, birth_date: e.target.value })}
                      className="w-full px-3 py-2.5 md:px-4 md:py-2.5 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                    />
                  </div>
                </div>
                <div className="flex gap-2 md:gap-3">
                  <button
                    onClick={handleCancelChildEdit}
                    disabled={savingChild}
                    className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-2.5 border-2 border-gray-300 text-xs md:text-sm font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveChild}
                    disabled={savingChild || !projectFormData.name.trim() || !projectFormData.birth_date}
                    className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-2.5 bg-lime-400 text-xs md:text-sm font-semibold text-black rounded-full hover:bg-lime-300 transition-colors disabled:opacity-50 shadow-md min-h-[44px]"
                  >
                    {savingChild ? 'Saving...' : 'Save Child'}
                  </button>
                </div>
              </div>
            )}

            {/* Existing Children */}
            {familyData.project_profiles.map((project) => (
              <div key={project.id}>
                {editingChildId === project.id ? (
                  <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 rounded-xl md:rounded-2xl p-4 md:p-6">
                    <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-4">Edit Child</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                      <div>
                        <label htmlFor={`edit-project-name-${project.id}`} className="block text-sm font-semibold text-gray-900 mb-2">
                          Name
                        </label>
                        <input
                          id={`edit-project-name-${project.id}`}
                          type="text"
                          value={projectFormData.name}
                          onChange={(e) => setChildFormData({ ...projectFormData, name: e.target.value })}
                          className="w-full px-3 py-2.5 md:px-4 md:py-2.5 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                          placeholder="Child's name"
                        />
                      </div>
                      <div>
                        <label htmlFor={`edit-project-birth-date-${project.id}`} className="block text-sm font-semibold text-gray-900 mb-2">
                          Birth Date
                        </label>
                        <input
                          id={`edit-project-birth-date-${project.id}`}
                          type="date"
                          value={projectFormData.birth_date}
                          onChange={(e) => setChildFormData({ ...projectFormData, birth_date: e.target.value })}
                          className="w-full px-3 py-2.5 md:px-4 md:py-2.5 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-sm md:text-base transition-all"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 md:gap-3">
                      <button
                        onClick={handleCancelChildEdit}
                        disabled={savingChild}
                        className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-2.5 border-2 border-gray-300 text-xs md:text-sm font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 min-h-[44px]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveChild}
                        disabled={savingChild || !projectFormData.name.trim() || !projectFormData.birth_date}
                        className="flex-1 md:flex-none px-4 py-2.5 md:px-6 md:py-2.5 bg-lime-400 text-xs md:text-sm font-semibold text-black rounded-full hover:bg-lime-300 transition-colors disabled:opacity-50 shadow-md min-h-[44px]"
                      >
                        {savingChild ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-100 rounded-xl md:rounded-2xl p-4 md:p-6 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 md:gap-5 min-w-0">
                        <div className="w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center shadow-md flex-shrink-0">
                          <span className="text-white text-xl md:text-2xl font-bold">
                            {project.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base md:text-xl font-bold text-gray-900 mb-0.5 md:mb-1 truncate">{project.name}</h3>
                          <p className="text-sm md:text-base text-gray-600">Born {formatDate(project.birth_date)}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 md:gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleEditChild(project)}
                          className="p-2 md:p-2.5 text-blue-700 hover:bg-blue-50 rounded-full transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                          title="Edit project"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteChild(project.id)}
                          disabled={deletingChildId === project.id}
                          className="p-2 md:p-2.5 text-red-700 hover:bg-red-50 rounded-full transition-colors disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center"
                          title="Delete project"
                        >
                          {deletingChildId === project.id ? (
                            <div className="w-5 h-5 border-2 border-red-700 border-t-transparent rounded-full animate-spin"></div>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending Invitations */}
      {familyData?.invitations && familyData.invitations.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Pending Invitations</h2>
          <p className="text-sm text-gray-600 mb-4">
            Invitations you've sent that haven't been accepted yet
          </p>
          <div className="space-y-3">
            {familyData.invitations.map((invitation) => {
              const isExpired = new Date(invitation.expires_at) < new Date()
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
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        isExpired
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {isExpired ? 'Expired' : invitation.status}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{invitation.email}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {isExpired ? 'Expired' : 'Expires'} {formatDate(invitation.expires_at)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Family Context - Compact on mobile */}
      {familyData && familyData.team_accounts.team_context && Object.keys(familyData.team_accounts.team_context).length > 0 && (
        <div className="bg-white rounded-2xl md:rounded-3xl shadow-lg overflow-hidden">
          <div className="px-4 py-4 md:px-8 md:py-6 bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100">
            <div className="flex items-start justify-between gap-3 mb-2 md:mb-0">
              <div>
                <h2 className="text-lg md:text-2xl font-bold text-gray-900 mb-0.5 md:mb-1" style={{ letterSpacing: '-0.02em' }}>Family Context</h2>
                <p className="text-xs md:text-sm text-gray-600">
                  AI-generated summary of your family's journey
                </p>
              </div>
              <a
                href="/dashboard/family-context"
                className="inline-flex items-center gap-1.5 md:gap-2 px-3 py-2 md:px-5 md:py-2.5 bg-indigo-600 text-white rounded-full text-xs md:text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-md min-h-[44px] flex-shrink-0"
              >
                <span className="hidden sm:inline">View Full Context</span>
                <span className="sm:hidden">View</span>
                <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </a>
            </div>
          </div>

          <div className="p-4 md:p-8">
            {/* Context Metadata */}
            <div className="mb-6 flex flex-wrap gap-4 text-sm">
              {familyData.team_accounts.context_last_updated && (
                <div className="flex items-center gap-2 text-gray-600">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Last updated: {new Date(familyData.team_accounts.context_last_updated).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              )}
              {familyData.team_accounts.context_message_count !== undefined && (
                <div className="flex items-center gap-2 text-gray-600">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                  <span>{familyData.team_accounts.context_message_count} messages analyzed</span>
                </div>
              )}
            </div>

            {/* Context Preview */}
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border-2 border-indigo-100 rounded-2xl p-6">
              <div className="space-y-4">
                {/* Show key sections from the context */}
                {familyData.team_accounts.team_context.family_overview && (
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Family Overview</h3>
                    <div className="text-base text-gray-700">
                      {familyData.team_accounts.team_context.family_overview.projectren && (
                        <div className="mb-2">
                          <span className="font-semibold">Children: </span>
                          {Array.isArray(familyData.team_accounts.team_context.family_overview.projectren)
                            ? familyData.team_accounts.team_context.family_overview.projectren.map((project: any) =>
                                typeof project === 'string' ? project : project.name
                              ).join(', ')
                            : String(familyData.team_accounts.team_context.family_overview.projectren)}
                        </div>
                      )}
                      {familyData.team_accounts.team_context.family_overview.household && (
                        <div>
                          <span className="font-semibold">Household: </span>
                          {String(familyData.team_accounts.team_context.family_overview.household)}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {familyData.team_accounts.team_context.current_focus && Array.isArray(familyData.team_accounts.team_context.current_focus) && familyData.team_accounts.team_context.current_focus.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Current Focus</h3>
                    <ul className="space-y-1 text-base text-gray-700">
                      {familyData.team_accounts.team_context.current_focus.slice(0, 3).map((item: any, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-indigo-600 mt-1">•</span>
                          <span>{typeof item === 'string' ? item : item.topic || JSON.stringify(item)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Show abbreviated message if context is complex */}
                <div className="pt-4 border-t border-indigo-200">
                  <p className="text-sm text-gray-600 italic">
                    This is a preview of your family context. Click "View Full Context" above to see the complete AI-generated summary including patterns, communication style, and recent events.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Family Members & Invitations - Compact on mobile */}
      {familyData && (
        <div className="bg-white rounded-2xl md:rounded-3xl shadow-lg overflow-hidden">
          <div className="px-4 py-4 md:px-8 md:py-6 bg-gradient-to-r from-cyan-50 to-blue-50 border-b border-cyan-100">
            <h2 className="text-lg md:text-2xl font-bold text-gray-900" style={{ letterSpacing: '-0.02em' }}>Family Management</h2>
          </div>
          <div className="p-4 md:p-8">
            <FamilySettings
              currentUserId={user.id}
              userRole={familyData.role}
              teamAccountId={familyData.team_account_id}
            />
          </div>
        </div>
      )}

      {/* Danger Zone - Compact on mobile */}
      <div className="bg-white rounded-2xl md:rounded-3xl shadow-lg overflow-hidden border-2 border-red-300">
        <div className="px-4 py-4 md:px-8 md:py-6 bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-200">
          <h2 className="text-lg md:text-2xl font-bold text-red-900" style={{ letterSpacing: '-0.02em' }}>Danger Zone</h2>
        </div>

        <div className="p-4 md:p-8">
          <div className="bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-300 rounded-xl md:rounded-2xl p-4 md:p-6 mb-4 md:mb-6">
          <div className="flex gap-2 md:gap-3">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 md:h-5 md:w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-red-800">Warning: Account Deletion</h3>
              <div className="mt-2 text-xs md:text-sm text-red-700">
                <p>Deleting your account will permanently remove:</p>
                <ul className="list-disc list-inside mt-1 space-y-0.5 md:space-y-1">
                  <li>Your account and login credentials</li>
                  <li>All messages and timeline data for {projectName}</li>
                  <li>All photos and media files</li>
                  <li>Child profile and family account data</li>
                  {isAccountOwner && <li>The entire family account (affects all family members)</li>}
                </ul>
                <p className="mt-2 font-medium">This action cannot be undone.</p>
              </div>
            </div>
          </div>
        </div>

          {deleteStep === 0 ? (
          <button
            onClick={() => setDeleteStep(1)}
            className="inline-flex items-center gap-1.5 md:gap-2 px-4 py-2.5 md:px-6 md:py-3 border-2 border-red-400 text-sm md:text-base font-semibold rounded-full text-red-700 bg-white hover:bg-red-50 transition-colors min-h-[44px]"
          >
            <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Delete Account
          </button>
        ) : deleteStep === 1 ? (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-blue-800">Backup Your Data</h3>
                  <div className="mt-2 text-sm text-blue-700">
                    <p>Before deleting your account, would you like to download a backup of all your data?</p>
                    <p className="mt-2">This includes:</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      <li>All messages and timeline entries</li>
                      <li>Child profile information</li>
                      <li>Family account details</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 md:gap-3">
              <button
                onClick={resetDeleteFlow}
                className="flex-1 px-4 py-2.5 md:px-6 md:py-3 border-2 border-gray-300 text-sm md:text-base font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors min-h-[44px]"
              >
                Cancel
              </button>
              <button
                onClick={() => setDeleteStep(2)}
                className="flex-1 px-4 py-2.5 md:px-6 md:py-3 border-2 border-blue-400 text-sm md:text-base font-semibold text-blue-700 bg-white rounded-full hover:bg-blue-50 transition-colors min-h-[44px]"
              >
                Skip Backup
              </button>
              <button
                onClick={async () => {
                  await handleDownloadBackup()
                  if (!error) {
                    setDeleteStep(2)
                  }
                }}
                disabled={downloadingBackup}
                className="flex-1 px-4 py-2.5 md:px-6 md:py-3 bg-blue-600 text-sm md:text-base font-semibold text-white rounded-full hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md min-h-[44px]"
              >
                {downloadingBackup ? 'Downloading...' : 'Download & Continue'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="delete-confirm" className="block text-sm md:text-base font-semibold text-gray-900 mb-2 md:mb-3">
                Type <span className="font-mono font-bold text-red-600">DELETE</span> to permanently delete your account:
              </label>
              <input
                id="delete-confirm"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="block w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-red-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-red-400 text-sm md:text-base transition-all"
                placeholder="Type DELETE here"
                autoFocus
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2 md:gap-3">
              <button
                onClick={resetDeleteFlow}
                className="flex-1 px-4 py-2.5 md:px-6 md:py-3 border-2 border-gray-300 text-sm md:text-base font-semibold text-gray-700 rounded-full hover:bg-gray-50 transition-colors min-h-[44px]"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={loading || deleteConfirmText !== 'DELETE'}
                className="flex-1 px-4 py-2.5 md:px-6 md:py-3 bg-red-600 text-sm md:text-base font-semibold text-white rounded-full hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md min-h-[44px]"
              >
                {loading ? 'Deleting...' : 'Permanently Delete Account'}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}