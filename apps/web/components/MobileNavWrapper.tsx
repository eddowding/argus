'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import MobileNav from '@/components/MobileNav'

/**
 * Mobile Navigation Wrapper - Shows on ALL authenticated pages
 *
 * Checks auth status and connection status, then shows MobileNav on mobile devices.
 * Only shows on authenticated pages (hides on /login, /signup, etc.)
 */
export default function MobileNavWrapper() {
  const pathname = usePathname()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isConnected, setIsConnected] = useState(true) // Default to true for non-admins
  const [isAdmin, setIsAdmin] = useState(false)
  const supabase = createClient()

  // Public pages where mobile nav should NOT show
  const publicPages = ['/login', '/signup', '/forgot-password', '/reset-password']

  // Check if current page is public (exact match or starts with pattern)
  const isPublicPage = pathname === '/' ||
    publicPages.some(page => pathname === page) ||
    pathname?.startsWith('/accept/') ||
    pathname?.startsWith('/accept-invitation')

  useEffect(() => {
    // Check authentication
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setIsAuthenticated(!!user)

      if (user) {
        // Check if admin (simplified check - just look for admin email pattern)
        const adminEmail = process.env.NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL
        setIsAdmin(adminEmail ? user.email === adminEmail : false)

        // Only check connection status for admins
        if (adminEmail && user.email === adminEmail) {
          const { data: statusRow } = await supabase
            .from('system_config')
            .select('value')
            .eq('key', 'shared_whatsapp_status')
            .maybeSingle()

          setIsConnected((statusRow?.value ?? 'connected') === 'connected')
        }
      }
    }

    checkAuth()

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setIsAuthenticated(!!session?.user)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [pathname])

  // Don't show on public pages or when not authenticated
  if (isPublicPage || !isAuthenticated) {
    return null
  }

  return <MobileNav isConnected={isConnected} isAdmin={isAdmin} />
}
