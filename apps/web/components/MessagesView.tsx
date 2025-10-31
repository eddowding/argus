'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRealtimeConnection } from '@/hooks/useRealtimeConnection'

interface Message {
  id: string
  user_id: string
  content: string | null
  sender: string
  recipient: string
  is_from_me: boolean
  timestamp: string
  message_type: string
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

interface MessagesViewProps {
  userId: string
}

export default function MessagesView({ userId }: MessagesViewProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'sent' | 'received'>('all')
  const [mediaUrls, setMediaUrls] = useState<{ [key: string]: string }>({})
  const supabase = createClient()

  const {
    isConnected: realtimeConnected,
    status: realtimeStatus,
    connectionAttempts,
    manualReconnect
  } = useRealtimeConnection({
    userId,
    componentName: 'MessagesView',
    onMessage: async (payload) => {
      console.log('New message received:', payload.new)

      // Fetch the complete message with relations
      const { data: newMessage } = await supabase
        .from('messages')
        .select(`
          *,
          message_analysis (
            classification,
            sentiment
          ),
          message_media (
            id,
            media_type,
            file_path,
            caption
          )
        `)
        .eq('id', payload.new.id)
        .single()

      if (newMessage) {
        setMessages((prev) => {
          // Avoid duplicates
          if (prev.some(msg => msg.id === newMessage.id)) {
            return prev
          }
          return [newMessage as Message, ...prev]
        })
      }
    },
    onAnalysis: (payload) => {
      console.log('New analysis received:', payload.new)

      // Update message with new analysis
      setMessages((prev) => prev.map(msg =>
        msg.id === payload.new.message_id
          ? { ...msg, message_analysis: payload.new }
          : msg
      ))
    },
    onMedia: (payload) => {
      console.log('New media received:', payload.new)

      // Update message with new media
      setMessages((prev) => prev.map(msg =>
        msg.id === payload.new.message_id
          ? {
              ...msg,
              message_media: [...(msg.message_media || []), payload.new]
            }
          : msg
      ))
    }
  })

  const getMediaUrl = async (filePath: string): Promise<string> => {
    if (mediaUrls[filePath]) return mediaUrls[filePath]

    const { data } = await supabase.storage
      .from('whatsapp-media')
      .createSignedUrl(filePath, 3600)

    if (data?.signedUrl) {
      setMediaUrls(prev => ({ ...prev, [filePath]: data.signedUrl }))
      return data.signedUrl
    }

    return ''
  }

  useEffect(() => {
    fetchMessages()
  }, [userId, filter])

  const fetchMessages = async () => {
    setLoading(true)

    let query = supabase
      .from('messages')
      .select(`
        *,
        message_analysis (
          classification,
          sentiment
        ),
        message_media (
          id,
          media_type,
          file_path,
          caption
        )
      `)
      .eq('user_id', userId)
      .order('timestamp', { ascending: false })
      .limit(100)

    if (filter === 'sent') {
      query = query.eq('is_from_me', true)
    } else if (filter === 'received') {
      query = query.eq('is_from_me', false)
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching messages:', error)
    } else {
      setMessages(data || [])
    }

    setLoading(false)
  }

  const formatPhoneNumber = (number: string) => {
    // Remove @s.whatsapp.net or @g.us
    return number.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (date.toDateString() === today.toDateString()) {
      return `Today ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
    } else if (date.toDateString() === yesterday.toDateString()) {
      return `Yesterday ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  }

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="inline-flex items-center space-x-2">
          <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Loading messages...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="divide-y divide-gray-200">
      <div className="p-4 bg-gray-50">
        <div className="flex justify-between items-center mb-3">
          <div className="flex space-x-2">
            <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            All Messages
          </button>
          <button
            onClick={() => setFilter('sent')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'sent'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            Sent
          </button>
          <button
            onClick={() => setFilter('received')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'received'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            Received
          </button>
          </div>

          {/* Real-time indicator and refresh */}
          <div className="flex items-center space-x-4">
            <button
              onClick={fetchMessages}
              className="px-3 py-1 text-xs bg-gray-200 hover:bg-gray-300 rounded-md"
            >
              Refresh
            </button>
            {!realtimeConnected && connectionAttempts >= 5 && (
              <button
                onClick={manualReconnect}
                className="px-3 py-1 text-xs bg-orange-500 hover:bg-orange-600 text-white rounded-md"
              >
                Reconnect
              </button>
            )}
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${
                realtimeConnected ? 'bg-green-500 animate-pulse' :
                realtimeStatus === 'CHANNEL_ERROR' ? 'bg-red-500' :
                'bg-yellow-400 animate-pulse'
              }`}></div>
              <span className="text-xs text-gray-500" title={`Status: ${realtimeStatus}${connectionAttempts > 0 ? ` (${connectionAttempts} attempts)` : ''}`}>
                {realtimeConnected ? 'Live updates' :
                 realtimeStatus === 'CHANNEL_ERROR' ? 'Connection error' :
                 realtimeStatus === 'TIMED_OUT' ? 'Timed out' :
                 'Connecting...'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-h-[600px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            No messages yet. Start a conversation on WhatsApp!
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`p-4 hover:bg-gray-50 ${
                message.is_from_me ? 'bg-blue-50/30' : ''
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center space-x-2">
                  <span className={`text-sm font-medium ${
                    message.is_from_me ? 'text-blue-600' : 'text-gray-900'
                  }`}>
                    {message.is_from_me ? 'You' : formatPhoneNumber(message.sender)}
                  </span>
                  {message.is_from_me && (
                    <span className="text-xs text-gray-500">
                      → {formatPhoneNumber(message.recipient)}
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-500">
                  {formatTimestamp(message.timestamp)}
                </span>
              </div>

              <p className="text-sm text-gray-800 mb-2">{message.content}</p>

              {/* Display media if present */}
              {message.message_media && message.message_media.length > 0 && (
                <div className="mt-2 space-y-2">
                  {message.message_media.map((media) => (
                    <MediaDisplay
                      key={media.id}
                      media={media}
                      getMediaUrl={getMediaUrl}
                    />
                  ))}
                </div>
              )}

              {message.message_analysis && (
                <div className="flex items-center space-x-2 mt-2">
                  {message.message_analysis.classification?.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700"
                    >
                      {tag}
                    </span>
                  ))}
                  {message.message_analysis.sentiment && (
                    <span
                      className={`px-2 py-1 text-xs font-medium rounded-full ${
                        message.message_analysis.sentiment.label === 'positive'
                          ? 'bg-green-100 text-green-700'
                          : message.message_analysis.sentiment.label === 'negative'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {message.message_analysis.sentiment.label}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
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
  }
  getMediaUrl: (filePath: string) => Promise<string>
}

function MediaDisplay({ media, getMediaUrl }: MediaDisplayProps) {
  const [imageUrl, setImageUrl] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (media.media_type === 'image' || media.media_type === 'sticker') {
      getMediaUrl(media.file_path).then(url => {
        setImageUrl(url)
        setLoading(false)
      })
    } else {
      setLoading(false)
    }
  }, [media.file_path])

  if (media.media_type === 'image' || media.media_type === 'sticker') {
    return (
      <div className="border rounded-lg p-2 bg-gray-50">
        {loading ? (
          <div className="w-48 h-32 bg-gray-200 rounded flex items-center justify-center">
            <span className="text-gray-500 text-sm">Loading image...</span>
          </div>
        ) : imageUrl ? (
          <div>
            <img
              src={imageUrl}
              alt={media.caption || 'WhatsApp image'}
              className="max-w-sm max-h-64 rounded object-contain"
              loading="lazy"
            />
            {media.caption && (
              <p className="text-sm text-gray-600 mt-1">{media.caption}</p>
            )}
          </div>
        ) : (
          <div className="w-48 h-32 bg-gray-200 rounded flex items-center justify-center">
            <span className="text-gray-500 text-sm">Image unavailable</span>
          </div>
        )}
      </div>
    )
  }

  // For other media types (video, audio, document)
  return (
    <div className="border rounded-lg p-3 bg-gray-50">
      <div className="flex items-center space-x-2">
        <span className="text-sm font-medium capitalize">{media.media_type}</span>
        {media.caption && (
          <span className="text-sm text-gray-600">• {media.caption}</span>
        )}
      </div>
    </div>
  )
}