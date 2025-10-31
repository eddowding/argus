export interface TagWithCategory {
  tag_name: string
  category_key: string
  category_name: string
  category_color: string
  category_icon: string
}

export const CATEGORY_COLORS: Record<string, { color: string; icon: string }> = {
  developmental_stage: { color: '#8B5CF6', icon: '🌱' },
  health_wellness: { color: '#10B981', icon: '💚' },
  emotional_state: { color: '#F59E0B', icon: '💛' },
  behavior_pattern: { color: '#EF4444', icon: '🎭' },
  activity: { color: '#3B82F6', icon: '⚽' },
  content_type: { color: '#6366F1', icon: '📎' },
  communication_intent: { color: '#EC4899', icon: '💬' },
  context: { color: '#14B8A6', icon: '📍' },
  ai_assistant: { color: '#84CC16', icon: '✨' }, // Lime-500 for Poppins
}

// In-memory cache for tag-to-category mapping
let tagCategoryCache: Map<string, string> | null = null
let cachePromise: Promise<void> | null = null

/**
 * Load tag-to-category mapping from API and cache it
 */
async function loadTagCategoryMapping(): Promise<void> {
  if (tagCategoryCache) return // Already loaded

  if (cachePromise) {
    // Already loading, wait for it
    await cachePromise
    return
  }

  cachePromise = (async () => {
    try {
      const response = await fetch('/api/tags')
      if (!response.ok) throw new Error('Failed to fetch tags')

      const data = await response.json()
      const tags = data.tags as TagWithCategory[]

      // Build the cache map
      const map = new Map<string, string>()
      tags.forEach(tag => {
        map.set(tag.tag_name.toLowerCase(), tag.category_key)
      })

      tagCategoryCache = map
    } catch (error) {
      console.error('Failed to load tag categories:', error)
      // Initialize with empty map to prevent repeated failed requests
      tagCategoryCache = new Map()
    } finally {
      cachePromise = null
    }
  })()

  await cachePromise
}

export function hexToRgba(hex: string, alpha: number): string {
  // Remove # if present
  const cleanHex = hex.replace('#', '')

  // Validate length
  if (cleanHex.length !== 6) return `rgba(100, 100, 100, ${alpha})`

  // Parse RGB components
  const r = parseInt(cleanHex.substring(0, 2), 16)
  const g = parseInt(cleanHex.substring(2, 4), 16)
  const b = parseInt(cleanHex.substring(4, 6), 16)

  // Validate parsed values
  if (isNaN(r) || isNaN(g) || isNaN(b)) return `rgba(100, 100, 100, ${alpha})`

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * Get category for a tag (synchronous, uses cache)
 * Falls back to context if tag not found
 */
export function getTagCategory(tag: string): string {
  if (!tagCategoryCache) {
    // Cache not loaded yet, return default
    return 'context'
  }

  return tagCategoryCache.get(tag.toLowerCase()) || 'context'
}

/**
 * Initialize tag category cache
 * Call this once when the app loads
 */
export async function initializeTagCache(): Promise<void> {
  await loadTagCategoryMapping()
}

/**
 * Clear the cache (useful for development/testing)
 */
export function clearTagCache(): void {
  tagCategoryCache = null
  cachePromise = null
}
