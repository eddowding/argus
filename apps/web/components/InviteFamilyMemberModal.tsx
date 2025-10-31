'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { normalizePhone, isValidPhone, formatPhoneForDisplay } from '@/lib/utils/phone'
import PhoneInput from '@/components/PhoneInput'

interface InviteTeamMemberModalProps {
  onClose: () => void
  onInvitationSent: () => void
}

export default function InviteTeamMemberModal({ onClose, onInvitationSent }: InviteTeamMemberModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    role: 'contributor' as 'admin' | 'contributor'
  })
  const [invitationType, setInvitationType] = useState<'web' | 'whatsapp'>('whatsapp') // Default to WhatsApp-only
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [magicLink, setMagicLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [whatsappWarning, setWhatsappWarning] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Validate phone number
    const normalizedPhone = normalizePhone(formData.phone)
    if (!isValidPhone(normalizedPhone)) {
      setError('Please enter a valid phone number with country code (e.g., +44 7700 900000)')
      setLoading(false)
      return
    }

    // For web invitations, email is required
    if (invitationType === 'web' && !formData.email) {
      setError('Email is required for web invitations')
      setLoading(false)
      return
    }

    try {
      // Choose API endpoint based on invitation type
      const endpoint = invitationType === 'whatsapp'
        ? '/api/invitations/send-whatsapp'
        : '/api/invitations/create'

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: normalizedPhone,
          name: formData.name,
          email: formData.email || undefined,
          role: formData.role
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create invitation')
      }

      setSuccess(true)
      if (invitationType === 'web') {
        setMagicLink(data.magicLink)
      } else if (invitationType === 'whatsapp') {
        // Check if WhatsApp message was actually sent
        if (!data.whatsappSent && data.whatsappError) {
          setWhatsappWarning(`Invitation created, but WhatsApp message failed to send: ${data.whatsappError}`)
        }
      }

    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCopyLink = async () => {
    if (magicLink) {
      await navigator.clipboard.writeText(magicLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleShareWhatsApp = () => {
    if (magicLink) {
      const message = `Hey ${formData.name}! I've invited you to join our family on Argus to track Aurora's moments together. Click this link to accept: ${magicLink}`
      const whatsappUrl = `https://wa.me/${formData.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
      window.open(whatsappUrl, '_blank')
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-5 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-white">
                Invite Family Member
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          {!success ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex items-start gap-3">
                  <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              {/* Invitation Type Selector */}
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Invitation Method *
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setInvitationType('whatsapp')}
                    className={`p-4 border-2 rounded-xl text-left transition-all ${
                      invitationType === 'whatsapp'
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <svg className={`w-5 h-5 ${invitationType === 'whatsapp' ? 'text-green-600' : 'text-gray-600'}`} fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                      <span className={`font-semibold ${invitationType === 'whatsapp' ? 'text-green-900' : 'text-gray-900'}`}>WhatsApp Only</span>
                    </div>
                    <p className="text-xs text-gray-600">They reply YES to join. Fastest!</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInvitationType('web')}
                    className={`p-4 border-2 rounded-xl text-left transition-all ${
                      invitationType === 'web'
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <svg className={`w-5 h-5 ${invitationType === 'web' ? 'text-purple-600' : 'text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <span className={`font-semibold ${invitationType === 'web' ? 'text-purple-900' : 'text-gray-900'}`}>Web Signup</span>
                    </div>
                    <p className="text-xs text-gray-600">Email invitation with signup link</p>
                  </button>
                </div>
              </div>

              {/* Info Banner */}
              <div className={`border-2 rounded-xl p-4 ${
                invitationType === 'whatsapp' ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-start gap-3">
                  <svg className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                    invitationType === 'whatsapp' ? 'text-green-600' : 'text-blue-600'
                  }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className={`text-sm ${invitationType === 'whatsapp' ? 'text-green-900' : 'text-blue-900'}`}>
                    {invitationType === 'whatsapp' ? (
                      <>
                        <p className="font-medium mb-1">WhatsApp-Only Invitation</p>
                        <p className={invitationType === 'whatsapp' ? 'text-green-700' : 'text-blue-700'}>
                          We'll send them a WhatsApp message. They reply "YES" to join instantly - no signup form needed!
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-medium mb-1">Web Invitation</p>
                        <p className="text-blue-700">
                          We'll email them a magic link to complete signup with WhatsApp verification.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Name Input */}
              <div>
                <label htmlFor="name" className="block text-sm font-semibold text-gray-900 mb-2">
                  Name *
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="block w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                  placeholder="e.g., Kirsty"
                />
              </div>

              {/* Phone Input */}
              <div>
                <label htmlFor="phone" className="block text-sm font-semibold text-gray-900 mb-2">
                  WhatsApp Phone Number *
                </label>
                <PhoneInput
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={(value) => setFormData({ ...formData, phone: value })}
                  required
                  defaultCountry="GB"
                  placeholder="+44 7700 900000"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Select your country and enter your phone number
                </p>
              </div>

              {/* Email Input */}
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-gray-900 mb-2">
                  Email Address {invitationType === 'web' ? '*' : <span className="text-gray-400 font-normal">(optional)</span>}
                </label>
                <input
                  id="email"
                  type="email"
                  required={invitationType === 'web'}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="block w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                  placeholder={invitationType === 'web' ? 'email@example.com (required)' : 'email@example.com (optional)'}
                />
                <p className="text-xs text-gray-500 mt-1">
                  {invitationType === 'web' ? 'Required for web signup link' : 'Optional - for email notifications only'}
                </p>
              </div>

              {/* Role Selector */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-3">
                  Role *
                </label>
                <div className="space-y-3">
                  <label className="flex items-start p-4 border-2 border-gray-300 rounded-xl cursor-pointer hover:bg-purple-50 hover:border-purple-300 transition-all">
                    <input
                      type="radio"
                      name="role"
                      value="contributor"
                      checked={formData.role === 'contributor'}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value as 'contributor' })}
                      className="mt-1 mr-3 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <p className="font-semibold text-gray-900">Contributor</p>
                      <p className="text-sm text-gray-600 mt-0.5">
                        Can log messages and view the timeline
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start p-4 border-2 border-gray-300 rounded-xl cursor-pointer hover:bg-purple-50 hover:border-purple-300 transition-all">
                    <input
                      type="radio"
                      name="role"
                      value="admin"
                      checked={formData.role === 'admin'}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value as 'admin' })}
                      className="mt-1 mr-3 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <p className="font-semibold text-gray-900">Admin</p>
                      <p className="text-sm text-gray-600 mt-0.5">
                        Can invite/remove members and manage settings
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="flex-1 h-12 rounded-xl border-2"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="flex-1 h-12 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold shadow-lg"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full"></div>
                      Creating...
                    </div>
                  ) : (
                    'Create Invitation'
                  )}
                </Button>
              </div>
            </form>
          ) : (
            <div className="text-center py-4">
              {/* Success State */}
              <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Invitation Sent!
              </h3>

              {invitationType === 'whatsapp' ? (
                <div className="space-y-4">
                  {whatsappWarning ? (
                    <>
                      <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-5">
                        <div className="flex items-start gap-3">
                          <svg className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                          </svg>
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-yellow-900 mb-1">WhatsApp Message Failed</p>
                            <p className="text-sm text-yellow-800">{whatsappWarning}</p>
                            <p className="text-sm text-yellow-700 mt-2">
                              Please manually send them the invitation link or try again later.
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-600">
                        Invitation created for <strong>{formatPhoneForDisplay(normalizePhone(formData.phone))}</strong>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-gray-600">
                        We've sent a WhatsApp message to <strong>{formatPhoneForDisplay(normalizePhone(formData.phone))}</strong>
                      </p>
                      <div className="bg-green-50 border-2 border-green-200 rounded-xl p-5 text-left">
                        <p className="text-sm text-green-900 font-medium mb-2">What {formData.name} needs to do:</p>
                        <ol className="text-sm text-green-800 space-y-1 list-decimal list-inside">
                          <li>Check their WhatsApp for our message</li>
                          <li>Reply with "YES" to accept</li>
                          <li>That's it - they're instantly joined!</li>
                        </ol>
                      </div>
                    </>
                  )}
                  <p className="text-xs text-gray-500">
                    The invitation expires in 7 days
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-gray-600 mb-6">
                    Share this magic link with <strong>{formData.name}</strong>
                  </p>

                  {/* Magic Link Display */}
                  {magicLink && (
                <div className="space-y-4 mb-6">
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 rounded-xl p-5">
                    <p className="text-xs font-semibold text-purple-900 uppercase tracking-wide mb-3">
                      ✨ Magic Link
                    </p>
                    <div className="bg-white rounded-lg p-4 mb-4 border-2 border-purple-300">
                      <code className="text-sm text-gray-700 break-all block">
                        {magicLink}
                      </code>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleCopyLink}
                        className="flex-1 bg-white border-2 border-purple-300 text-purple-700 px-4 py-3 rounded-xl font-semibold hover:bg-purple-50 transition-all flex items-center justify-center gap-2"
                      >
                        {copied ? (
                          <>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Copied!
                          </>
                        ) : (
                          <>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                            Copy Link
                          </>
                        )}
                      </button>

                      <button
                        onClick={handleShareWhatsApp}
                        className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-3 rounded-xl font-semibold hover:from-green-600 hover:to-emerald-700 transition-all flex items-center justify-center gap-2"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        Send via WhatsApp
                      </button>
                    </div>
                  </div>

                  <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                    <div className="flex items-start gap-3 text-left">
                      <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div className="text-sm text-blue-900">
                        <p className="font-medium mb-1">What happens next?</p>
                        <ol className="text-blue-800 space-y-1 list-decimal list-inside">
                          <li>They click the link</li>
                          <li>Verify with WhatsApp</li>
                          <li>Instantly joined! 🎉</li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>
              )}
                </>
              )}

              <Button
                onClick={onInvitationSent}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold shadow-lg"
              >
                Done
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
