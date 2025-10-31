'use client'

import { useEffect, useState, useMemo } from 'react'
// Note: We'll use API route to fetch data since createServiceRoleClient can't be used in client components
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

interface Message {
  id: string
  user_id: string
  team_account_id?: string | null
  sender_user_id?: string | null
  sender: string
  recipient: string
  content: string | null
  message_type: string
  is_from_me: boolean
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

  const handleDownload = async () => {
    if (signedUrl) {
      window.open(signedUrl, '_blank')
      return
    }

    setLoading(true)
    try {
      // Note: This would need to be adapted to work with service role from client
      // For now, we'll just show a placeholder
      console.log('Media download would happen here for:', media.file_path)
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

interface AdminMessagesTableProps {
  initialMessages?: Message[]
}

export default function AdminMessagesTable({ initialMessages = [] }: AdminMessagesTableProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [loading, setLoading] = useState(false) // Start with false since we have initial data
  const [error, setError] = useState<string | null>(null)
  const [globalFilter, setGlobalFilter] = useState('')

  // Column definitions - includes user information
  const columns = useMemo<ColumnDef<Message, any>[]>(
    () => [
      columnHelper.accessor('user_id', {
        header: 'User',
        cell: (info) => {
          const userId = info.getValue()
          const row = info.row.original

          // Show family account ID if available, otherwise user ID
          if (row.team_account_id) {
            return (
              <div className="text-sm">
                <div className="font-medium text-gray-900">Family Account</div>
                <code className="text-gray-500 text-xs bg-blue-50 px-1 py-0.5 rounded">
                  {row.team_account_id.slice(-8)}
                </code>
              </div>
            )
          }

          return (
            <div className="text-sm">
              <div className="font-medium text-gray-900">User</div>
              <code className="text-gray-500 text-xs bg-gray-100 px-1 py-0.5 rounded">
                {userId.slice(-8)}
              </code>
            </div>
          )
        },
        size: 150,
      }),
      columnHelper.accessor('timestamp', {
        header: 'Time',
        cell: (info) => {
          const date = new Date(info.getValue())
          const today = new Date()
          const isToday = date.toDateString() === today.toDateString()

          if (isToday) {
            return date.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit'
            })
          }
          return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        },
        size: 120,
      }),
      columnHelper.accessor('is_from_me', {
        header: 'Direction',
        cell: (info) => (
          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
            info.getValue()
              ? 'bg-blue-100 text-blue-800'
              : 'bg-green-100 text-green-800'
          }`}>
            {info.getValue() ? 'Sent' : 'Received'}
          </span>
        ),
        size: 100,
      }),
      columnHelper.accessor('sender', {
        header: 'From',
        cell: (info) => {
          const row = info.row.original
          if (row.is_from_me) return 'User'
          const sender = info.getValue()
          // Format phone number if it's a phone
          const cleanedSender = sender.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
          // Add better phone formatting for readability
          if (cleanedSender.startsWith('+') && cleanedSender.length > 10) {
            // Format as +X (XXX) XXX-XXXX
            const match = cleanedSender.match(/^\+(\d{1,3})(\d{3})(\d{3})(\d{4})/)
            if (match) {
              return `+${match[1]} (${match[2]}) ${match[3]}-${match[4]}`
            }
          }
          return cleanedSender
        },
        size: 180,
      }),
      columnHelper.accessor('recipient', {
        header: 'To',
        cell: (info) => {
          const row = info.row.original
          if (!row.is_from_me) return 'User'
          const recipient = info.getValue()
          // Format phone number if it's a phone
          const cleanedRecipient = recipient.replace(/@[sg]\.whatsapp\.net|@g\.us/g, '')
          // Add better phone formatting for readability
          if (cleanedRecipient.startsWith('+') && cleanedRecipient.length > 10) {
            // Format as +X (XXX) XXX-XXXX
            const match = cleanedRecipient.match(/^\+(\d{1,3})(\d{3})(\d{3})(\d{4})/)
            if (match) {
              return `+${match[1]} (${match[2]}) ${match[3]}-${match[4]}`
            }
          }
          return cleanedRecipient
        },
        size: 180,
      }),
      columnHelper.accessor('raw_data', {
        header: 'Context',
        cell: (info) => {
          const rawData = info.getValue()
          const row = info.row.original
          const contextInfo: string[] = []

          // Check if it's a group message
          if (row.sender?.includes('@g.us') || row.recipient?.includes('@g.us')) {
            contextInfo.push('Group')
          }

          // Check for quoted/replied message
          if (rawData?.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
            contextInfo.push('Reply')
          }

          // Check for reactions
          if (rawData?.reactions?.length > 0) {
            contextInfo.push(`${rawData.reactions.length} reactions`)
          }

          // Check if it's from an unregistered user
          if (!row.team_account_id && !row.is_from_me) {
            contextInfo.push('Unregistered')
          }

          if (contextInfo.length === 0) return <span className="text-gray-400 text-xs">—</span>

          return (
            <div className="flex flex-wrap gap-1">
              {contextInfo.map((info, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-600"
                >
                  {info}
                </span>
              ))}
            </div>
          )
        },
        size: 120,
      }),
      columnHelper.accessor('message_type', {
        header: 'Type',
        cell: (info) => (
          <span className="capitalize text-sm text-gray-600">
            {info.getValue()}
          </span>
        ),
        size: 80,
      }),
      columnHelper.accessor('content', {
        header: 'Content',
        cell: (info) => {
          const content = info.getValue()
          const row = info.row.original
          const hasMedia = row.message_media && row.message_media.length > 0

          return (
            <div className="max-w-md">
              {content && (
                <p className="text-sm text-gray-900 truncate mb-1" title={content}>
                  {content}
                </p>
              )}
              {hasMedia && (
                <div className="flex flex-wrap gap-1">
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
        size: 300,
      }),
      columnHelper.accessor('message_analysis', {
        header: 'Analysis',
        cell: (info) => {
          const analysis = info.getValue()
          if (!analysis) return <span className="text-gray-400 text-xs">None</span>

          return (
            <div className="space-y-1">
              {analysis.classification && analysis.classification.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {analysis.classification.map((tag: string, idx: number) => (
                    <span
                      key={idx}
                      className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {analysis.sentiment && (
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs ${
                  analysis.sentiment.label === 'positive'
                    ? 'bg-green-100 text-green-700'
                    : analysis.sentiment.label === 'negative'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-gray-100 text-gray-700'
                }`}>
                  {analysis.sentiment.label}
                  {analysis.sentiment.score && (
                    <span className="ml-1 opacity-75">
                      ({Math.round(analysis.sentiment.score * 100)}%)
                    </span>
                  )}
                </span>
              )}
            </div>
          )
        },
        size: 200,
      }),
      columnHelper.accessor('id', {
        header: 'Message ID',
        cell: (info) => (
          <code className="text-xs text-gray-500 bg-gray-100 px-1 py-0.5 rounded">
            {info.getValue().slice(-8)}
          </code>
        ),
        size: 100,
      }),
    ],
    []
  )

  const table = useReactTable({
    data: messages,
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

  // No useEffect needed - we get data from props

  const refreshMessages = () => {
    // For now, just refresh the page to get new data
    // In the future, this could trigger a server action or router.refresh()
    window.location.reload()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="inline-flex items-center space-x-2">
          <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 714 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Loading all messages...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md w-full">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Error Loading Messages
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <p>{error}</p>
              </div>
              <div className="mt-4">
                <button
                  onClick={refreshMessages}
                  className="bg-red-100 px-2 py-1 rounded text-red-800 hover:bg-red-200 text-sm font-medium"
                >
                  Try Again
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 w-full">
      {/* Table Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <input
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Search all messages..."
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
          <span className="text-sm text-gray-500">
            {table.getPreFilteredRowModel().rows.length} total messages
          </span>
        </div>
        <button
          onClick={refreshMessages}
          className="px-3 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Refresh
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden w-full">
        <div className="overflow-x-auto">
          <table className="w-full min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                      style={{ width: header.getSize() }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <div className="flex items-center space-x-1">
                        <span>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        <span className="text-gray-400">
                          {{
                            asc: '↑',
                            desc: '↓',
                          }[header.column.getIsSorted() as string] ?? '↕️'}
                        </span>
                      </div>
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
                      className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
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
  )
}