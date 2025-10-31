'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { TagBadge } from '@/components/TagBadge'
import { getMessageIcon } from '@/lib/message-icons'

interface Message {
  id: string
  user_id: string
  team_account_id?: string | null
  sender_user_id?: string | null
  sender: string
  sender_name?: string
  recipient: string
  content: string | null
  message_type: string
  is_from_me: boolean
  is_ai_response?: boolean
  timestamp: string
  raw_data: any
  created_at: string
  message_analysis?: {
    classification: string[] | null
    sentiment: any
    entities: any[] | null
    metadata: any
    analyzed_at: string
  }
  message_media?: {
    id: string
    media_type: string
    file_path: string
    caption: string
  }[]
}

interface MessagesMobileViewProps {
  messages: Message[]
  onRefresh: () => void
  globalFilter: string
  onFilterChange: (value: string) => void
  tagFilter?: string | null
  sentimentFilter?: string | null
  onClearTagFilter?: () => void
  onClearSentimentFilter?: () => void
  totalMessages?: number
}

/**
 * WhatsApp-Style Mobile Messages View
 *
 * Clean, inbox-style message list optimized for mobile devices.
 * Shows avatar/initials, name, timestamp, and content preview.
 */
export default function MessagesMobileView({
  messages,
  onRefresh,
  globalFilter,
  onFilterChange,
  tagFilter,
  sentimentFilter,
  onClearTagFilter,
  onClearSentimentFilter,
  totalMessages = 0
}: MessagesMobileViewProps) {
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(null)

  // Get initials from name
  const getInitials = (name: string): string => {
    if (!name) return '?'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  // Get avatar color based on name (consistent color per person)
  const getAvatarColor = (name: string, isAI: boolean): string => {
    if (isAI) return 'bg-emerald-500'

    const colors = [
      'bg-blue-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-cyan-500',
      'bg-teal-500',
    ]

    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return colors[hash % colors.length]
  }

  // Format timestamp (WhatsApp-style)
  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp)
    const now = new Date()
    const isToday = date.toDateString() === now.toDateString()

    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    const isYesterday = date.toDateString() === yesterday.toDateString()

    if (isToday) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    } else if (isYesterday) {
      return 'Yesterday'
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Active Tag Filter Indicator */}
      {tagFilter && onClearTagFilter && (
        <div className="flex items-center gap-2 p-3 bg-purple-50 border-b border-purple-200">
          <span className="text-xs text-purple-900 font-medium">Tag:</span>
          <TagBadge tagName={tagFilter} size="sm" showIcon={true} clickable={false} />
          <button
            onClick={onClearTagFilter}
            className="ml-auto px-2 py-1 text-xs bg-white hover:bg-purple-100 text-purple-700 rounded-md border border-purple-300 transition-colors"
          >
            Clear
          </button>
          <span className="text-xs text-purple-600">
            {messages.length}/{totalMessages}
          </span>
        </div>
      )}

      {/* Active Sentiment Filter Indicator */}
      {sentimentFilter && onClearSentimentFilter && (
        <div className={`flex items-center gap-2 p-3 border-b ${
          sentimentFilter.toLowerCase() === 'positive'
            ? 'bg-green-50 border-green-200'
            : 'bg-red-50 border-red-200'
        }`}>
          <span className={`text-xs font-medium ${
            sentimentFilter.toLowerCase() === 'positive'
              ? 'text-green-900'
              : 'text-red-900'
          }`}>
            Sentiment:
          </span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            sentimentFilter.toLowerCase() === 'positive'
              ? 'bg-green-100 text-green-800'
              : 'bg-red-100 text-red-800'
          }`}>
            {sentimentFilter.toLowerCase() === 'positive' ? '😊' : '😔'} {sentimentFilter}
          </span>
          <button
            onClick={onClearSentimentFilter}
            className={`ml-auto px-2 py-1 text-xs bg-white rounded-md border transition-colors ${
              sentimentFilter.toLowerCase() === 'positive'
                ? 'hover:bg-green-100 text-green-700 border-green-300'
                : 'hover:bg-red-100 text-red-700 border-red-300'
            }`}
          >
            Clear
          </button>
          <span className={`text-xs ${
            sentimentFilter.toLowerCase() === 'positive'
              ? 'text-green-600'
              : 'text-red-600'
          }`}>
            {messages.length}/{totalMessages}
          </span>
        </div>
      )}

      {/* Message List - WhatsApp Style */}
      <div className="flex-1 overflow-y-auto bg-white">
        {messages.map((message) => {
          const { icon } = getMessageIcon({
            messageType: message.message_type,
            classification: message.message_analysis?.classification,
            hasMedia: !!(message.message_media && message.message_media.length > 0),
            mediaType: message.message_media?.[0]?.media_type,
            content: message.content
          })

          // Determine display name and initials
          let displayName = 'Unknown'
          let initials = '?'
          let isAI = false

          if (message.is_ai_response) {
            displayName = 'Argus'
            initials = 'PP'
            isAI = true
          } else if (message.sender_name) {
            displayName = message.sender_name
            initials = getInitials(message.sender_name)
          } else if (message.is_from_me) {
            displayName = 'You'
            initials = 'ME'
          } else {
            // Fallback to phone last 4 digits
            const sender = message.sender.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
            if (sender.startsWith('+') && sender.length > 10) {
              displayName = `···${sender.slice(-4)}`
              initials = sender.slice(-2)
            }
          }

          const avatarColor = getAvatarColor(displayName, isAI)
          const isExpanded = expandedMessageId === message.id

          return (
            <div
              key={message.id}
              onClick={() => setExpandedMessageId(isExpanded ? null : message.id)}
              className="border-b border-gray-100 hover:bg-gray-50 active:bg-gray-100 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 p-3">
                {/* Avatar - 30% smaller */}
                <div className={`flex-shrink-0 w-7 h-7 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-semibold`}>
                  {isAI ? (
                    <img
                      src="/images/pocketpoppins_logo.png"
                      alt="PP"
                      className="w-6 h-6 rounded-full"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>

                {/* Message Content */}
                <div className="flex-1 min-w-0">
                  {/* Name and Time Row */}
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <span className={`font-semibold text-sm truncate ${
                      isAI ? 'text-emerald-600' : 'text-gray-900'
                    }`}>
                      {displayName}
                    </span>
                    <span className="text-xs text-gray-500 flex-shrink-0">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>

                  {/* Content Preview/Full Row */}
                  <div className="flex items-start gap-2">
                    {/* Content Text */}
                    {isExpanded && message.content ? (
                      <div className="text-sm text-gray-600 flex-1 prose prose-sm max-w-none">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-600 flex-1 line-clamp-2">
                        {message.content || (message.message_media?.[0] ? `[${message.message_media[0].media_type}]` : 'Message')}
                      </p>
                    )}

                    {/* Read Receipt (if from me) */}
                    {message.is_from_me && (
                      <span className="text-blue-500 flex-shrink-0 text-xs">✓✓</span>
                    )}
                  </div>

                  {/* Tags - Show all when expanded using TagBadge component */}
                  {isExpanded && message.message_analysis?.classification && message.message_analysis.classification.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {message.message_analysis.classification.map((tag: string, idx: number) => (
                        <TagBadge key={`${tag}-${idx}`} tagName={tag} size="sm" showIcon={true} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}

        {/* Empty State */}
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No messages yet</h3>
            <p className="text-sm text-gray-500">
              Start logging moments by texting Argus on WhatsApp
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
