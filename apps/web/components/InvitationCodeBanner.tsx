'use client'

import { useState } from 'react'

interface InvitationCodeBannerProps {
  code: string
  inviterName?: string
  inviteeName?: string
  projectrenNames?: string[]
}

export default function InvitationCodeBanner({
  code,
  inviterName,
  inviteeName,
  projectrenNames
}: InvitationCodeBannerProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-t-xl p-6 text-white">
      <h3 className="text-xl font-bold mb-2">
        🎉 {inviteeName ? `${inviteeName}, you're invited!` : "You're Invited!"}
      </h3>

      <p className="text-blue-50">
        {inviterName ? (
          <>
            {inviterName} has invited you to join their family to help log moments about their project
          </>
        ) : (
          <>A family member has invited you to join their family</>
        )}
      </p>

      <p className="text-xs text-blue-100 mt-3 opacity-90">
        Complete the signup process below to join the family
      </p>
    </div>
  )
}
