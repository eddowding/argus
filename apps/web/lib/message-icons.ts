/**
 * Shared logic for determining message icons based on classification tags and message type
 * Used in both Timeline and MessagesTable for consistency
 */

interface MessageIconParams {
  messageType: string
  classification?: string[] | null
  isAIMessage?: boolean
  isAIRecognizedQuestion?: boolean
  hasMedia?: boolean
  mediaType?: string | null
  hasLocation?: boolean
  content?: string | null
}

export function getMessageIcon({
  messageType,
  classification,
  isAIMessage = false,
  isAIRecognizedQuestion = false,
  hasMedia = false,
  mediaType = null,
  hasLocation = false,
  content = null
}: MessageIconParams): { icon: string; title: string } {
  // Special icon for AI assistant (Poppins)
  if (isAIMessage) return { icon: '✨', title: 'AI Assistant' }

  // Special icon for questions recognized by AI
  if (isAIRecognizedQuestion) return { icon: '❓', title: 'Question' }

  // Check classification tags first (highest priority)
  if (classification?.includes('milestone')) return { icon: '🎉', title: 'Milestone' }
  if (classification?.includes('medical')) return { icon: '🏥', title: 'Medical' }
  if (classification?.includes('school') || classification?.includes('nursery')) return { icon: '🏫', title: 'School' }
  if (classification?.includes('activity') || classification?.includes('event')) return { icon: '⚽', title: 'Activity' }
  if (classification?.includes('feeding')) return { icon: '🍼', title: 'Feeding' }

  // Check for medical keywords in content as fallback
  if (content && /(?:doctor|medicine|dose|hospital|clinic|health|sick|fever|pain|injury|vaccine|medication|ibuprofen|prescription)/i.test(content)) {
    return { icon: '⚕️', title: 'Medical update' }
  }

  // Check for location
  if (hasLocation) return { icon: '📍', title: 'Location' }

  // Check media type
  if (hasMedia && mediaType) {
    switch (mediaType) {
      case 'image':
      case 'sticker':
        return { icon: '📷', title: 'Image' }
      case 'video':
        return { icon: '🎬', title: 'Video' }
      case 'audio':
        return { icon: '🎤', title: 'Voice note' }
      case 'document':
        return { icon: '📄', title: 'Document' }
    }
  }

  // Check message type
  switch (messageType) {
    case 'location':
      return { icon: '📍', title: 'Location' }
    case 'contact':
      return { icon: '👤', title: 'Contact' }
    case 'image':
      return { icon: '📸', title: 'Image' }
    case 'video':
      return { icon: '🎥', title: 'Video' }
    case 'audio':
      return { icon: '🎤', title: 'Voice note' }
    case 'document':
      return { icon: '📄', title: 'Document' }
    default:
      return { icon: '💬', title: 'Text message' }
  }
}
