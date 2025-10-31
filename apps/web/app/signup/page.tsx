'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { normalizePhone, isValidPhone, formatPhoneForDisplay } from '@/lib/utils/phone'
import InvitationCodeBanner from '@/components/InvitationCodeBanner'
import PasswordStrength from '@/components/PasswordStrength'
import PhoneInput from '@/components/PhoneInput'

export default function SignupPage() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [parentName, setParentName] = useState('')
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [projectName, setChildName] = useState('')
  const [projectBirthDate, setChildBirthDate] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [sentVerificationCode, setSentVerificationCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [verificationSent, setVerificationSent] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [autoChecking, setAutoChecking] = useState(false)
  const [showManualEntry, setShowManualEntry] = useState(false)
  const [invitationCode, setInvitationCode] = useState<string | null>(null)
  const [invitationData, setInvitationData] = useState<any>(null)
  const [isJoiningFamily, setIsJoiningFamily] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  // Check for invitation code in URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const invCode = params.get('invitation')
    if (invCode) {
      setInvitationCode(invCode)
      setIsJoiningFamily(true)
    }
  }, [])

  // Fetch invitation details to pre-fill email and display banner
  useEffect(() => {
    if (invitationCode && !invitationData) {
      console.log('Fetching invitation details for code:', invitationCode)
      fetch('/api/invitations/details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: invitationCode })
      })
        .then(res => res.json())
        .then(data => {
          console.log('Invitation details response:', data)
          if (data.email) {
            setEmail(data.email)
          }
          if (data.inviterName) {
            console.log('Setting inviter name:', data.inviterName)
            setInvitationData(data)
          }
        })
        .catch(err => console.error('Failed to fetch invitation details:', err))
    }
  }, [invitationCode, invitationData])

  const verifyInvitation = async () => {
    try {
      const response = await fetch('/api/invitations/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email,
          code: invitationCode
        })
      })

      if (response.ok) {
        const data = await response.json()
        setInvitationData(data)
      } else {
        setError('Invalid or expired invitation code')
        setIsJoiningFamily(false)
      }
    } catch (err) {
      console.error('Failed to verify invitation:', err)
      setError('Failed to verify invitation')
      setIsJoiningFamily(false)
    }
  }


  // Real-time subscription for WhatsApp verification
  useEffect(() => {
    if (!verificationSent || !whatsappPhone || !sentVerificationCode) return

    setAutoChecking(true)
    const normalizedPhone = normalizePhone(whatsappPhone)

    // Subscribe to verification_codes table for real-time updates
    const channel = supabase
      .channel('verification-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'verification_codes',
          filter: `phone=eq.${normalizedPhone}`
        },
        (payload) => {
          console.log('Verification update received:', payload)
          // Check if this update has verified_at set and matches our code
          if (payload.new.verified_at && payload.new.code === sentVerificationCode) {
            console.log('Phone verified via realtime!')
            setAutoChecking(false)
            setStep(3)
          }
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status)
      })

    // Fallback: slow polling in case Realtime doesn't work (every 30 seconds)
    let fallbackAttempts = 0
    const maxFallbackAttempts = 10 // Stop after 5 minutes (10 * 30s)

    const fallbackInterval = setInterval(async () => {
      fallbackAttempts++
      if (fallbackAttempts > maxFallbackAttempts) {
        clearInterval(fallbackInterval)
        return
      }

      try {
        const res = await fetch('/api/verify-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: normalizedPhone,
            code: sentVerificationCode
          })
        })
        if (!res.ok) return
        const { verified } = await res.json()
        if (verified) {
          console.log('Phone verified via fallback polling')
          clearInterval(fallbackInterval)
          setAutoChecking(false)
          setStep(3)
        }
      } catch {
        // ignore transient errors during polling
      }
    }, 30000) // Check every 30 seconds as fallback

    return () => {
      channel.unsubscribe()
      clearInterval(fallbackInterval)
      setAutoChecking(false)
    }
  }, [verificationSent, whatsappPhone, sentVerificationCode])

  const handleAccountSignup = async (e: React.FormEvent) => {
    e.preventDefault()

    // Prevent double submission
    if (loading) {
      return
    }

    setLoading(true)
    setError(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setLoading(false)
      return
    }

    try {
      // Use invitation signup endpoint if user is joining via invitation
      if (isJoiningFamily && invitationCode) {
        const response = await fetch('/api/invitations/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            invitationCode
          })
        })

        const data = await response.json()

        if (!response.ok) {
          // Check if this is a "user already exists" error
          if (data.error?.includes('already registered') || data.error?.includes('already exists')) {
            setError('This email is already registered. Please sign in instead or use a different email.')
            setLoading(false)
            return
          }
          throw new Error(data.error || 'Failed to create account')
        }

        if (data.user) {
          // Store user ID for later use
          setUserId(data.user.id)

          // Log the user in immediately after account creation
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password
          })

          if (signInError) {
            console.error('Failed to sign in after account creation:', signInError)
            setError('Account created but failed to sign in. Please try logging in.')
            setLoading(false)
            return
          }

          // Account created and logged in, move to phone verification
          setStep(2)
        }
      } else {
        // Standard signup flow for non-invited users
        // Use our custom API endpoint that bypasses Supabase email system
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            name: '' // Name will be collected in step 2
          })
        })

        const data = await response.json()

        if (!response.ok) {
          // Check if this is a "user already exists" error
          if (data.error?.includes('already registered') || data.error?.includes('already exists')) {
            setError('This email is already registered. Please sign in instead or use a different email.')
            setLoading(false)
            return
          }
          throw new Error(data.error || 'Failed to create account')
        }

        if (data.user) {
          // Store user ID for later use
          setUserId(data.user.id)

          // Log the user in immediately after account creation
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password
          })

          if (signInError) {
            console.error('Failed to sign in after account creation:', signInError)
            setError('Account created but failed to sign in. Please try logging in.')
            setLoading(false)
            return
          }

          // Account created and logged in, move to phone verification
          setStep(2)
        }
      }
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handlePhoneVerification = async (e: React.FormEvent) => {
    e.preventDefault()

    // Prevent double submission
    if (loading) {
      return
    }

    setLoading(true)
    setError(null)

    // For invited users, use the name from invitation data
    const nameToUse = isJoiningFamily && invitationData?.name ? invitationData.name : parentName

    if (!nameToUse || !whatsappPhone) {
      setError(isJoiningFamily ? 'Please fill in your phone number' : 'Please fill in your name and phone number')
      setLoading(false)
      return
    }

    // Validate phone number format
    const normalizedPhone = normalizePhone(whatsappPhone)
    if (!isValidPhone(normalizedPhone)) {
      setError('Please enter a valid phone number (e.g., +447775791814)')
      setLoading(false)
      return
    }

    try {
      // Use the stored userId and email from step 1
      if (!userId || !email) {
        throw new Error('User session not found. Please restart the signup process.')
      }

      // Generate verification code and store it
      const code = Math.random().toString(36).substring(2, 8).toUpperCase()
      setSentVerificationCode(code)

      // Store verification code via server API (uses service role) - 24 hour expiration to handle delays
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      const saveResp = await fetch('/api/verification-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          phone: normalizedPhone,
          code,
          expires_at: expiresAt
        })
      })

      if (!saveResp.ok) {
        const data = await saveResp.json().catch(() => ({}))
        throw new Error((data as any).error || 'Failed to save verification code')
      }

      // Send verification code via email as backup
      try {
        const emailResp = await fetch(`${process.env.NEXT_PUBLIC_WORKER_URL || 'https://groupbioworker-production.up.railway.app'}/send-verification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            name: nameToUse,
            verificationCode: code
          })
        })

        if (!emailResp.ok) {
          console.error('Failed to send verification email, but continuing with on-screen display')
        }
      } catch (emailError) {
        console.error('Error sending verification email:', emailError)
        // Don't fail the signup if email fails - we have on-screen code
      }

      // Auto-create family for non-invited users
      // This ensures users have a team_account immediately after phone verification
      if (!isJoiningFamily && !invitationCode) {
        try {
          const autoFamilyResp = await fetch('/api/create-family-auto', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              phone: normalizedPhone,
              email
            })
          })

          if (autoFamilyResp.ok) {
            console.log('Family account auto-created successfully')
          } else {
            console.error('Failed to auto-create family, but continuing with signup')
          }
        } catch (autoFamilyError) {
          console.error('Error auto-creating family:', autoFamilyError)
          // Don't fail the signup if auto-creation fails - safety net will catch it
        }
      }

      setVerificationSent(true)
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Prevent double submission
    if (loading) {
      return
    }

    setLoading(true)
    setError(null)

    if (!verificationCode) {
      setError('Please enter the verification code')
      setLoading(false)
      return
    }

    try {
      // Check verification via server API (uses service role)
      const checkResp = await fetch('/api/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizePhone(whatsappPhone), code: verificationCode })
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

      // Phone verified - if joining via invitation, auto-accept now
      if (isJoiningFamily && invitationCode) {
        // Automatically accept the invitation
        const acceptResp = await fetch('/api/invitations/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invitationCode: invitationCode,
            phoneNumber: normalizePhone(whatsappPhone)
          })
        })

        if (!acceptResp.ok) {
          const data = await acceptResp.json()
          throw new Error(data.error || 'Failed to accept invitation')
        }

        const data = await acceptResp.json()

        // Send welcome email for invited users
        try {
          const welcomeResp = await fetch(`${process.env.NEXT_PUBLIC_WORKER_URL || 'https://groupbioworker-production.up.railway.app'}/send-welcome`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': process.env.NEXT_PUBLIC_WORKER_API_KEY || ''
            },
            body: JSON.stringify({
              email,
              name: invitationData?.name || 'there',
              projectName: invitationData?.projectrenNames?.[0] // Optional, may be undefined for invited users
            })
          })

          if (!welcomeResp.ok) {
            console.error('Failed to send welcome email, but continuing with signup')
          }
        } catch (emailError) {
          console.error('Error sending welcome email:', emailError)
          // Don't fail the signup if email fails - user can still use the app
        }

        // Redirect to dashboard
        if (data.alreadyMember || data.success) {
          router.push('/dashboard?joined=true')
          return
        }
      } else {
        // New user - family already auto-created in Step 2
        // Redirect to dashboard with prompt to add project details
        router.push('/dashboard?welcome=true&addChild=true')
      }
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleFamilySetup = async (e: React.FormEvent) => {
    e.preventDefault()

    // Prevent double submission
    if (loading) {
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Use the stored userId from step 1
      if (!userId) {
        throw new Error('User session not found. Please restart the signup process.')
      }

      if (isJoiningFamily && invitationCode) {
        // Joining an existing family via invitation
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

        // If already a member, still redirect successfully
        if (data.alreadyMember || data.success) {
          router.push('/dashboard?joined=true')
          return
        }
      } else {
        // Creating a new family
        if (!projectName || !projectBirthDate) {
          setError('Please fill in all fields')
          setLoading(false)
          return
        }

        const response = await fetch('/api/create-family', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            projectName,
            projectBirthDate,
            userPhone: whatsappPhone
          })
        })

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || 'Failed to create family')
        }

        // Send welcome email after successful family creation
        try {
          const welcomeResp = await fetch(`${process.env.NEXT_PUBLIC_WORKER_URL || 'https://groupbioworker-production.up.railway.app'}/send-welcome`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': process.env.NEXT_PUBLIC_WORKER_API_KEY || ''
            },
            body: JSON.stringify({
              email,
              name: parentName,
              projectName
            })
          })

          if (!welcomeResp.ok) {
            console.error('Failed to send welcome email, but continuing with signup')
          }
        } catch (emailError) {
          console.error('Error sending welcome email:', emailError)
          // Don't fail the signup if email fails - user can still use the app
        }

        router.push('/dashboard?welcome=true')
      }
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const copyCodeToClipboard = () => {
    navigator.clipboard.writeText(sentVerificationCode)
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2000)
  }

  if (step === 1) {
    return (
      <div className="min-h-screen flex items-center justify-center py-12 px-4" style={{ background: 'linear-gradient(135deg, #F8F6F4 0%, #E8E4DF 100%)' }}>
        <div className="max-w-lg w-full">
          {/* Logo/Brand */}
          <div className="text-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2 mb-6">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center overflow-hidden">
                <Image
                  src="/images/pocketpoppins_logo.png"
                  alt="Argus"
                  width={48}
                  height={48}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-2xl font-bold text-gray-900">Argus</span>
            </Link>
          </div>

          <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
            {/* Invitation Code Banner */}
            {invitationCode && (
              <InvitationCodeBanner
                code={invitationCode}
                inviterName={invitationData?.inviterName}
                inviteeName={invitationData?.name}
                projectrenNames={invitationData?.projectrenNames}
              />
            )}

            <div className="p-10">
              <div className="text-center mb-10">
                <h1 className="text-4xl font-bold text-gray-900 mb-3" style={{ letterSpacing: '-0.02em' }}>
                  {isJoiningFamily ? 'Join the Family' : 'Welcome to Argus'}
                </h1>
                <p className="text-lg text-gray-600">
                  {isJoiningFamily
                    ? 'Create your account to join'
                    : 'Create your account to start capturing your project\'s journey'}
                </p>
              </div>

              {/* Progress indicator */}
              <div className="flex items-center justify-center mb-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-lime-400 text-black rounded-xl flex items-center justify-center text-base font-bold shadow-md">1</div>
                  <div className="w-16 h-1 bg-gray-200 rounded-full"></div>
                  <div className="w-10 h-10 bg-gray-200 text-gray-500 rounded-xl flex items-center justify-center text-base font-bold">2</div>
                  <div className="w-16 h-1 bg-gray-200 rounded-full"></div>
                  <div className="w-10 h-10 bg-gray-200 text-gray-500 rounded-xl flex items-center justify-center text-base font-bold">3</div>
                </div>
              </div>

            <form className="space-y-6" onSubmit={handleAccountSignup}>
              {error && (
                <div className="rounded-2xl bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-300 p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-red-400 rounded-lg flex items-center justify-center flex-shrink-0">
                      <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="text-base text-red-800 font-medium">{error}</p>
                  </div>
                </div>
              )}

              <div className="space-y-5">
                <div>
                  <label htmlFor="email" className="block text-base font-semibold text-gray-900 mb-2">
                    Email address {invitationCode && <span className="text-sm text-gray-500">(from invitation)</span>}
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={invitationCode && email !== ''}
                    className={`appearance-none block w-full px-4 py-3 border-2 border-gray-200 placeholder-gray-400 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-base transition-all ${invitationCode && email !== '' ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-base font-semibold text-gray-900 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="appearance-none block w-full px-4 py-3 pr-12 border-2 border-gray-200 placeholder-gray-400 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-base transition-all"
                      placeholder="At least 6 characters"
                    />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPassword ? (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                <PasswordStrength password={password} />
              </div>

              <div>
                <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700">
                  Confirm Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="confirm-password"
                    name="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="appearance-none relative block w-full px-3 py-2 pr-10 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-all"
                    placeholder="Confirm your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showConfirmPassword ? (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="group relative w-full flex justify-center items-center gap-2 py-4 px-6 text-base font-semibold rounded-full text-black bg-lime-400 hover:bg-lime-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-lime-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
                >
                  {loading ? 'Creating account...' : 'Continue'}
                  {!loading && (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  )}
                </button>
              </div>

              <div className="text-center pt-4">
                <p className="text-base text-gray-600">
                  Already have an account?{' '}
                  <Link
                    href={invitationCode ? `/login?invitation=${invitationCode}` : '/login'}
                    className="font-semibold text-blue-600 hover:text-blue-500 transition-colors"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </form>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (step === 2) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-lg shadow-lg">
          <div>
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-gray-900">Verify Your Phone</h1>
              <p className="text-gray-600 mt-2">We'll show you a code to send us via WhatsApp</p>
            </div>

            {/* Progress indicator */}
            <div className="flex items-center justify-center mb-6">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-medium">✓</div>
                <div className="w-12 h-0.5 bg-blue-600 mx-1"></div>
                <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">2</div>
                <div className="w-12 h-0.5 bg-gray-300 mx-1"></div>
                <div className="w-8 h-8 bg-gray-300 text-gray-600 rounded-full flex items-center justify-center text-sm font-medium">3</div>
              </div>
            </div>
          </div>

          {!verificationSent ? (
            <form className="space-y-6" onSubmit={handlePhoneVerification}>
              {error && (
                <div className="rounded-md bg-red-50 p-4">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              <div className="space-y-4">
                {!isJoiningFamily && (
                  <div>
                    <label htmlFor="parent-name" className="block text-sm font-medium text-gray-700">
                      Your name
                    </label>
                    <input
                      id="parent-name"
                      name="parent-name"
                      type="text"
                      required
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      placeholder="Your first name"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="whatsapp-phone" className="block text-sm font-medium text-gray-700">
                    WhatsApp phone number
                  </label>
                  <PhoneInput
                    id="whatsapp-phone"
                    name="whatsapp-phone"
                    value={whatsappPhone}
                    onChange={setWhatsappPhone}
                    required
                    defaultCountry="GB"
                    placeholder="+44 7700 900000"
                    className="mt-1"
                  />
                  <p className="text-xs text-gray-500 mt-1">Select your country and enter your phone number</p>
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Sending code...' : 'Get Verification Code'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {error && (
                <div className="rounded-md bg-red-50 p-4">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              <div className="bg-green-50 border border-green-200 rounded-md p-6">
                <div className="text-center">
                  <div className="flex items-center justify-center mb-4">
                    <div className="text-green-600 mr-2">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                    </div>
                    <h4 className="text-base font-semibold text-green-800">Your verification code</h4>
                  </div>

                  <p className="text-sm text-green-700 mb-4">
                    Send this code to <strong>+44 7353 797314</strong> on WhatsApp from <strong>{formatPhoneForDisplay(whatsappPhone)}</strong>
                  </p>

                  <button
                    onClick={copyCodeToClipboard}
                    className="bg-white rounded-xl p-4 border-2 border-green-300 mb-4 w-full hover:border-green-400 hover:bg-green-50 transition-all cursor-pointer group relative"
                  >
                    <div className="flex items-center justify-center gap-3">
                      <p className="text-5xl font-mono font-black tracking-wider text-gray-900">
                        {sentVerificationCode}
                      </p>
                      {codeCopied ? (
                        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-6 h-6 text-gray-400 group-hover:text-green-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      )}
                    </div>
                    {codeCopied && (
                      <p className="text-xs text-green-600 mt-1">Copied!</p>
                    )}
                  </button>

                  <a
                    href={`https://wa.me/447353797314?text=${sentVerificationCode}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-3 w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl py-4 px-6 shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98] font-bold text-lg"
                  >
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    <span>Verify via WhatsApp</span>
                  </a>
                  <p className="text-xs text-gray-500 mt-2 text-center">Tap to send via WhatsApp</p>

                  <p className="text-xs text-green-700 mt-4">
                    We've also emailed this code to <strong>{email}</strong> as a backup
                  </p>
                </div>
              </div>

              {autoChecking && (
                <div className="flex items-center justify-center text-blue-700 text-sm">
                  <svg className="animate-spin mr-2 h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                  </svg>
                  We're waiting for your message
                </div>
              )}

              {/* Change phone number button */}
              <div className="pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setVerificationSent(false)
                    setSentVerificationCode('')
                    setWhatsappPhone('')
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 15l-3-3m0 0l3-3m-3 3h8M3 12a9 9 0 1118 0 9 9 0 01-18 0z" />
                  </svg>
                  Change phone number
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-lg shadow-lg">
        <div>
          <div className="text-center mb-6">
            {isJoiningFamily && invitationData ? (
              <>
                <h1 className="text-2xl font-bold text-gray-900">Join {invitationData.inviterName}'s Family</h1>
                <p className="text-gray-600 mt-2">Complete your profile to join the family</p>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-gray-900">Set Up Your Family</h1>
                <p className="text-gray-600 mt-2">Tell us about your project and how to reach you</p>
              </>
            )}
          </div>

          {/* Progress indicator */}
          <div className="flex items-center justify-center mb-6">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-medium">✓</div>
              <div className="w-12 h-0.5 bg-blue-600 mx-1"></div>
              <div className="w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-medium">✓</div>
              <div className="w-12 h-0.5 bg-blue-600 mx-1"></div>
              <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">3</div>
            </div>
          </div>
        </div>

        <form className="space-y-6" onSubmit={handleFamilySetup}>
          {error && (
            <div className="rounded-md bg-red-50 p-4">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {isJoiningFamily && invitationData && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-4">
              <div className="flex items-start">
                <div className="text-blue-600 mr-3 mt-0.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-blue-800">You're joining a family!</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    {invitationData.inviterName} has invited you to help log moments about{' '}
                    {invitationData.projectrenNames && invitationData.projectrenNames.length > 0
                      ? invitationData.projectrenNames.join(', ')
                      : 'their projectren'}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {!isJoiningFamily && (
              <>
                <div>
                  <label htmlFor="parent-name" className="block text-sm font-medium text-gray-700">
                    Your name
                  </label>
                  <input
                    id="parent-name"
                    name="parent-name"
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Your first name"
                  />
                </div>

                <div>
                  <label htmlFor="whatsapp-phone" className="block text-sm font-medium text-gray-700">
                    WhatsApp phone number
                  </label>
                  <PhoneInput
                    id="whatsapp-phone"
                    name="whatsapp-phone"
                    value={whatsappPhone}
                    onChange={setWhatsappPhone}
                    required
                    defaultCountry="GB"
                    placeholder="+44 7700 900000"
                    className="mt-1"
                  />
                  <p className="text-xs text-gray-500 mt-1">Select your country and enter your phone number</p>
                </div>

                <div>
                  <label htmlFor="project-name" className="block text-sm font-medium text-gray-700">
                    Child's name
                  </label>
                  <input
                    id="project-name"
                    name="project-name"
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setChildName(e.target.value)}
                    className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Emma"
                  />
                </div>

                <div>
                  <label htmlFor="project-birth-date" className="block text-sm font-medium text-gray-700">
                    Child's birth date
                  </label>
                  <input
                    id="project-birth-date"
                    name="project-birth-date"
                    type="date"
                    required
                    value={projectBirthDate}
                    onChange={(e) => setChildBirthDate(e.target.value)}
                    className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </>
            )}
          </div>

          <div className="bg-blue-50 p-4 rounded-md">
            <div className="flex items-start">
              <div className="text-blue-600 mr-3 mt-0.5">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-sm text-blue-800">
                  {isJoiningFamily
                    ? `After joining, you'll text +44 7353 797314 to log moments about ${invitationData?.projectrenNames?.join(', ') || 'the projectren'}!`
                    : `After setup, you'll text +44 7353 797314 to log moments about ${projectName || 'your project'}!`
                  }
                </p>
              </div>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading
                ? (isJoiningFamily ? 'Joining family...' : 'Setting up family...')
                : (isJoiningFamily ? 'Join Family' : 'Complete Setup')
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
