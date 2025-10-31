interface EmptyStateProps {
  icon?: string
  title: string
  subtitle: string | React.ReactNode
  action?: {
    label: string
    href?: string
    onClick?: () => void
  }
  animation?: 'float' | 'pulse' | 'none'
}

export default function EmptyState({
  icon = '✨',
  title,
  subtitle,
  action,
  animation = 'float'
}: EmptyStateProps) {
  const animationClass = animation === 'float' ? 'animate-float' : animation === 'pulse' ? 'animate-pulse' : ''

  return (
    <div className="text-center py-16 px-4">
      <div className={`w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-blue-50 to-purple-50 rounded-full flex items-center justify-center ${animationClass}`}>
        <span className="text-5xl">{icon}</span>
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-6 max-w-md mx-auto leading-relaxed">
        {subtitle}
      </p>
      {action && (
        action.href ? (
          <a
            href={action.href}
            className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 font-medium"
          >
            {action.label}
          </a>
        ) : (
          <button
            onClick={action.onClick}
            className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 font-medium"
          >
            {action.label}
          </button>
        )
      )}
    </div>
  )
}
