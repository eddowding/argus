'use client'

import { CATEGORY_COLORS, getTagCategory, hexToRgba } from '@/lib/tags'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'

interface TagBadgeProps {
  tagName: string
  size?: 'sm' | 'md'
  showIcon?: boolean
  onClick?: (tag: string) => void
  clickable?: boolean
}

export function TagBadge({
  tagName,
  size = 'sm',
  showIcon = false,
  onClick,
  clickable = true
}: TagBadgeProps) {
  const router = useRouter()
  const [, forceUpdate] = useState({})

  // Force a re-render when component mounts to ensure cache is checked
  useEffect(() => {
    // Small delay to allow cache to load if it's in progress
    const timer = setTimeout(() => forceUpdate({}), 100)
    return () => clearTimeout(timer)
  }, [tagName])

  const category = getTagCategory(tagName)
  const { color, icon } = CATEGORY_COLORS[category] || { color: '#6B7280', icon: '' }

  const sizeClasses = size === 'sm'
    ? 'px-2 py-0.5 text-xs'
    : 'px-2.5 py-1 text-sm'

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onClick) {
      onClick(tagName)
    } else if (clickable) {
      // Default behavior: open Command K search with tag filter
      router.push(`/messages?tag=${encodeURIComponent(tagName)}`)
    }
  }

  const Component = clickable ? 'button' : 'span'

  return (
    <Component
      onClick={clickable ? handleClick : undefined}
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClasses} ${
        clickable ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''
      }`}
      style={{
        backgroundColor: hexToRgba(color, 0.1),
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: hexToRgba(color, 0.3),
        color: color
      }}
      title={clickable ? `Filter by ${tagName.replace(/_/g, ' ')}` : undefined}
    >
      {showIcon && icon && <span>{icon}</span>}
      <span className="capitalize">{tagName.replace(/_/g, ' ')}</span>
    </Component>
  )
}
