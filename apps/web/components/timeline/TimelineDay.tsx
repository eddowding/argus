import TimelineMessage from './TimelineMessage'

interface Message {
  id: string
  content: string | null
  timestamp: string
  message_type: string
  is_from_me: boolean
  message_analysis?: {
    classification: string[] | null
    sentiment: any
  }
  message_media?: Array<{
    id: string
    media_type: string
    file_path: string
    caption: string
  }>
}

interface TimelineDayProps {
  date: string
  messages: Message[]
  getMediaUrl: (filePath: string) => Promise<string>
}

export default function TimelineDay({ date, messages, getMediaUrl }: TimelineDayProps) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (date.toDateString() === today.toDateString()) {
      return 'Today'
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday'
    } else {
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    }
  }

  return (
    <div className="relative">
      {/* Date Header */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-gray-200 pb-2 mb-4">
        <h3 className="text-lg font-semibold text-gray-900">{formatDate(date)}</h3>
        <div className="w-12 h-0.5 bg-blue-500 mt-1"></div>
      </div>

      {/* Messages for this date */}
      <div className="space-y-4 pl-4 border-l-2 border-gray-100">
        {messages.map((message, index) => (
          <TimelineMessage
            key={message.id}
            message={message}
            index={index}
            getMediaUrl={getMediaUrl}
          />
        ))}
      </div>
    </div>
  )
}
