'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  ColumnDef,
} from '@tanstack/react-table'
import { TagBadge } from '@/components/TagBadge'
import { getMessageIcon } from '@/lib/message-icons'
import MessagesMobileView from '@/components/MessagesMobileView'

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

interface MessagesTableProps {
  userId: string
  isAdmin?: boolean
}

interface MediaLinkProps {
  media: {
    id: string
    media_type: string
    file_path: string
    caption: string
  }
}

function MediaLink({ media }: MediaLinkProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleDownload = async () => {
    if (signedUrl) {
      window.open(signedUrl, '_blank')
      return
    }

    setLoading(true)
    try {
      const { data } = await supabase.storage
        .from('whatsapp-media')
        .createSignedUrl(media.file_path, 3600) // 1 hour expiry

      if (data?.signedUrl) {
        setSignedUrl(data.signedUrl)
        window.open(data.signedUrl, '_blank')
      }
    } catch (error) {
      console.error('Error getting media URL:', error)
    }
    setLoading(false)
  }

  const getMediaIcon = (type: string) => {
    switch (type) {
      case 'audio': return '🎵'
      case 'video': return '🎬'
      case 'image': return '🖼️'
      case 'document': return '📄'
      case 'sticker': return '😀'
      default: return '📎'
    }
  }

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="inline-flex items-center px-2 py-1 rounded text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:opacity-50 transition-colors"
      title={`Download ${media.media_type}: ${media.caption || 'No caption'}`}
    >
      {loading ? '⏳' : getMediaIcon(media.media_type)} {media.media_type}
    </button>
  )
}

const columnHelper = createColumnHelper<Message>()

export default function MessagesTable({ userId, isAdmin = false }: MessagesTableProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [globalFilter, setGlobalFilter] = useState('')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [sentimentFilter, setSentimentFilter] = useState<string | null>(null)
  const [selectedMessages, setSelectedMessages] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null)
  const [lastSelectedMessageId, setLastSelectedMessageId] = useState<string | null>(null)
  const [tagCacheLoaded, setTagCacheLoaded] = useState(false)
  const supabase = createClient()

  // Read filters from URL
  useEffect(() => {
    const tag = searchParams.get('tag')
    const sentiment = searchParams.get('sentiment')

    if (tag) {
      setTagFilter(tag)
      setSentimentFilter(null)
      setGlobalFilter('') // Clear text search when filtering
    } else if (sentiment) {
      setSentimentFilter(sentiment)
      setTagFilter(null)
      setGlobalFilter('') // Clear text search when filtering
    } else {
      setTagFilter(null)
      setSentimentFilter(null)
    }
  }, [searchParams])

  // Clear tag filter
  const clearTagFilter = () => {
    setTagFilter(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('tag')
    router.push(`/messages?${params.toString()}`)
  }

  // Clear sentiment filter
  const clearSentimentFilter = () => {
    setSentimentFilter(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('sentiment')
    router.push(`/messages?${params.toString()}`)
  }

  const handleDeleteMessage = async (messageId: string) => {
    setDeleting(true)
    try {
      const response = await fetch('/api/messages/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete message')
      }

      // Remove from local state
      setMessages(prev => prev.filter(m => m.id !== messageId))
      setMessageToDelete(null)
      setShowDeleteConfirm(false)
      setLastSelectedMessageId(null)
    } catch (error) {
      console.error('Error deleting message:', error)
      alert(error instanceof Error ? error.message : 'Failed to delete message')
    } finally {
      setDeleting(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedMessages.size === 0) return

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedMessages.size} message${selectedMessages.size > 1 ? 's' : ''}? This action cannot be undone.`
    )

    if (!confirmed) return

    setDeleting(true)
    try {
      const response = await fetch('/api/messages/bulk-delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageIds: Array.from(selectedMessages) })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete messages')
      }

      const result = await response.json()
      // Remove from local state
      setMessages(prev => prev.filter(m => !selectedMessages.has(m.id)))
      setSelectedMessages(new Set())
      setLastSelectedMessageId(null)
      alert(`Successfully deleted ${result.deletedCount} message${result.deletedCount > 1 ? 's' : ''}`)
    } catch (error) {
      console.error('Error deleting messages:', error)
      alert(error instanceof Error ? error.message : 'Failed to delete messages')
    } finally {
      setDeleting(false)
    }
  }

  const toggleMessageSelection = (messageId: string, event?: React.MouseEvent<HTMLInputElement>) => {
    const isShiftClick = event?.shiftKey

    if (isShiftClick && lastSelectedMessageId) {
      // Range selection: select all messages between the last selected and current
      const lastIndex = messages.findIndex(m => m.id === lastSelectedMessageId)
      const currentIndex = messages.findIndex(m => m.id === messageId)

      if (lastIndex !== -1 && currentIndex !== -1) {
        const startIndex = Math.min(lastIndex, currentIndex)
        const endIndex = Math.max(lastIndex, currentIndex)
        const messageIdsInRange = messages.slice(startIndex, endIndex + 1).map(m => m.id)

        setSelectedMessages(prev => {
          const newSet = new Set(prev)
          messageIdsInRange.forEach(id => newSet.add(id))
          return newSet
        })
        setLastSelectedMessageId(messageId)
        return
      }
    }

    // Regular selection: toggle current message
    setSelectedMessages(prev => {
      const newSet = new Set(prev)
      if (newSet.has(messageId)) {
        newSet.delete(messageId)
      } else {
        newSet.add(messageId)
      }
      return newSet
    })
    setLastSelectedMessageId(messageId)
  }

  const toggleAllMessages = () => {
    if (selectedMessages.size === messages.length) {
      setSelectedMessages(new Set())
      setLastSelectedMessageId(null)
    } else {
      setSelectedMessages(new Set(messages.map(m => m.id)))
      setLastSelectedMessageId(null)
    }
  }

  // Column definitions
  const columns = useMemo<ColumnDef<Message, any>[]>(
    () => [
      ...(isAdmin ? [
        columnHelper.display({
          id: 'select',
          header: ({ table }) => (
            <div className="flex justify-center px-2">
              <input
                type="checkbox"
                checked={selectedMessages.size === messages.length && messages.length > 0}
                onChange={toggleAllMessages}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
          ),
          cell: ({ row }) => (
            <div className="flex justify-center px-2">
              <input
                type="checkbox"
                checked={selectedMessages.has(row.original.id)}
                onChange={(e) => {
                  if (!e.nativeEvent.shiftKey) {
                    toggleMessageSelection(row.original.id)
                  }
                }}
                onClick={(e) => {
                  if (e.shiftKey) {
                    e.preventDefault()
                    toggleMessageSelection(row.original.id, e as unknown as React.MouseEvent<HTMLInputElement>)
                  }
                }}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
          ),
          size: 40,
        })
      ] : []),
      columnHelper.accessor('timestamp', {
        header: 'Time',
        cell: (info) => {
          const date = new Date(info.getValue())
          const today = new Date()
          const isToday = date.toDateString() === today.toDateString()

          if (isToday) {
            return (
              <span className="whitespace-nowrap">
                {date.toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            )
          }
          return (
            <span className="whitespace-nowrap">
              {date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
              })}
              <br />
              {date.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          )
        },
        size: 70,
      }),
      columnHelper.accessor('is_from_me', {
        header: '↕',
        cell: (info) => (
          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full ${
            info.getValue()
              ? 'bg-blue-100 text-blue-800'
              : 'bg-green-100 text-green-800'
          }`}>
            {info.getValue() ? '↑' : '↓'}
          </span>
        ),
        size: 40,
      }),
      columnHelper.accessor('sender', {
        header: 'From',
        cell: (info) => {
          const row = info.row.original

          // Check if AI response
          if (row.is_ai_response) {
            return (
              <div className="flex items-center gap-1.5">
                <img
                  src="/images/pocketpoppins.svg"
                  alt="Argus"
                  className="w-5 h-5"
                />
                <span className="text-emerald-600 font-medium">Argus</span>
              </div>
            )
          }

          // Check if from current user
          if (row.is_from_me) {
            // If sender_name is set, use it (for Command+K messages logged as user)
            if (row.sender_name) {
              return <span className="text-blue-600 font-medium">{row.sender_name}</span>
            }
            return <span className="text-gray-500">You</span>
          }

          // Use sender_name if available
          if (row.sender_name) {
            return <span className="truncate max-w-[100px] block">{row.sender_name}</span>
          }

          // Fallback to last 4 digits of phone
          const sender = info.getValue()
          const cleanedSender = sender.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
          if (cleanedSender.startsWith('+') && cleanedSender.length > 10) {
            const lastFour = cleanedSender.slice(-4)
            return <span className="text-gray-600">···{lastFour}</span>
          }
          return <span className="truncate max-w-[100px] block">{cleanedSender}</span>
        },
        size: 120,
      }),
      columnHelper.accessor('message_type', {
        header: 'Type',
        cell: (info) => {
          const row = info.row.original

          // Check for media attachments
          const hasMedia = row.message_media && row.message_media.length > 0
          const mediaType = hasMedia ? row.message_media[0].media_type : null

          const { icon, title } = getMessageIcon({
            messageType: info.getValue(),
            classification: row.message_analysis?.classification,
            hasMedia,
            mediaType,
            content: row.content
          })

          return (
            <div className="flex justify-center">
              <span className="text-lg" title={title}>
                {icon}
              </span>
            </div>
          )
        },
        size: 45,
      }),
      columnHelper.accessor('content', {
        header: 'Content',
        cell: (info) => {
          const content = info.getValue()
          const row = info.row.original
          const hasMedia = row.message_media && row.message_media.length > 0

          return (
            <div>
              {content && (
                <p className="text-gray-900 line-clamp-2" title={content}>
                  {content}
                </p>
              )}
              {hasMedia && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {row.message_media?.map((media, idx) => (
                    <MediaLink
                      key={media.id || idx}
                      media={media}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        },
        size: 400,
      }),
      columnHelper.accessor('message_analysis', {
        header: 'Tags',
        cell: (info) => {
          const analysis = info.getValue()
          if (!analysis?.classification || analysis.classification.length === 0) {
            return <span className="text-gray-400">—</span>
          }

          return (
            <div className="flex flex-wrap gap-1">
              {analysis.classification.map((tag: string, idx: number) => (
                <TagBadge key={`${tag}-${idx}-${tagCacheLoaded}`} tagName={tag} size="sm" showIcon={true} />
              ))}
            </div>
          )
        },
        size: 120,
      }),
      ...(isAdmin ? [
        columnHelper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => (
            <button
              onClick={() => {
                setMessageToDelete(row.original.id)
                setShowDeleteConfirm(true)
              }}
              disabled={deleting}
              className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
              title="Delete message"
            >
              🗑️
            </button>
          ),
          size: 40,
        })
      ] : []),
    ],
    [isAdmin, selectedMessages, messages.length, deleting, tagCacheLoaded]
  )

  // Filter messages by tag or sentiment
  const filteredMessages = useMemo(() => {
    if (tagFilter) {
      return messages.filter(msg => {
        const tags = msg.message_analysis?.classification
        return tags && tags.includes(tagFilter)
      })
    }

    if (sentimentFilter) {
      return messages.filter(msg => {
        const sentiment = msg.message_analysis?.sentiment?.label
        return sentiment && sentiment.toLowerCase() === sentimentFilter.toLowerCase()
      })
    }

    return messages
  }, [messages, tagFilter, sentimentFilter])

  const table = useReactTable({
    data: filteredMessages,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: {
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: 'includesString',
    initialState: {
      pagination: {
        pageSize: 50,
      },
      sorting: [
        {
          id: 'timestamp',
          desc: true,
        },
      ],
    },
  })

  // Initialize tag cache once on mount
  useEffect(() => {
    import('@/lib/tags').then(({ initializeTagCache }) => {
      initializeTagCache().then(() => {
        setTagCacheLoaded(true)
      })
    })
  }, [])

  useEffect(() => {
    fetchMessages()

    // Set up realtime subscription
    const channel = supabase
      .channel(`messages_table_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `user_id=eq.${userId}`
        },
        () => {
          fetchMessages() // Refetch on any change
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_analysis',
          filter: `user_id=eq.${userId}`
        },
        () => {
          fetchMessages() // Refetch on analysis changes
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_media',
          filter: `user_id=eq.${userId}`
        },
        () => {
          fetchMessages() // Refetch on media changes
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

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

    // Fetch all family members with their names
    const { data: members } = await supabase
      .from('team_members')
      .select('whatsapp_phone, name')
      .eq('team_account_id', teamMember.team_account_id)

    // Create phone to name mapping
    const phoneToName: Record<string, string> = {}
    if (members) {
      members.forEach((member: any) => {
        if (member.whatsapp_phone && member.name) {
          phoneToName[member.whatsapp_phone] = member.name
        }
      })
    }

    // Fetch all messages in the family
    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        message_analysis (
          classification,
          sentiment,
          entities,
          metadata,
          analyzed_at
        ),
        message_media (
          id,
          media_type,
          file_path,
          caption
        )
      `)
      .eq('team_account_id', teamMember.team_account_id)
      .order('timestamp', { ascending: false })
      .limit(1000) // Fetch more for table

    // Add sender names to messages
    const messagesWithNames = data?.map(msg => {
      const cleanPhone = msg.sender.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
      const senderName = phoneToName[cleanPhone]

      return {
        ...msg,
        sender_name: senderName || null
      }
    })

    if (error) {
      console.error('Error fetching messages:', error)
    } else {
      setMessages(messagesWithNames || [])
    }

    setLoading(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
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
    <>
      {/* Mobile View - WhatsApp Style (< 768px) */}
      <div className="md:hidden h-full">
        <MessagesMobileView
          messages={filteredMessages}
          onRefresh={fetchMessages}
          globalFilter={globalFilter}
          onFilterChange={setGlobalFilter}
          tagFilter={tagFilter}
          sentimentFilter={sentimentFilter}
          onClearTagFilter={clearTagFilter}
          onClearSentimentFilter={clearSentimentFilter}
          totalMessages={messages.length}
        />
      </div>

      {/* Desktop View - Table (>= 768px) */}
      <div className="hidden md:block space-y-4">
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && messageToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Confirm Delete
            </h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this message? This action cannot be undone.
            </p>
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setMessageToDelete(null)
                }}
                disabled={deleting}
                className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => messageToDelete && handleDeleteMessage(messageToDelete)}
                disabled={deleting}
                className="px-4 py-2 text-sm text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Controls - Mobile Responsive */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 flex-1">
            <input
              value={globalFilter ?? ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Search messages..."
              disabled={!!tagFilter || !!sentimentFilter}
              className="w-full sm:w-64 px-3 py-2 border border-gray-300 rounded-md text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            <span className="text-sm text-gray-500 hidden sm:block">
              {table.getPreFilteredRowModel().rows.length} {tagFilter || sentimentFilter ? 'filtered' : 'total'} messages
            </span>
            {isAdmin && selectedMessages.size > 0 && (
              <button
                onClick={handleBulkDelete}
                disabled={deleting}
                className="w-full sm:w-auto px-3 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 min-h-[44px]"
              >
                {deleting ? 'Deleting...' : `Delete ${selectedMessages.size} selected`}
              </button>
            )}
          </div>
          <button
            onClick={fetchMessages}
            className="w-full sm:w-auto px-3 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
          >
            Refresh
          </button>
        </div>

        {/* Active Tag Filter Indicator */}
        {tagFilter && (
          <div className="flex items-center gap-2 p-3 bg-purple-50 border border-purple-200 rounded-lg">
            <span className="text-sm text-purple-900 font-medium">Filtering by tag:</span>
            <TagBadge tagName={tagFilter} size="sm" showIcon={true} clickable={false} />
            <button
              onClick={clearTagFilter}
              className="ml-2 px-3 py-1 text-xs bg-white hover:bg-purple-100 text-purple-700 rounded-md border border-purple-300 transition-colors"
            >
              Clear filter
            </button>
            <span className="text-sm text-purple-600">
              ({filteredMessages.length} of {messages.length} messages)
            </span>
          </div>
        )}

        {/* Active Sentiment Filter Indicator */}
        {sentimentFilter && (
          <div className={`flex items-center gap-2 p-3 rounded-lg border ${
            sentimentFilter.toLowerCase() === 'positive'
              ? 'bg-green-50 border-green-200'
              : 'bg-red-50 border-red-200'
          }`}>
            <span className={`text-sm font-medium ${
              sentimentFilter.toLowerCase() === 'positive'
                ? 'text-green-900'
                : 'text-red-900'
            }`}>
              Filtering by sentiment:
            </span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              sentimentFilter.toLowerCase() === 'positive'
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}>
              {sentimentFilter.toLowerCase() === 'positive' ? '😊' : '😔'} {sentimentFilter}
            </span>
            <button
              onClick={clearSentimentFilter}
              className={`ml-2 px-3 py-1 text-xs bg-white rounded-md border transition-colors ${
                sentimentFilter.toLowerCase() === 'positive'
                  ? 'hover:bg-green-100 text-green-700 border-green-300'
                  : 'hover:bg-red-100 text-red-700 border-red-300'
              }`}
            >
              Clear filter
            </button>
            <span className={`text-sm ${
              sentimentFilter.toLowerCase() === 'positive'
                ? 'text-green-600'
                : 'text-red-600'
            }`}>
              ({filteredMessages.length} of {messages.length} messages)
            </span>
          </div>
        )}
      </div>

      {/* Table - Responsive with horizontal scroll on mobile */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <div className="inline-block min-w-full align-middle px-4 sm:px-0">
            <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-0 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                      style={{ width: header.getSize() }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-0 py-2 text-gray-900"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        {/* Pagination - Mobile Optimized */}
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="relative inline-flex items-center justify-center px-5 py-3 min-h-[44px] border border-gray-300 text-base font-medium rounded-lg text-gray-700 bg-white active:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="ml-3 relative inline-flex items-center justify-center px-5 py-3 min-h-[44px] border border-gray-300 text-base font-medium rounded-lg text-gray-700 bg-white active:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing{' '}
                <span className="font-medium">
                  {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
                </span>{' '}
                to{' '}
                <span className="font-medium">
                  {Math.min(
                    (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                    table.getPreFilteredRowModel().rows.length
                  )}
                </span>{' '}
                of{' '}
                <span className="font-medium">{table.getPreFilteredRowModel().rows.length}</span>{' '}
                results
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                <button
                  onClick={() => table.setPageIndex(0)}
                  disabled={!table.getCanPreviousPage()}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  First
                </button>
                <button
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                  Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
                </span>
                <button
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
                <button
                  onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                  disabled={!table.getCanNextPage()}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Last
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>
      </div>
      {/* End Desktop View */}
    </>
  )
}