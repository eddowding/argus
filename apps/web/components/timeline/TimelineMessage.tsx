'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { TagBadge } from '@/components/TagBadge'
import { getMessageIcon as getMessageIconUtil } from '@/lib/message-icons'

const LocationMap = dynamic(() => import('@/components/LocationMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-48 rounded-lg bg-gray-100 flex items-center justify-center">
      <span className="text-gray-500 text-sm">Loading map...</span>
    </div>
  )
})

interface Message {
  id: string
  content: string | null
  timestamp: string
  message_type: string
  is_from_me: boolean
  sender: string
  sender_user_id?: string | null
  sender_name?: string
  location_latitude?: number | null
  location_longitude?: number | null
  location_name?: string | null
  location_address?: string | null
  message_analysis?: {
    classification: string[] | null
    sentiment: any
  }
  message_media?: Array<{
    id: string
    media_type: string
    file_path: string
    caption: string
    transcription?: string
    description?: string
  }>
}

interface TimelineMessageProps {
  message: Message
  index: number
  getMediaUrl: (filePath: string) => Promise<string>
}

export default function TimelineMessage({ message, index, getMediaUrl }: TimelineMessageProps) {
  const router = useRouter()
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editTranscription, setEditTranscription] = useState<string>('')
  const [isSaving, setIsSaving] = useState(false)

  // Initialize tag cache once on mount
  useEffect(() => {
    import('@/lib/tags').then(({ initializeTagCache }) => {
      initializeTagCache()
    })
  }, [])

  const handleSentimentClick = (sentiment: string) => {
    router.push(`/messages?sentiment=${encodeURIComponent(sentiment)}`)
  }

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  const handleEditTranscription = (messageId: string, currentTranscription: string) => {
    setEditingMessageId(messageId)
    setEditTranscription(currentTranscription)
  }

  const handleSaveTranscription = async () => {
    if (!editingMessageId) return

    setIsSaving(true)
    try {
      const response = await fetch('/api/messages/update-transcription', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: editingMessageId,
          transcription: editTranscription
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update transcription')
      }

      // Refresh the page to show updated transcription
      window.location.reload()
    } catch (error) {
      console.error('Error updating transcription:', error)
      alert(error instanceof Error ? error.message : 'Failed to update transcription')
    } finally {
      setIsSaving(false)
      setEditingMessageId(null)
    }
  }

  // Check if this is an AI assistant message
  const isAIMessage = message.sender_name?.toLowerCase().includes('ai-assistant') ||
                      message.sender_name?.toLowerCase() === 'pocketpoppins ai' ||
                      message.sender?.toLowerCase().includes('ai-assistant')

  // Check if this is a question that the AI recognized
  const isAIRecognizedQuestion = message.message_analysis?.classification?.includes('question') &&
                                 !isAIMessage

  const getMessageIcon = (type: string, classification: string[] | null | undefined, isAI: boolean, isQuestion: boolean) => {
    const hasMedia = message.message_media && message.message_media.length > 0
    const mediaType = hasMedia ? message.message_media[0].media_type : null

    const { icon } = getMessageIconUtil({
      messageType: type,
      classification,
      isAIMessage: isAI,
      isAIRecognizedQuestion: isQuestion,
      hasMedia,
      mediaType,
      hasLocation: !!message.location_latitude,
      content: message.content
    })

    return icon
  }

  const hasMedia = message.message_media && message.message_media.length > 0
  const hasLocation = message.location_latitude && message.location_longitude

  // AI Message Layout (right-aligned, lime/green themed)
  if (isAIMessage) {
    return (
      <div className="flex items-start gap-3 py-3 px-4 justify-end">
        {/* Content */}
        <div className="flex-1 min-w-0 max-w-2xl">
          <div className="bg-gradient-to-br from-lime-50 to-emerald-50 border border-lime-200 rounded-xl p-4 hover:shadow-md transition-all">
            {/* Message text */}
            {message.content && (
              <div className="text-gray-900 text-base mb-2 prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-900 prose-strong:text-gray-900 prose-ul:text-gray-900 prose-li:text-gray-900">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {message.content}
                </ReactMarkdown>
              </div>
            )}

            {/* Images/Media - show inline */}
            {hasMedia && message.message_media!.map((media) => (
              <MediaDisplay
                key={media.id}
                media={media}
                getMediaUrl={getMediaUrl}
                messageId={message.id}
                onEditTranscription={handleEditTranscription}
              />
            ))}

            {/* Location - show inline */}
            {hasLocation && (
              <div className="mb-2">
                {message.location_name && (
                  <p className="text-sm font-medium text-gray-900 mb-1 flex items-center gap-1">
                    <span>📍</span>
                    {message.location_name}
                  </p>
                )}
                {message.location_address && (
                  <p className="text-xs text-gray-600 mb-2">{message.location_address}</p>
                )}
                <LocationMap
                  latitude={message.location_latitude!}
                  longitude={message.location_longitude!}
                  locationName={message.location_name}
                  locationAddress={message.location_address}
                />
              </div>
            )}

            {/* Tags, time, sender on one line */}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              {/* Classification tags with color coding */}
              {message.message_analysis?.classification?.map((tag, idx) => (
                <TagBadge key={idx} tagName={tag} size="sm" showIcon={true} />
              ))}

              {/* Sentiment tag */}
              {message.message_analysis?.sentiment && (
                <button
                  onClick={() => handleSentimentClick(message.message_analysis.sentiment.label)}
                  className={`px-2 py-0.5 rounded-full font-medium cursor-pointer hover:opacity-80 transition-opacity ${
                    message.message_analysis.sentiment.label === 'positive'
                      ? 'bg-green-100 text-green-800 hover:bg-green-200'
                      : 'bg-red-100 text-red-800 hover:bg-red-200'
                  }`}
                  title={`Filter by ${message.message_analysis.sentiment.label} sentiment`}
                >
                  {message.message_analysis.sentiment.label === 'positive' ? '😊' : '😔'} {message.message_analysis.sentiment.label}
                </button>
              )}

              {/* Separator */}
              {message.message_analysis && <span className="text-lime-600">•</span>}

              {/* Time */}
              <span className="text-lime-700">{formatTime(message.timestamp)}</span>

              <span className="text-lime-600">•</span>

              {/* Sender - show as "Poppins" */}
              <span className="text-lime-800 font-semibold">Poppins</span>
            </div>
          </div>
        </div>

        {/* Icon */}
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-lime-400 to-emerald-400 flex items-center justify-center shadow-sm overflow-hidden">
          <img
            src="/images/pocketpoppins.svg"
            alt="Poppins"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    )
  }

  // Regular Message Layout (left-aligned, with special styling for AI-recognized questions)
  return (
    <div className="flex items-start gap-3 py-3 px-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors">
      {/* Icon */}
      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
        isAIRecognizedQuestion
          ? 'bg-gradient-to-br from-indigo-100 to-purple-100 ring-2 ring-indigo-300'
          : 'bg-gradient-to-br from-purple-100 to-pink-100'
      }`}>
        <span className="text-xl">
          {getMessageIcon(message.message_type, message.message_analysis?.classification, isAIMessage, isAIRecognizedQuestion)}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Message text */}
        {message.content && (
          <div className="text-gray-900 text-base mb-2 prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-900 prose-strong:text-gray-900 prose-ul:text-gray-900 prose-li:text-gray-900">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {/* Images/Media - show inline */}
        {hasMedia && message.message_media!.map((media) => (
          <MediaDisplay
            key={media.id}
            media={media}
            getMediaUrl={getMediaUrl}
            messageId={message.id}
            onEditTranscription={handleEditTranscription}
          />
        ))}

        {/* Location - show inline */}
        {hasLocation && (
          <div className="mb-2">
            {message.location_name && (
              <p className="text-sm font-medium text-gray-900 mb-1 flex items-center gap-1">
                <span>📍</span>
                {message.location_name}
              </p>
            )}
            {message.location_address && (
              <p className="text-xs text-gray-600 mb-2">{message.location_address}</p>
            )}
            <LocationMap
              latitude={message.location_latitude!}
              longitude={message.location_longitude!}
              locationName={message.location_name}
              locationAddress={message.location_address}
            />
          </div>
        )}

        {/* Tags, time, sender on one line */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {/* Classification tags with color coding */}
          {message.message_analysis?.classification?.map((tag, idx) => (
            <TagBadge key={idx} tagName={tag} size="sm" showIcon={true} />
          ))}

          {/* Sentiment tag */}
          {message.message_analysis?.sentiment && (
            <button
              onClick={() => handleSentimentClick(message.message_analysis.sentiment.label)}
              className={`px-2 py-0.5 rounded-full font-medium cursor-pointer hover:opacity-80 transition-opacity ${
                message.message_analysis.sentiment.label === 'positive'
                  ? 'bg-green-100 text-green-800 hover:bg-green-200'
                  : 'bg-red-100 text-red-800 hover:bg-red-200'
              }`}
              title={`Filter by ${message.message_analysis.sentiment.label} sentiment`}
            >
              {message.message_analysis.sentiment.label === 'positive' ? '😊' : '😔'} {message.message_analysis.sentiment.label}
            </button>
          )}

          {/* Separator */}
          {message.message_analysis && <span className="text-gray-400">•</span>}

          {/* Time */}
          <span className="text-gray-500">{formatTime(message.timestamp)}</span>

          <span className="text-gray-400">•</span>

          {/* Sender */}
          <span className="text-gray-700 font-medium">{message.sender_name || 'Unknown'}</span>
        </div>
      </div>

      {/* Edit Transcription Modal */}
      {editingMessageId && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => !isSaving && setEditingMessageId(null)}
        >
          <div
            className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-4 text-gray-900">Edit Transcription</h3>

            <textarea
              value={editTranscription}
              onChange={(e) => setEditTranscription(e.target.value)}
              className="w-full h-32 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-y"
              placeholder="Enter transcription text..."
              disabled={isSaving}
            />

            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => setEditingMessageId(null)}
                disabled={isSaving}
                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTranscription}
                disabled={isSaving}
                className="px-4 py-2 text-sm bg-purple-600 text-white hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Media display component
interface MediaDisplayProps {
  media: {
    id: string
    media_type: string
    file_path: string
    caption: string
    transcription?: string
    description?: string
  }
  getMediaUrl: (filePath: string) => Promise<string>
  messageId: string
  onEditTranscription: (messageId: string, currentTranscription: string) => void
}

function MediaDisplay({ media, getMediaUrl, messageId, onEditTranscription }: MediaDisplayProps) {
  const [mediaUrl, setMediaUrl] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getMediaUrl(media.file_path).then(url => {
      setMediaUrl(url)
      setLoading(false)
    })
  }, [media.file_path])

  if (loading) {
    return (
      <div className="rounded-lg overflow-hidden bg-gray-100 mb-2">
        <div className="w-full h-32 flex items-center justify-center animate-pulse">
          <span className="text-gray-400 text-xs">Loading...</span>
        </div>
      </div>
    )
  }

  if (!mediaUrl) return null

  // Image
  if (media.media_type === 'image' || media.media_type === 'sticker') {
    return (
      <div className="rounded-lg overflow-hidden mb-2">
        <img
          src={mediaUrl}
          alt={media.caption || 'Photo'}
          className="w-full max-h-96 object-contain bg-gray-50"
          loading="lazy"
        />
        {media.caption && <p className="text-sm text-gray-600 mt-1">{media.caption}</p>}
      </div>
    )
  }

  // Video
  if (media.media_type === 'video') {
    return (
      <div className="rounded-lg overflow-hidden mb-2">
        <video src={mediaUrl} controls className="w-full max-h-96 bg-black" preload="metadata" />
        {media.caption && <p className="text-sm text-gray-600 mt-1">{media.caption}</p>}
      </div>
    )
  }

  // Audio
  if (media.media_type === 'audio') {
    return (
      <div className="bg-purple-50 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-base">🎤</span>
          <span className="text-xs font-medium text-purple-900">Voice Message</span>
        </div>
        <audio src={mediaUrl} controls className="w-full" preload="metadata" />

        {/* Transcription Display */}
        {media.transcription && (
          <div className="mt-3 pt-3 border-t border-purple-200">
            <div className="flex items-start justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-purple-700">Transcription:</span>
              <button
                onClick={() => onEditTranscription(messageId, media.transcription!)}
                className="text-xs text-purple-600 hover:text-purple-800 flex items-center gap-1 transition-colors"
                title="Edit transcription"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                Edit
              </button>
            </div>
            <p className="text-sm text-gray-700 italic leading-relaxed">{media.transcription}</p>
          </div>
        )}
      </div>
    )
  }

  // Document
  if (media.media_type === 'document') {
    return (
      <a
        href={mediaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 bg-blue-50 rounded-lg p-3 mb-2 hover:bg-blue-100 transition-colors"
      >
        <span className="text-base">📄</span>
        <span className="text-xs font-medium text-blue-900">Document</span>
      </a>
    )
  }

  return null
}
