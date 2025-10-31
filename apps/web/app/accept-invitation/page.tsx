'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { normalizePhone, isValidPhone, formatPhoneForDisplay } from '@/lib/utils/phone'

interface InvitationData {
  email: string
  inviterName?: string
  projectrenNames?: string[]
}

function AcceptInvitationForm() {
  const [step, setStep] = useState<'phone' | 'verify' | 'accepting'>('phone')
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [sentVerificationCode, setSentVerificationCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [invitationData, setInvitationData] = useState<InvitationData | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const invitationCode = searchParams.get('code')

  // Fetch invitation details
  useEffect(() => {
    if (invitationCode) {
      fetch('/api/invitations/details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: invitationCode })
      })
        .then(res => res.json())
        .then(data => {
          if (data.email) {
            setInvitationData(data)
          }
        })
        .catch(err => {
          console.error('Failed to fetch invitation details:', err)
          setError('Invalid invitation code')
        })
    }
  }, [invitationCode])

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setLoading(true)
    setError(null)

    if (!whatsappPhone) {
      setError('Please enter your phone number')
      setLoading(false)
      return
    }

    const normalizedPhone = normalizePhone(whatsappPhone)
    if (!isValidPhone(normalizedPhone)) {
      setError('Please enter a valid phone number (e.g., +447775791814)')
      setLoading(false)
      return
    }

    try {
      // Generate verification code
      const code = Math.random().toString(36).substring(2, 8).toUpperCase()
      setSentVerificationCode(code)

      // Store verification code (24 hour expiration to handle delays)
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      const saveResp = await fetch('/api/verification-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: invitationData?.email,
          phone: normalizedPhone,
          code,
          expires_at: expiresAt
        })
      })

      if (!saveResp.ok) {
        const data = await saveResp.json().catch(() => ({}))
        throw new Error((data as any).error || 'Failed to save verification code')
      }

      setStep('verify')
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Failed to send verification code')
    } finally {
      setLoading(false)
    }
  }

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setLoading(true)
    setError(null)

    if (!sentVerificationCode) {
      setError('Please enter the verification code')
      setLoading(false)
      return
    }

    try {
      // Check verification
      const checkResp = await fetch('/api/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizePhone(whatsappPhone), code: sentVerificationCode })
      })

      if (!checkResp.ok) {
        throw new Error('Failed to check verification')
      }

      const { verified } = await checkResp.json()
      if (!verified) {
        setError('Verification code not found or not verified. Please send the code to +44 7353 797314 via WhatsApp.')
        setLoading(false)
        return
      }

      setStep('accepting')

      // Accept the invitation
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          invitationCode: invitationCode,
          phoneNumber: normalizePhone(whatsappPhone)
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to accept invitation')
      }

      const data = await response.json()

      // Redirect to dashboard
      if (data.alreadyMember || data.success) {
        router.push('/dashboard?joined=true')
        return
      }
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Failed to verify code')
      setStep('verify')
    } finally {
      setLoading(false)
    }
  }

  if (!invitationCode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Invalid Invitation</h1>
            <p className="text-gray-600 mt-2">This invitation link is invalid or expired.</p>
          </div>
        </div>
      </div>
    )
  }

  if (step === 'phone') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Accept Invitation</h1>
            <p className="text-gray-600 mt-2">
              {invitationData?.inviterName
                ? `${invitationData.inviterName} has invited you to join their family`
                : "You've been invited to join a family"}
            </p>
          </div>

          <form className="space-y-6" onSubmit={handlePhoneSubmit}>
            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="whatsapp-phone" className="block text-sm font-medium text-gray-700">
                WhatsApp phone number
              </label>
              <input
                id="whatsapp-phone"
                name="whatsapp-phone"
                type="tel"
                required
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                placeholder="+447700900000"
              />
              <p className="text-xs text-gray-500 mt-1">Include country code (e.g., +44 for UK)</p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending code...' : 'Continue'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (step === 'verify') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Verify Your Phone</h1>
            <p className="text-gray-600 mt-2">Send the code below via WhatsApp</p>
          </div>

          <div className="space-y-6">
            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div className="bg-green-50 border border-green-200 rounded-md p-4">
              <div className="flex items-start">
                <div className="text-green-600 mr-3 mt-0.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-medium text-green-800">Your verification code</h4>
                  <p className="text-sm text-green-700 mt-1">
                    Send this code to <a href="https://wa.me/447353797314" target="_blank" rel="noopener noreferrer" className="font-semibold text-green-800 hover:text-green-900 underline">+44 7353 797314</a> on WhatsApp from <strong>{formatPhoneForDisplay(whatsappPhone)}</strong>
                  </p>
                  <div className="mt-3 bg-white rounded-lg p-4 border-2 border-green-300">
                    <p className="text-center text-3xl font-mono font-bold text-gray-900 tracking-wider">
                      {sentVerificationCode}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleVerificationSubmit}>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Verifying...' : "I've sent the code"}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // Accepting step
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100 mb-4">
            <svg className="animate-spin h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Joining Family...</h1>
          <p className="text-gray-600 mt-2">Please wait while we add you to the family</p>
        </div>
      </div>
    </div>
  )
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-gray-600">Loading...</div>
      </div>
    }>
      <AcceptInvitationForm />
    </Suspense>
  )
}
