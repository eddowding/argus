'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRealtimeConnection } from '@/hooks/useRealtimeConnection'
import TimelineSkeleton from './TimelineSkeleton'
import EmptyState from './EmptyState'
import TimelineHeader from './timeline/TimelineHeader'
import TimelineDay from './timeline/TimelineDay'

interface Message {
  id: string
  user_id: string
  content: string | null
  sender: string
  sender_user_id?: string | null
  recipient: string
  is_from_me: boolean
  timestamp: string
  message_type: string
  raw_data: any
  created_at: string
  sender_name?: string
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

interface GroupedMessages {
  [date: string]: Message[]
}

interface TimelineProps {
  userId: string
}

export default function Timeline({ userId }: TimelineProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [groupedMessages, setGroupedMessages] = useState<GroupedMessages>({})
  const [loading, setLoading] = useState(true)
  const [mediaUrls, setMediaUrls] = useState<{ [key: string]: string }>({})
  const [teamAccountId, setTeamAccountId] = useState<string | null>(null)
  const supabase = createClient()

  const {
    isConnected: realtimeConnected,
    status: realtimeStatus,
    connectionAttempts,
    manualReconnect
  } = useRealtimeConnection({
    userId,
    teamAccountId,
    componentName: 'Timeline',
    onMessage: async (payload) => {
      // Fetch complete message with relations immediately (no optimistic update)
      const { data: completeMessage } = await supabase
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
            caption,
            transcription,
            description
          )
        `)
        .eq('id', payload.new.id)
        .single()

      if (!completeMessage) return

      // Fetch sender name if sender_user_id exists
      let senderName = completeMessage.sender
      if (completeMessage.sender_user_id) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', completeMessage.sender_user_id)
          .single()

        if (profile?.full_name) {
          senderName = profile.full_name
        }
      }

      // Add complete message with sender name
      const messageWithName: Message = {
        ...completeMessage,
        sender_name: senderName
      }

      setMessages((prev) => {
        if (prev.some(msg => msg.id === messageWithName.id)) {
          return prev
        }
        return [messageWithName, ...prev]
      })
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
  }, [userId])

  useEffect(() => {
    // Group messages by date whenever messages change
    const grouped = messages.reduce((acc: GroupedMessages, message) => {
      const date = new Date(message.timestamp).toDateString()
      if (!acc[date]) {
        acc[date] = []
      }
      acc[date].push(message)
      return acc
    }, {})

    // Sort messages within each day by timestamp (most recent first)
    Object.keys(grouped).forEach(date => {
      grouped[date].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    })

    setGroupedMessages(grouped)
  }, [messages])

  const fetchMessages = async () => {
    setLoading(true)

    // Get user's family account first
    const { data: teamMember } = await supabase
      .from('team_members')
      .select('team_account_id')
      .eq('user_id', userId)
      .maybeSingle()

    if (!teamMember) {
      console.log('User is not part of any family')
      setLoading(false)
      return
    }

    // Set family account ID for realtime subscription
    setTeamAccountId(teamMember.team_account_id)

    // Fetch all messages in the family
    const { data, error } = await supabase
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
          caption,
          transcription,
          description
        )
      `)
      .eq('team_account_id', teamMember.team_account_id)
      .order('timestamp', { ascending: false })
      .limit(100)

    if (error) {
      console.error('Error fetching messages:', error)
      setLoading(false)
      return
    }

    // Get sender names for all messages
    const messages = data || []
    const senderUserIds = [...new Set(
      messages
        .map(m => m.sender_user_id)
        .filter(Boolean)
    )] as string[]

    let senderNames: Record<string, string> = {}
    if (senderUserIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', senderUserIds)

      senderNames = (profiles || []).reduce((acc, p) => {
        acc[p.id] = p.full_name || ''
        return acc
      }, {} as Record<string, string>)
    }

    // Add sender names to messages
    const messagesWithNames = messages.map(msg => ({
      ...msg,
      sender_name: msg.sender_user_id ? senderNames[msg.sender_user_id] || msg.sender : msg.sender
    }))

    setMessages(messagesWithNames)
    setLoading(false)
  }

  if (loading) {
    return <TimelineSkeleton />
  }

  const sortedDates = Object.keys(groupedMessages).sort((a, b) => new Date(b).getTime() - new Date(a).getTime())

  return (
    <div className="max-w-4xl mx-auto px-0 md:px-4">
      <TimelineHeader
        onRefresh={fetchMessages}
        isRealtime={realtimeConnected}
        realtimeStatus={realtimeStatus}
        connectionAttempts={connectionAttempts}
        onReconnect={manualReconnect}
      />

      {sortedDates.length === 0 ? (
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-3xl p-8 lg:p-12 shadow-lg space-y-10">
          {/* Hero Section */}
          <div className="text-center">
            <div className="text-6xl mb-4">🌟</div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3">Ready to Start?</h3>
            <p className="text-lg text-gray-600">
              Open WhatsApp and start capturing precious memories now
            </p>
          </div>

          {/* What to Log Section */}
          <div className="max-w-2xl mx-auto">
            <h4 className="text-lg font-semibold text-gray-900 mb-4 text-center">
              What to Log First
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">👶</div>
                <div className="text-sm font-medium text-gray-900">First words or sounds</div>
                <div className="text-xs text-gray-600 mt-1">"She said 'mama' today!"</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">🎉</div>
                <div className="text-sm font-medium text-gray-900">Milestones achieved</div>
                <div className="text-xs text-gray-600 mt-1">"First steps in the living room"</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">😊</div>
                <div className="text-sm font-medium text-gray-900">Funny moments</div>
                <div className="text-xs text-gray-600 mt-1">"He tried to eat his sock again"</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">📸</div>
                <div className="text-sm font-medium text-gray-900">Photos with captions</div>
                <div className="text-xs text-gray-600 mt-1">Send pics of daily adventures</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">🍼</div>
                <div className="text-sm font-medium text-gray-900">Daily routines</div>
                <div className="text-xs text-gray-600 mt-1">"Slept through the night!"</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-purple-100">
                <div className="text-2xl mb-2">❤️</div>
                <div className="text-sm font-medium text-gray-900">Sweet moments</div>
                <div className="text-xs text-gray-600 mt-1">"Gave me the biggest hug"</div>
              </div>
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-blue-200 sm:col-span-2">
                <div className="flex items-start gap-3">
                  <div className="text-2xl flex-shrink-0">📄</div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-gray-900 mb-1">School schedules & event posters</div>
                    <div className="text-xs text-gray-600 leading-relaxed">
                      Send photos of school letters, parents' nights, sports days, or local activity posters.
                      We'll automatically extract and save the text so you can ask "What's coming up?" anytime.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Questions to Ask Section */}
          <div className="max-w-2xl mx-auto">
            <h4 className="text-lg font-semibold text-gray-900 mb-4 text-center">
              Questions You Can Ask
            </h4>
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 border border-green-200">
              <div className="flex items-start gap-3 mb-4">
                <div className="text-3xl">🤖</div>
                <div>
                  <div className="font-semibold text-gray-900 mb-2">Your AI Parenting Assistant</div>
                  <div className="text-sm text-gray-600 leading-relaxed">
                    Get personalized, age-appropriate recommendations based on your project's development and your family's history.
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="bg-green-50 rounded-lg px-4 py-2 text-sm text-gray-700">
                  💡 "What activities can we do for the next 20 minutes?"
                </div>
                <div className="bg-green-50 rounded-lg px-4 py-2 text-sm text-gray-700">
                  📅 "What events do we have coming up this week?"
                </div>
                <div className="bg-green-50 rounded-lg px-4 py-2 text-sm text-gray-700">
                  🎯 "What milestones should I look out for at this age?"
                </div>
                <div className="bg-green-50 rounded-lg px-4 py-2 text-sm text-gray-700">
                  🍽️ "Any meal ideas for a picky 3-year-old?"
                </div>
                <div className="bg-green-50 rounded-lg px-4 py-2 text-sm text-gray-700">
                  😴 "Tips for better bedtime routines?"
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {sortedDates.map(date => (
            <TimelineDay
              key={date}
              date={date}
              messages={groupedMessages[date]}
              getMediaUrl={getMediaUrl}
            />
          ))}
        </div>
      )}
    </div>
  )
}
