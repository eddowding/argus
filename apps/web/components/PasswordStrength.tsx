'use client'

interface PasswordStrengthProps {
  password: string
}

export default function PasswordStrength({ password }: PasswordStrengthProps) {
  const getStrength = (pwd: string): { score: number; label: string; color: string } => {
    if (!pwd) return { score: 0, label: '', color: '' }

    let score = 0

    // Length check
    if (pwd.length >= 8) score++
    if (pwd.length >= 12) score++

    // Complexity checks
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++ // Mixed case
    if (/\d/.test(pwd)) score++ // Numbers
    if (/[^a-zA-Z\d]/.test(pwd)) score++ // Special chars

    if (score === 0 || score === 1) {
      return { score: 1, label: 'Weak', color: 'bg-red-500' }
    } else if (score === 2 || score === 3) {
      return { score: 2, label: 'Fair', color: 'bg-yellow-500' }
    } else if (score === 4) {
      return { score: 3, label: 'Good', color: 'bg-blue-500' }
    } else {
      return { score: 4, label: 'Strong', color: 'bg-green-500' }
    }
  }

  const strength = getStrength(password)

  if (!password) return null

  return (
    <div className="mt-2">
      <div className="flex items-center space-x-2 mb-1">
        <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full ${strength.color} transition-all duration-300 ease-out`}
            style={{ width: `${(strength.score / 4) * 100}%` }}
          />
        </div>
        <span className="text-xs font-medium text-gray-600 min-w-[45px]">
          {strength.label}
        </span>
      </div>
      <p className="text-xs text-gray-500">
        Use 8+ characters with a mix of letters, numbers & symbols
      </p>
    </div>
  )
}
