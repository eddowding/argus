import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface UseRealtimeConnectionOptions {
  userId: string
  teamAccountId?: string | null
  componentName: string
  onMessage?: (payload: any) => void
  onAnalysis?: (payload: any) => void
  onMedia?: (payload: any) => void
  maxReconnectAttempts?: number
  reconnectDelay?: number
}

export function useRealtimeConnection({
  userId,
  teamAccountId,
  componentName,
  onMessage,
  onAnalysis,
  onMedia,
  maxReconnectAttempts = 5,
  reconnectDelay = 3000
}: UseRealtimeConnectionOptions) {
  const [isConnected, setIsConnected] = useState(false)
  const [status, setStatus] = useState<string>('connecting')
  const [connectionAttempts, setConnectionAttempts] = useState(0)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>()
  const supabase = createClient()

  const connect = () => {
    // Don't connect if we don't have a family account ID yet
    if (!teamAccountId) {
      console.log(`[${componentName}] Waiting for family account ID...`)
      return
    }

    // Clear any existing connection
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current)
    }

    console.log(`[${componentName}] Attempting to connect to realtime...`, {
      userId,
      teamAccountId,
      attempt: connectionAttempts + 1,
      timestamp: new Date().toISOString()
    })

    const channel = supabase.channel(`${componentName.toLowerCase()}_${teamAccountId}`)

    // Subscribe to messages
    if (onMessage) {
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `team_account_id=eq.${teamAccountId}`
        },
        onMessage
      )
    }

    // Subscribe to analysis
    if (onAnalysis) {
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'message_analysis',
          filter: `user_id=eq.${userId}`
        },
        onAnalysis
      )
    }

    // Subscribe to media
    if (onMedia) {
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'message_media',
          filter: `user_id=eq.${userId}`
        },
        onMedia
      )
    }

    channel.subscribe((subscribeStatus) => {
      console.log(`[${componentName}] Realtime subscription status:`, subscribeStatus, {
        userId,
        timestamp: new Date().toISOString(),
        attempt: connectionAttempts + 1
      })

      setStatus(subscribeStatus)
      setIsConnected(subscribeStatus === 'SUBSCRIBED')

      if (subscribeStatus === 'SUBSCRIBED') {
        setConnectionAttempts(0)
        console.log(`[${componentName}] Successfully subscribed to realtime updates`)
      } else if (subscribeStatus === 'CHANNEL_ERROR' || subscribeStatus === 'TIMED_OUT') {
        console.error(`[${componentName}] Realtime connection failed:`, subscribeStatus)

        // Attempt reconnection if within limit
        if (connectionAttempts < maxReconnectAttempts) {
          const delay = reconnectDelay * Math.pow(1.5, connectionAttempts) // Exponential backoff
          console.log(`[${componentName}] Scheduling reconnect in ${delay}ms...`)

          reconnectTimeoutRef.current = setTimeout(() => {
            setConnectionAttempts(prev => prev + 1)
            connect()
          }, delay)
        } else {
          console.error(`[${componentName}] Max reconnection attempts reached`)
        }
      }
    })

    channelRef.current = channel
  }

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
      }
    }
  }, [userId, teamAccountId]) // Reconnect when userId or teamAccountId changes

  const manualReconnect = () => {
    setConnectionAttempts(0)
    connect()
  }

  return {
    isConnected,
    status,
    connectionAttempts,
    manualReconnect
  }
}
