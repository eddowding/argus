'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface TeamMember {
  user_id: string
  whatsapp_phone: string
  role: string
  users: {
    email: string
  }
}

interface Message {
  id: string
  content: string | null
  timestamp: string
  sender_user_id: string | null
  is_from_me: boolean
  message_type: string
  message_analysis?: {
    classification: string[] | null
  }
  message_media?: {
    id: string
    media_type: string
  }[]
}

interface ActivityItem extends Message {
  sender_name: string
  time_ago: string
}

interface FamilyActivityFeedProps {
  userId: string
  limit?: number
}

export default function FamilyActivityFeed({ userId, limit = 10 }: FamilyActivityFeedProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [teamMembers, setTeamMembers] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [currentUserPhone, setCurrentUserPhone] = useState<string>('')
  const supabase = createClient()

  useEffect(() => {
    fetchFamilyActivityFeed()

    // Set up realtime subscription
    const channel = supabase
      .channel(`family_activity_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        () => {
          fetchFamilyActivityFeed()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  const fetchFamilyActivityFeed = async () => {
    try {
      // Get current user's family account and phone
      const { data: teamMember } = await supabase
        .from('team_members')
        .select('team_account_id, whatsapp_phone')
        .eq('user_id', userId)
        .single()

      if (!teamMember) {
        setLoading(false)
        return
      }

      setCurrentUserPhone(teamMember.whatsapp_phone)

      // Get all family members for this family
      const { data: members } = await supabase
        .from('team_members')
        .select(`
          user_id,
          whatsapp_phone,
          role,
          users:auth.users!team_members_user_id_fkey (
            email
          )
        `)
        .eq('team_account_id', teamMember.team_account_id)

      // Create a map of user_id -> name
      const memberMap = new Map<string, string>()
      if (members) {
        members.forEach((member: TeamMember) => {
          const name = member.users?.email?.split('@')[0] || 'Family Member'
          memberMap.set(member.user_id, name)
          // Also map by phone for matching incoming messages
          memberMap.set(member.whatsapp_phone, name)
        })
      }
      setTeamMembers(memberMap)

      // Get recent messages from all family members
      const { data: messages } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          timestamp,
          sender_user_id,
          sender,
          is_from_me,
          message_type,
          message_analysis (
            classification
          ),
          message_media (
            id,
            media_type
          )
        `)
        .eq('team_account_id', teamMember.team_account_id)
        .order('timestamp', { ascending: false })
        .limit(limit)

      if (messages) {
        const enrichedActivities = messages.map((msg: Message) => {
          // Determine sender name
          let senderName = 'Unknown'

          if (msg.sender_user_id) {
            senderName = memberMap.get(msg.sender_user_id) || 'Family Member'
          } else if (msg.is_from_me) {
            senderName = 'Argus System'
          } else {
            // Try to match by phone number from sender field
            const phone = (msg as any).sender?.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
            senderName = memberMap.get(phone) || 'Family Member'
          }

          // Check if this is the current user
          if (msg.sender_user_id === userId) {
            senderName = 'You'
          }

          return {
            ...msg,
            sender_name: senderName,
            time_ago: getTimeAgo(msg.timestamp)
          }
        })

        setActivities(enrichedActivities)
      }
    } catch (error) {
      console.error('Error fetching family activity feed:', error)
    } finally {
      setLoading(false)
    }
  }

  const getTimeAgo = (timestamp: string): string => {
    const now = new Date()
    const messageTime = new Date(timestamp)
    const diffMs = now.getTime() - messageTime.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays}d ago`

    return messageTime.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    })
  }

  const getActivityIcon = (activity: ActivityItem): string => {
    if (activity.message_analysis?.classification?.includes('milestone')) {
      return '🎉'
    }
    if (activity.message_analysis?.classification?.includes('medical')) {
      return '🏥'
    }
    if (activity.message_analysis?.classification?.includes('activity')) {
      return '🎮'
    }
    if (activity.message_media && activity.message_media.length > 0) {
      return '📸'
    }
    return '💬'
  }

  const truncateContent = (content: string | null, maxLength: number = 80): string => {
    if (!content) return 'No content'
    if (content.length <= maxLength) return content
    return content.substring(0, maxLength) + '...'
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 rounded w-1/3"></div>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex space-x-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (activities.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Family Activity</h3>
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <p className="text-gray-600 text-sm">
            No family activity yet. Start logging moments!
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Family Activity</h3>
          <span className="text-xs text-gray-500">{activities.length} recent moments</span>
        </div>
        <p className="text-sm text-gray-600 mt-1">
          See what your family is logging
        </p>
      </div>

      <div className="divide-y divide-gray-100">
        {activities.map((activity) => (
          <div
            key={activity.id}
            className="p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex space-x-3">
              {/* Avatar/Icon */}
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold shadow-sm">
                  {activity.sender_name === 'You' ? '👤' : activity.sender_name.charAt(0).toUpperCase()}
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-gray-900">
                    {activity.sender_name}
                  </p>
                  <div className="flex items-center space-x-2">
                    <span className="text-2xl" title={activity.message_analysis?.classification?.join(', ')}>
                      {getActivityIcon(activity)}
                    </span>
                    <span className="text-xs text-gray-500 whitespace-nowrap">
                      {activity.time_ago}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-gray-700 leading-relaxed">
                  {truncateContent(activity.content)}
                </p>

                {/* Tags/Badges */}
                <div className="flex flex-wrap gap-1 mt-2">
                  {activity.message_analysis?.classification?.includes('milestone') && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                      Milestone
                    </span>
                  )}
                  {activity.message_media && activity.message_media.length > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      {activity.message_media.length} {activity.message_media.length === 1 ? 'photo' : 'photos'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 bg-gray-50 border-t border-gray-200">
        <a
          href="/messages"
          className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center justify-center"
        >
          View all messages
          <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </a>
      </div>
    </div>
  )
}