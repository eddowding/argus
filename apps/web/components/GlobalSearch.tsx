'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface Message {
  id: string
  content: string
  category: string
  timestamp: string
  sender_name?: string
  tags?: string[]
}

interface GlobalSearchProps {
  userId: string
}

type Mode = 'search' | 'compose'
type ComposeType = 'question' | 'update' | null

export default function GlobalSearch({ userId }: GlobalSearchProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('search')
  const [composeType, setComposeType] = useState<ComposeType>(null)
  const [query, setQuery] = useState('')
  const [composeContent, setComposeContent] = useState('')
  const [results, setResults] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const supabase = createClient()
  const router = useRouter()

  // Handle cmd+k / ctrl+k
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsOpen(true)
      }
      if (e.key === 'Escape') {
        setIsOpen(false)
        setQuery('')
        setResults([])
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && mode === 'search' && inputRef.current) {
      inputRef.current.focus()
    } else if (isOpen && mode === 'compose' && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [isOpen, mode])

  // Start composing
  const startComposing = (type: 'question' | 'update', initialContent?: string) => {
    setMode('compose')
    setComposeType(type)
    setComposeContent(initialContent || '')
    setQuery('')
    setResults([])
  }

  // Cancel composing
  const cancelComposing = () => {
    setMode('search')
    setComposeType(null)
    setComposeContent('')
  }

  // Submit new message
  const submitMessage = async () => {
    if (!composeContent.trim()) return

    setSubmitting(true)
    try {
      const response = await fetch('/api/messages/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: composeContent,
          type: composeType
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.details || errorData.error || 'Failed to create message')
      }

      // Success! Close modal and reset
      setIsOpen(false)
      setMode('search')
      setComposeType(null)
      setComposeContent('')

      // Optionally navigate to the new message
      const data = await response.json()
      if (data.messageId) {
        router.push(`/messages?highlight=${data.messageId}`)
      }
    } catch (error) {
      console.error('Error creating message:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to create message. Please try again.'
      alert(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  // Search messages
  const searchMessages = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([])
      return
    }

    setLoading(true)
    try {
      // Get user's family account to search all family messages
      const { data: teamMember, error: familyError } = await supabase
        .from('team_members')
        .select('team_account_id')
        .eq('user_id', userId)
        .single()

      if (familyError) {
        console.error('Family member lookup error:', familyError)
        setResults([])
        return
      }

      if (!teamMember) {
        console.log('No family member found for user:', userId)
        setResults([])
        return
      }

      // Search messages by content
      const { data: contentMessages, error: contentError } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          timestamp,
          sender,
          message_type,
          sender_user_id,
          message_analysis(classification)
        `)
        .eq('team_account_id', teamMember.team_account_id)
        .ilike('content', `%${searchQuery}%`)
        .order('timestamp', { ascending: false })
        .limit(10)

      if (contentError) {
        console.error('Content search error:', contentError)
      }

      // Search messages by tags (in message_analysis.classification)
      const { data: tagMessages, error: tagError } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          timestamp,
          sender,
          message_type,
          sender_user_id,
          message_analysis!inner(classification)
        `)
        .eq('team_account_id', teamMember.team_account_id)
        .filter('message_analysis.classification', 'cs', `{${searchQuery}}`)
        .order('timestamp', { ascending: false })
        .limit(10)

      if (tagError) {
        console.error('Tag search error:', tagError)
      }

      // Combine and deduplicate results
      const allMessages = [
        ...(contentMessages || []),
        ...(tagMessages || [])
      ]

      // Deduplicate by id
      const uniqueMessages = Array.from(
        new Map(allMessages.map(msg => [msg.id, msg])).values()
      ).slice(0, 10)

      const messages = uniqueMessages

      // Get unique sender user IDs
      const senderUserIds = [...new Set(
        (messages || [])
          .map(m => m.sender_user_id)
          .filter(Boolean)
      )] as string[]

      // Fetch sender names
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

      // Transform to match expected interface
      const transformedMessages = (messages || []).map(msg => ({
        id: msg.id,
        content: msg.content || '',
        category: msg.message_type || 'general',
        timestamp: msg.timestamp,
        sender_name: msg.sender_user_id ? senderNames[msg.sender_user_id] || msg.sender : msg.sender,
        tags: Array.isArray(msg.message_analysis)
          ? msg.message_analysis[0]?.classification || []
          : msg.message_analysis?.classification || []
      }))

      setResults(transformedMessages)
      setSelectedIndex(0)
    } catch (error) {
      console.error('Search error:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        name: error instanceof Error ? error.name : 'Unknown',
        details: JSON.stringify(error, null, 2),
        stack: error instanceof Error ? error.stack : undefined
      })
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [userId, supabase])

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      searchMessages(query)
    }, 300)

    return () => clearTimeout(timer)
  }, [query, searchMessages])

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault()
      handleSelectMessage(results[selectedIndex])
    }
  }

  const handleSelectMessage = (message: Message) => {
    setIsOpen(false)
    setQuery('')
    router.push(`/messages?highlight=${message.id}`)
  }

  const handleTagClick = (e: React.MouseEvent, tag: string) => {
    e.stopPropagation() // Prevent message selection
    setQuery(tag) // Set the search query to the tag
    setSelectedIndex(0) // Reset selection
  }

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      milestone: 'bg-yellow-100 text-yellow-800',
      medical: 'bg-red-100 text-red-800',
      activity: 'bg-cyan-100 text-cyan-800',
      feeding: 'bg-orange-100 text-orange-800',
      photo: 'bg-purple-100 text-purple-800',
      voice: 'bg-green-100 text-green-800',
      general: 'bg-gray-100 text-gray-800',
    }
    return colors[category] || colors.general
  }

  const getCategoryEmoji = (category: string) => {
    const emojis: Record<string, string> = {
      milestone: '🎉',
      medical: '🏥',
      activity: '⚽',
      feeding: '🍼',
      photo: '📸',
      voice: '🎤',
      general: '💬',
    }
    return emojis[category] || emojis.general
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-3 w-full max-w-md px-4 py-3 bg-white/80 backdrop-blur-sm border-2 border-gray-200 rounded-2xl text-gray-500 hover:border-lime-400 transition-all shadow-sm hover:shadow-md group"
      >
        <svg className="w-5 h-5 text-gray-400 group-hover:text-lime-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="flex-1 text-left text-base">Search all messages...</span>
        <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-gray-100 border border-gray-200 rounded-lg text-xs font-mono text-gray-600">
          ⌘K
        </kbd>
      </button>
    )
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
        onClick={() => setIsOpen(false)}
      />

      {/* Search Modal */}
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4">
        <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="flex items-center gap-4 px-6 py-5 border-b border-gray-200">
            {mode === 'search' ? (
              <>
                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search messages and tags..."
                  className="flex-1 text-lg outline-none placeholder-gray-400"
                />
                {loading && (
                  <div className="animate-spin w-5 h-5 border-2 border-lime-400 border-t-transparent rounded-full"></div>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={cancelComposing}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                </button>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {composeType === 'question' ? '❓ Ask a Question' : '📝 Add an Update'}
                  </h3>
                </div>
              </>
            )}
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="max-h-[60vh] overflow-y-auto">
            {mode === 'compose' ? (
              <div className="p-6">
                <textarea
                  ref={textareaRef}
                  value={composeContent}
                  onChange={(e) => setComposeContent(e.target.value)}
                  placeholder={composeType === 'question' ? 'Ask your question here...' : 'Share an update...'}
                  className="w-full h-48 p-4 border-2 border-gray-200 rounded-2xl text-base outline-none focus:border-lime-400 transition-colors resize-none"
                />
                <div className="mt-4 flex justify-end gap-3">
                  <button
                    onClick={cancelComposing}
                    className="px-6 py-3 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitMessage}
                    disabled={!composeContent.trim() || submitting}
                    className="px-6 py-3 bg-lime-400 hover:bg-lime-500 disabled:bg-gray-200 disabled:text-gray-400 text-gray-900 rounded-xl transition-colors font-semibold flex items-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full"></div>
                        Submitting...
                      </>
                    ) : (
                      <>
                        Submit {composeType === 'question' ? 'Question' : 'Update'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {query && results.length === 0 && !loading && (
                  <div className="p-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-2xl flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="text-gray-500 font-semibold">No messages found</p>
                    <p className="text-sm text-gray-400 mt-1 mb-6">Try a different search term, or...</p>

                    {/* Quick Actions for No Results */}
                    <div className="flex gap-3 justify-center">
                      <button
                        onClick={() => startComposing('question', query)}
                        className="flex items-center gap-2 px-6 py-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-colors font-medium"
                      >
                        <span className="text-lg">❓</span>
                        Ask a Question
                      </button>
                      <button
                        onClick={() => startComposing('update', query)}
                        className="flex items-center gap-2 px-6 py-3 bg-lime-50 hover:bg-lime-100 text-lime-700 rounded-xl transition-colors font-medium"
                      >
                        <span className="text-lg">📝</span>
                        Log an Update
                      </button>
                    </div>
                  </div>
                )}

                {!query && (
                  <div className="p-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-lime-100 rounded-2xl flex items-center justify-center">
                      <svg className="w-8 h-8 text-lime-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <p className="text-gray-900 font-semibold mb-4">Search Your Memories</p>
                    <p className="text-sm text-gray-500 mb-6">
                      Find milestones, medical notes, activities, and more
                    </p>

                    {/* Quick Actions */}
                    <div className="flex gap-3 justify-center mt-8">
                      <button
                        onClick={() => startComposing('question')}
                        className="flex items-center gap-2 px-6 py-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-colors font-medium"
                      >
                        <span className="text-lg">❓</span>
                        Ask a Question
                      </button>
                      <button
                        onClick={() => startComposing('update')}
                        className="flex items-center gap-2 px-6 py-3 bg-lime-50 hover:bg-lime-100 text-lime-700 rounded-xl transition-colors font-medium"
                      >
                        <span className="text-lg">📝</span>
                        Add an Update
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'search' && results.map((message, index) => (
                  <div
                    key={message.id}
                    onClick={() => handleSelectMessage(message)}
                    className={`w-full text-left px-6 py-4 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${
                      index === selectedIndex ? 'bg-lime-50' : ''
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center flex-shrink-0">
                        <span className="text-lg">{getCategoryEmoji(message.category)}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-base font-medium text-gray-900 mb-1 line-clamp-2">
                          {message.content}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryColor(message.category)}`}>
                            {getCategoryEmoji(message.category)} {message.category}
                          </span>
                          {message.tags && message.tags.length > 0 && (
                            message.tags.slice(0, 3).map((tag, idx) => (
                              <button
                                key={idx}
                                onClick={(e) => handleTagClick(e, tag)}
                                className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 hover:bg-purple-200 hover:text-purple-900 transition-colors cursor-pointer"
                                title={`Filter by ${tag}`}
                              >
                                {tag}
                              </button>
                            ))
                          )}
                          <span className="text-xs text-gray-500">
                            {new Date(message.timestamp).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </span>
                          {message.sender_name && (
                            <span className="text-xs text-gray-500">• {message.sender_name}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Footer with keyboard shortcuts */}
          {mode === 'search' && results.length > 0 && (
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <kbd className="px-2 py-1 bg-white border border-gray-200 rounded text-xs">↑↓</kbd>
                  Navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-2 py-1 bg-white border border-gray-200 rounded text-xs">Enter</kbd>
                  Select
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-2 py-1 bg-white border border-gray-200 rounded text-xs">Esc</kbd>
                  Close
                </span>
              </div>
              <span>{results.length} result{results.length !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
