'use client'

import { useEffect } from 'react'
import { initializeTagCache } from '@/lib/tags'

export function TagCacheInitializer() {
  useEffect(() => {
    // Initialize tag cache on app load
    initializeTagCache().catch(err => {
      console.error('Failed to initialize tag cache:', err)
    })
  }, [])

  return null // This component renders nothing
}
