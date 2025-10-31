'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { normalizePhone, formatPhoneForDisplay } from '@/lib/utils/phone'

interface InvitationData {
  team_account_id: string
  phone_number: string
  email?: string
  name: string
  role: string
  invited_by: string
  inviter_name?: string
  project_name?: string
}

export default function AcceptInvitationPage() {
  const params = useParams()
  const router = useRouter()
  const token = params.token as string

  const [invitation, setInvitation] = useState<InvitationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [accepting, setAccepting] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationSent, setVerificationSent] = useState(false)
  const [sentCode, setSentCode] = useState('')
  const [autoChecking, setAutoChecking] = useState(false)

  const supabase = createClient()

  // Load invitation details
  useEffect(() => {
    const loadInvitation = async () => {
      try {
        const response = await fetch('/api/invitations/verify-magic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token })
        })

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || 'Invalid or expired invitation link')
        }

        const data = await response.json()
        setInvitation(data.invitation)
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadInvitation()
  }, [token])

  // Auto-check for verification via Realtime
  useEffect(() => {
    if (!verificationSent || !invitation?.phone_number || !sentCode) return

    setAutoChecking(true)

    const channel = supabase
      .channel('verification-check')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'verification_codes',
          filter: `phone=eq.${invitation.phone_number}`
        },
        async (payload: any) => {
          if (payload.new.code === sentCode && payload.new.verified_at) {
            console.log('Phone verified via realtime!')
            channel.unsubscribe()
            setAutoChecking(false)
            await handleAcceptInvitation()
          }
        }
      )
      .subscribe()

    // Fallback polling every 30 seconds
    const fallbackInterval = setInterval(async () => {
      try {
        const res = await fetch('/api/verify-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: invitation.phone_number,
            code: sentCode
          })
        })
        if (!res.ok) return
        const { verified } = await res.json()
        if (verified) {
          console.log('Phone verified via fallback polling')
          clearInterval(fallbackInterval)
          setAutoChecking(false)
          await handleAcceptInvitation()
        }
      } catch {
        // ignore transient errors
      }
    }, 30000)

    return () => {
      channel.unsubscribe()
      clearInterval(fallbackInterval)
      setAutoChecking(false)
    }
  }, [verificationSent, invitation?.phone_number, sentCode])

  const handleSendVerification = async () => {
    if (!invitation) return

    setAccepting(true)
    setError(null)

    try {
      // Generate and save verification code
      const response = await fetch('/api/invitations/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: invitation.phone_number,
          email: invitation.email,
          name: invitation.name
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to send verification')
      }

      const data = await response.json()
      setSentCode(data.code)
      setVerificationSent(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setAccepting(false)
    }
  }

  const handleAcceptInvitation = async () => {
    if (!invitation) return

    setAccepting(true)
    setError(null)

    try {
      const response = await fetch('/api/invitations/accept-magic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          phoneNumber: invitation.phone_number
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to accept invitation')
      }

      const data = await response.json()

      // Redirect to dashboard
      router.push('/dashboard?joined=true')
    } catch (err: any) {
      setError(err.message)
      setAccepting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 flex items-center justify-center p-4">
        <div className="animate-spin w-12 h-12 border-4 border-purple-400 border-t-transparent rounded-full"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-red-100 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Invalid Invitation</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <a href="/" className="inline-block px-6 py-3 bg-purple-600 text-white rounded-xl font-semibold hover:bg-purple-700 transition-colors">
            Go Home
          </a>
        </div>
      </div>
    )
  }

  if (!invitation) return null

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 p-8 text-white text-center">
          <div className="w-20 h-20 mx-auto mb-4 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold mb-2">You're Invited!</h1>
          <p className="text-purple-100">
            {invitation.inviter_name || 'A family member'} wants you to join
          </p>
        </div>

        {/* Content */}
        <div className="p-8">
          <div className="bg-purple-50 rounded-2xl p-6 mb-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl">👶</span>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Family Account</p>
                <p className="font-semibold text-gray-900">
                  Track {invitation.project_name || 'your project'}'s moments
                </p>
                <p className="text-sm text-purple-600 mt-2">
                  Role: <span className="font-medium capitalize">{invitation.role}</span>
                </p>
              </div>
            </div>
          </div>

          {!verificationSent ? (
            <>
              <div className="bg-blue-50 rounded-2xl p-6 mb-6">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm text-gray-700">
                    <p className="font-medium text-gray-900 mb-1">How it works:</p>
                    <ol className="space-y-1 list-decimal list-inside">
                      <li>We'll send a code to your WhatsApp</li>
                      <li>Text it back to verify</li>
                      <li>You're in! Start logging moments</li>
                    </ol>
                  </div>
                </div>
              </div>

              <button
                onClick={handleSendVerification}
                disabled={accepting}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white py-4 rounded-2xl font-semibold text-lg hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {accepting ? (
                  <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full"></div>
                ) : (
                  <>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    Accept via WhatsApp
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-6 mb-6">
                <div className="flex items-start gap-3 mb-4">
                  <svg className="w-6 h-6 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-gray-900 mb-1">Verification code sent!</p>
                    <p className="text-sm text-gray-700 mb-2">
                      Send this code to <span className="font-mono font-semibold">+44 7353 797314</span> via WhatsApp:
                    </p>
                    <div className="bg-white rounded-xl p-4 border-2 border-green-300">
                      <p className="text-3xl font-bold text-center tracking-wider text-gray-900">{sentCode}</p>
                    </div>
                  </div>
                </div>
              </div>

              {autoChecking && (
                <div className="flex items-center justify-center gap-3 text-gray-600 mb-4">
                  <div className="animate-spin w-5 h-5 border-2 border-purple-400 border-t-transparent rounded-full"></div>
                  <p className="text-sm">Waiting for your message...</p>
                </div>
              )}

              <p className="text-xs text-center text-gray-500">
                Once verified, you'll be automatically added to the family
              </p>
            </>
          )}

          <div className="mt-6 pt-6 border-t border-gray-200 text-center">
            <p className="text-sm text-gray-600">
              Phone: <span className="font-medium">{formatPhoneForDisplay(invitation.phone_number)}</span>
            </p>
            {invitation.email && (
              <p className="text-sm text-gray-600 mt-1">
                Email: <span className="font-medium">{invitation.email}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
